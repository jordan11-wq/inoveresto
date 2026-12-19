import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { computeChangeDue } from "@/lib/domain/pricing";

const paymentSchema = z.object({
  sessionToken: z.string().min(8).max(128),
  method: z.enum(["wave", "orange_money", "mtn_momo", "moov_money", "cash"]),
  amountTenderedFcfa: z.number().int().positive().max(10_000_000).optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`pay:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans un instant." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données de paiement invalides." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase non configuré (mode local actif)." },
      { status: 503 }
    );
  }

  const { data: bill } = await admin
    .from("bills")
    .select("*")
    .eq("session_token", parsed.data.sessionToken)
    .in("status", ["open", "payment_pending"])
    .single();

  if (!bill) {
    return NextResponse.json(
      { error: "Addition introuvable ou déjà clôturée." },
      { status: 404 }
    );
  }

  const amountDue = Math.max(0, bill.total_fcfa - bill.paid_fcfa);
  if (amountDue <= 0) {
    return NextResponse.json(
      { error: "Addition déjà soldée." },
      { status: 409 }
    );
  }

  if (
    parsed.data.method === "cash" &&
    parsed.data.amountTenderedFcfa !== undefined &&
    parsed.data.amountTenderedFcfa < amountDue
  ) {
    return NextResponse.json(
      { error: "Le montant donné est inférieur au total de l'addition." },
      { status: 400 }
    );
  }

  const tendered =
    parsed.data.method === "cash"
      ? parsed.data.amountTenderedFcfa || amountDue
      : null;
  const changeDue = tendered ? computeChangeDue(amountDue, tendered) : 0;
  const isCash = parsed.data.method === "cash";
  const nowIso = new Date().toISOString();

  // Récupère le serveur ayant servi/validé la table pour suivre son nom jusqu'à la caisse
  const { data: lastOrder } = await admin
    .from("orders")
    .select("served_by, served_by_first_name, validated_by, validated_by_first_name")
    .eq("bill_id", bill.id)
    .not("status", "in", "(refused,cancelled)")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const waiterStaffId = lastOrder?.served_by || lastOrder?.validated_by || null;
  const waiterName =
    lastOrder?.served_by_first_name || lastOrder?.validated_by_first_name || null;

  const { data: payment, error: payErr } = await admin
    .from("payments")
    .insert({
      restaurant_id: bill.restaurant_id,
      bill_id: bill.id,
      table_id: bill.table_id,
      method: parsed.data.method,
      status: "confirmed",
      amount_due_fcfa: amountDue,
      amount_tendered_fcfa: tendered,
      change_due_fcfa: changeDue,
      confirmed_at: nowIso,
      confirmed_by_name: isCash ? "Espèces (via serveur)" : "Paiement instantané",
      waiter_staff_id: waiterStaffId,
      waiter_name: waiterName,
      change_pending: isCash && changeDue > 0,
    })
    .select("id, status, amount_due_fcfa, change_due_fcfa, waiter_name")
    .single();

  if (payErr || !payment) {
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement du paiement." },
      { status: 500 }
    );
  }

  const newPaid = bill.paid_fcfa + amountDue;
  const fullyPaid = newPaid >= bill.total_fcfa;
  await admin
    .from("bills")
    .update({
      paid_fcfa: newPaid,
      status: fullyPaid ? "paid" : "open",
      closed_at: fullyPaid ? nowIso : bill.closed_at,
    })
    .eq("id", bill.id);

  return NextResponse.json(payment, { status: 201 });
}
