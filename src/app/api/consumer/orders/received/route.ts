import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";

const bodySchema = z.object({
  qrToken: z.string().uuid(),
  orderId: z.string().uuid(),
});

/**
 * Permet au client assis à la table de confirmer « Plat reçu ».
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`recv:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Patientez un instant." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase non configuré." },
      { status: 503 }
    );
  }

  const { data: table } = await admin
    .from("restaurant_tables")
    .select("id, restaurant_id")
    .eq("qr_token", parsed.data.qrToken)
    .eq("is_active", true)
    .single();

  if (!table) {
    return NextResponse.json({ error: "Table introuvable." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error } = await admin
    .from("orders")
    .update({ consumer_received_at: nowIso })
    .eq("id", parsed.data.orderId)
    .eq("table_id", table.id)
    .eq("restaurant_id", table.restaurant_id)
    .select("id, consumer_received_at")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: "Commande introuvable pour cette table." },
      { status: 404 }
    );
  }

  return NextResponse.json(updated, { status: 200 });
}
