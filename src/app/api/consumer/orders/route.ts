import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { computeChangeDue } from "@/lib/domain/pricing";

const orderBodySchema = z.object({
  qrToken: z.string().uuid(),
  consumerNote: z.string().max(300).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        quantity: z.number().int().min(1).max(30),
        modifierOptionIds: z.array(z.string().uuid()).max(15).default([]),
        itemNote: z.string().max(200).optional(),
      })
    )
    .min(1)
    .max(40),
  prepaidPayment: z
    .object({
      method: z.enum([
        "wave",
        "orange_money",
        "mtn_momo",
        "moov_money",
        "cash",
      ]),
      amountTenderedFcfa: z.number().int().positive().optional(),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`order:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de commandes envoyées. Patientez un instant." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = orderBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données de commande invalides.", details: parsed.error.flatten() },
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

  // 1. Résoudre la table & le restaurant depuis qr_token (jamais depuis le client)
  const { data: table, error: tblErr } = await admin
    .from("restaurant_tables")
    .select("id, restaurant_id, label, is_active")
    .eq("qr_token", parsed.data.qrToken)
    .eq("is_active", true)
    .single();

  if (tblErr || !table) {
    return NextResponse.json({ error: "QR code invalide." }, { status: 404 });
  }

  const { data: resto } = await admin
    .from("restaurants")
    .select("id, payment_mode, is_active")
    .eq("id", table.restaurant_id)
    .eq("is_active", true)
    .single();

  if (!resto) {
    return NextResponse.json(
      { error: "Établissement inactif." },
      { status: 403 }
    );
  }

  // 2. Recalcul STRICT des prix côté serveur & vérification disponibilité
  const itemIds = parsed.data.items.map((i) => i.menuItemId);
  const { data: dbItems } = await admin
    .from("menu_items")
    .select("id, name, price_fcfa, is_available, is_archived")
    .eq("restaurant_id", resto.id)
    .in("id", itemIds);

  const allModIds = parsed.data.items.flatMap((i) => i.modifierOptionIds);
  const { data: dbMods } = allModIds.length
    ? await admin
        .from("modifier_options")
        .select("id, name, price_delta_fcfa, is_available, group_id")
        .eq("restaurant_id", resto.id)
        .in("id", allModIds)
    : { data: [] };

  const computedLines: Array<{
    menuItemId: string;
    name: string;
    unitPriceFcfa: number;
    quantity: number;
    lineTotalFcfa: number;
    itemNote?: string;
    modifiers: Array<{
      id: string;
      name: string;
      priceDeltaFcfa: number;
    }>;
  }> = [];

  for (const reqItem of parsed.data.items) {
    const found = dbItems?.find((d) => d.id === reqItem.menuItemId);
    if (!found || found.is_archived || !found.is_available) {
      return NextResponse.json(
        {
          error: `Le plat « ${found?.name || "sélectionné"} » n'est plus disponible.`,
        },
        { status: 409 }
      );
    }

    const mods = reqItem.modifierOptionIds
      .map((mid) => dbMods?.find((m) => m.id === mid && m.is_available))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));

    const modsDelta = mods.reduce((s, m) => s + m.price_delta_fcfa, 0);
    const lineTotal = (found.price_fcfa + modsDelta) * reqItem.quantity;

    computedLines.push({
      menuItemId: found.id,
      name: found.name,
      unitPriceFcfa: found.price_fcfa,
      quantity: reqItem.quantity,
      lineTotalFcfa: lineTotal,
      itemNote: reqItem.itemNote,
      modifiers: mods.map((m) => ({
        id: m.id,
        name: m.name,
        priceDeltaFcfa: m.price_delta_fcfa,
      })),
    });
  }

  const subtotalFcfa = computedLines.reduce((s, l) => s + l.lineTotalFcfa, 0);
  const isPrepaid = resto.payment_mode === "prepaid";

  // 3. Ouvrir ou réutiliser l'addition active de la table
  let { data: bill } = await admin
    .from("bills")
    .select("*")
    .eq("table_id", table.id)
    .in("status", ["open", "payment_pending"])
    .maybeSingle();

  if (!bill) {
    const { data: createdBill, error: billErr } = await admin
      .from("bills")
      .insert({
        restaurant_id: resto.id,
        table_id: table.id,
        status: isPrepaid ? "payment_pending" : "open",
        total_fcfa: subtotalFcfa,
      })
      .select("*")
      .single();

    if (billErr || !createdBill) {
      return NextResponse.json(
        { error: "Impossible d'ouvrir l'addition." },
        { status: 500 }
      );
    }
    bill = createdBill;
  } else {
    await admin
      .from("bills")
      .update({
        total_fcfa: bill.total_fcfa + subtotalFcfa,
        status: isPrepaid ? "payment_pending" : bill.status,
      })
      .eq("id", bill.id);
  }

  // 4. Créer la commande & ses lignes
  const orderNumber = `#${String(Math.floor(100 + Math.random() * 899))}`;
  const { data: createdOrder, error: ordErr } = await admin
    .from("orders")
    .insert({
      restaurant_id: resto.id,
      bill_id: bill.id,
      table_id: table.id,
      order_number: orderNumber,
      source: "qr_consumer",
      status: "pending_validation",
      subtotal_fcfa: subtotalFcfa,
      consumer_note: parsed.data.consumerNote || null,
    })
    .select("id, order_number, status")
    .single();

  if (ordErr || !createdOrder) {
    return NextResponse.json(
      { error: "Impossible d'enregistrer la commande." },
      { status: 500 }
    );
  }

  for (const line of computedLines) {
    const { data: createdLine } = await admin
      .from("order_items")
      .insert({
        restaurant_id: resto.id,
        order_id: createdOrder.id,
        menu_item_id: line.menuItemId,
        item_name_snapshot: line.name,
        unit_price_fcfa: line.unitPriceFcfa,
        quantity: line.quantity,
        line_total_fcfa: line.lineTotalFcfa,
        item_note: line.itemNote || null,
      })
      .select("id")
      .single();

    if (createdLine && line.modifiers.length > 0) {
      await admin.from("order_item_modifiers").insert(
        line.modifiers.map((m) => ({
          restaurant_id: resto.id,
          order_item_id: createdLine.id,
          modifier_option_id: m.id,
          modifier_name_snapshot: m.name,
          modifier_type_snapshot: "addition",
          price_delta_fcfa: m.priceDeltaFcfa,
        }))
      );
    }
  }

  if (isPrepaid && parsed.data.prepaidPayment) {
    const tendered =
      parsed.data.prepaidPayment.method === "cash"
        ? Math.max(
            subtotalFcfa,
            parsed.data.prepaidPayment.amountTenderedFcfa || subtotalFcfa
          )
        : null;
    await admin.from("payments").insert({
      restaurant_id: resto.id,
      bill_id: bill.id,
      table_id: table.id,
      method: parsed.data.prepaidPayment.method,
      status: "declared",
      amount_due_fcfa: subtotalFcfa,
      amount_tendered_fcfa: tendered,
      change_due_fcfa: tendered ? computeChangeDue(subtotalFcfa, tendered) : 0,
    });
  }

  await admin.from("audit_logs").insert({
    restaurant_id: resto.id,
    actor_name: table.label,
    actor_role: "consumer",
    entity_type: "order",
    entity_id: createdOrder.id,
    action: "order_created_qr",
    summary: `${table.label} : commande ${createdOrder.order_number} (${subtotalFcfa} F)`,
  });

  return NextResponse.json(
    {
      orderId: createdOrder.id,
      orderNumber: createdOrder.order_number,
      billId: bill.id,
      sessionToken: bill.session_token,
      subtotalFcfa,
    },
    { status: 201 }
  );
}
