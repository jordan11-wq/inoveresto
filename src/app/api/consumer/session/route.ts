import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  mapBill,
  mapCategory,
  mapMenuItems,
  mapModifierGroups,
  mapOrders,
  mapPayment,
  mapRestaurant,
  mapReview,
  mapTable,
} from "@/lib/supabase/db-mapper";

const querySchema = z.object({
  qrToken: z.string().uuid("Jeton QR invalide"),
});

/**
 * Retourne l'état complet et strictement cloisonné d'une table consommateur QR :
 * restaurant, table, catégories, options, plats disponibles, addition en cours,
 * commandes de cette table, paiements et avis déjà soumis.
 */
export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`session:${ip}`, 120, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de requêtes. Patientez quelques secondes." },
      { status: 429 }
    );
  }

  const parsed = querySchema.safeParse({
    qrToken: req.nextUrl.searchParams.get("qrToken"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "QR code invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase non configuré." },
      { status: 503 }
    );
  }

  const { data: tableRow } = await admin
    .from("restaurant_tables")
    .select("*")
    .eq("qr_token", parsed.data.qrToken)
    .eq("is_active", true)
    .single();

  if (!tableRow) {
    return NextResponse.json(
      { error: "Table ou QR code invalide." },
      { status: 404 }
    );
  }

  // Sélection strictement publique : n'expose jamais auto_report_whatsapp_phone ni la facturation
  const { data: restoRow } = await admin
    .from("restaurants")
    .select(
      "id, slug, name, tagline, logo_url, address, phone, payment_mode, is_active"
    )
    .eq("id", tableRow.restaurant_id)
    .eq("is_active", true)
    .single();

  if (!restoRow) {
    return NextResponse.json(
      { error: "Établissement indisponible." },
      { status: 403 }
    );
  }

  const restoId = restoRow.id;
  const recentCutoff = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString();

  const [
    { data: catRows },
    { data: groupRows },
    { data: optRows },
    { data: itemRows },
    { data: linkRows },
    { data: billRows },
    { data: orderRows },
    { data: paymentRows },
    { data: reviewRows },
  ] = await Promise.all([
    admin
      .from("menu_categories")
      .select("*")
      .eq("restaurant_id", restoId)
      .eq("is_active", true)
      .order("sort_order"),
    admin
      .from("modifier_groups")
      .select("*")
      .eq("restaurant_id", restoId),
    admin
      .from("modifier_options")
      .select("*")
      .eq("restaurant_id", restoId)
      .eq("is_available", true)
      .order("sort_order"),
    admin
      .from("menu_items")
      .select("*")
      .eq("restaurant_id", restoId)
      .eq("is_archived", false)
      .order("sort_order"),
    admin
      .from("menu_item_modifier_groups")
      .select("*")
      .eq("restaurant_id", restoId),
    admin
      .from("bills")
      .select("*")
      .eq("restaurant_id", restoId)
      .eq("table_id", tableRow.id)
      .gte("opened_at", recentCutoff)
      .order("opened_at", { ascending: false }),
    admin
      .from("orders")
      .select("*")
      .eq("restaurant_id", restoId)
      .eq("table_id", tableRow.id)
      .gte("created_at", recentCutoff)
      .order("created_at", { ascending: false }),
    admin
      .from("payments")
      .select("*")
      .eq("restaurant_id", restoId)
      .eq("table_id", tableRow.id)
      .gte("declared_at", recentCutoff)
      .order("declared_at", { ascending: false }),
    admin
      .from("customer_reviews")
      .select("*")
      .eq("restaurant_id", restoId)
      .eq("table_id", tableRow.id)
      .gte("created_at", recentCutoff)
      .order("created_at", { ascending: false }),
  ]);

  const orderIds = (orderRows || []).map((o) => o.id);
  const { data: orderItemRows } = orderIds.length
    ? await admin
        .from("order_items")
        .select("*")
        .in("order_id", orderIds)
    : { data: [] };

  const orderItemIds = (orderItemRows || []).map((oi) => oi.id);
  const { data: orderModRows } = orderItemIds.length
    ? await admin
        .from("order_item_modifiers")
        .select("*")
        .in("order_item_id", orderItemIds)
    : { data: [] };

  const table = mapTable(tableRow);

  const publicRestaurant = {
    ...mapRestaurant(restoRow),
    // Masque les champs internes non nécessaires côté client QR
    subscriptionPlan: "pro" as const,
    subscriptionStatus: "active" as const,
    subscriptionPriceFcfa: 0,
    subscriptionEndsAt: "",
    autoReportEnabled: false,
    autoReportWhatsappPhone: "",
    autoReportSendHour: 23,
    autoReportWindowStart: "06:00",
    autoReportWindowEnd: "23:00",
    lastAutoReportSentAt: undefined,
  };

  return NextResponse.json(
    {
      restaurant: publicRestaurant,
      table,
      categories: (catRows || []).map(mapCategory),
      modifierGroups: mapModifierGroups(groupRows || [], optRows || []),
      menuItems: mapMenuItems(itemRows || [], linkRows || []),
      bills: (billRows || []).map(mapBill),
      orders: mapOrders(orderRows || [], orderItemRows || [], orderModRows || []),
      payments: (paymentRows || []).map(mapPayment),
      reviews: (reviewRows || []).map((r) => mapReview(r, [table])),
    },
    { status: 200 }
  );
}
