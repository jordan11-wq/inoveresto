import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  generateEveningReportPdf,
  type EveningReportPayload,
} from "@/lib/reports/pdf-generator";
import {
  buildWhatsappEveningCaption,
  sendEveningReportViaWhatsApp,
} from "@/lib/notifications/whatsapp";
import { PAYMENT_METHOD_META } from "@/lib/domain/constants";
import type { PaymentMethod } from "@/lib/domain/types";

/**
 * Cron quotidien (Vercel Cron Hobby/Pro : "0 23 * * *" — 23h00 Africa/Abidjan, UTC+0)
 * Génère chaque soir le document PDF du rapport journalier et l'envoie
 * directement sur le WhatsApp du propriétaire avec le lien vers /gerant/rapport-soir.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  // Fail-closed : refuse toute requête si CRON_SECRET n'est pas défini ou ne correspond pas
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        status: "demo_mode",
        message:
          "Supabase non configuré. Utilisez le bouton de test sur /gerant/rapport-soir.",
      },
      { status: 200 }
    );
  }

  const now = new Date();
  const abidjanHour = now.getUTCHours(); // Côte d'Ivoire = GMT+0 toute l'année
  const forceRun = req.nextUrl.searchParams.get("force") === "1";
  const todayIso = now.toISOString().slice(0, 10);
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || "https://inov-resto.vercel.app";

  const { data: restaurants } = await admin
    .from("restaurants")
    .select("*")
    .eq("is_active", true)
    .eq("auto_report_enabled", true);

  const dueRestaurants = (restaurants || []).filter(
    (r) => forceRun || abidjanHour === 23 || r.auto_report_send_hour === abidjanHour
  );

  const results = [];
  const methods: PaymentMethod[] = [
    "wave",
    "orange_money",
    "mtn_momo",
    "moov_money",
    "cash",
  ];

  for (const resto of dueRestaurants) {
    const startOfDayIso = `${todayIso}T00:00:00.000Z`;

    const [
      { data: orders },
      { data: payments },
      { data: bills },
      { data: movements },
      { data: reviews },
    ] = await Promise.all([
      admin
        .from("orders")
        .select("*")
        .eq("restaurant_id", resto.id)
        .gte("created_at", startOfDayIso),
      admin
        .from("payments")
        .select("*")
        .eq("restaurant_id", resto.id)
        .gte("declared_at", startOfDayIso),
      admin
        .from("bills")
        .select("*")
        .eq("restaurant_id", resto.id)
        .in("status", ["open", "payment_pending", "unpaid_closed"]),
      admin
        .from("stock_movements")
        .select("*, stock_items(name, unit)")
        .eq("restaurant_id", resto.id)
        .eq("type", "inventory_adjustment")
        .gte("created_at", startOfDayIso),
      admin
        .from("customer_reviews")
        .select("restaurant_rating, waiter_rating")
        .eq("restaurant_id", resto.id)
        .gte("created_at", startOfDayIso),
    ]);

    const allOrders = orders || [];
    const validOrders = allOrders.filter(
      (o) => o.status !== "refused" && o.status !== "cancelled"
    );
    const cancelledOrders = allOrders.filter(
      (o) => o.status === "refused" || o.status === "cancelled"
    );
    const confirmedPayments = (payments || []).filter(
      (p) => p.status === "confirmed"
    );
    const openBills = bills || [];

    const totalSalesFcfa = validOrders.reduce(
      (s, o) => s + (o.subtotal_fcfa || 0),
      0
    );
    const totalCollectedFcfa = confirmedPayments.reduce(
      (s, p) => s + (p.amount_due_fcfa || 0),
      0
    );
    const unpaidFcfa = openBills.reduce(
      (s, b) => s + Math.max(0, (b.total_fcfa || 0) - (b.paid_fcfa || 0)),
      0
    );

    const waiterMap = new Map<
      string,
      { waiterName: string; ordersCount: number; collectedFcfa: number }
    >();
    for (const p of confirmedPayments) {
      const name = p.waiter_name || "Équipe";
      const cur = waiterMap.get(name) || {
        waiterName: name,
        ordersCount: 0,
        collectedFcfa: 0,
      };
      cur.ordersCount += 1;
      cur.collectedFcfa += p.amount_due_fcfa || 0;
      waiterMap.set(name, cur);
    }

    const dayReviews = reviews || [];
    const waiterRated = dayReviews.filter(
      (r) => typeof r.waiter_rating === "number"
    );
    const satisfaction =
      dayReviews.length > 0
        ? {
            reviewsCount: dayReviews.length,
            avgRestaurantRating: Number(
              (
                dayReviews.reduce((s, r) => s + (r.restaurant_rating || 0), 0) /
                dayReviews.length
              ).toFixed(1)
            ),
            avgWaiterRating:
              waiterRated.length > 0
                ? Number(
                    (
                      waiterRated.reduce(
                        (s, r) => s + (r.waiter_rating || 0),
                        0
                      ) / waiterRated.length
                    ).toFixed(1)
                  )
                : undefined,
          }
        : undefined;

    const reportUrl = `${appUrl}/gerant/rapport-soir?date=${todayIso}`;
    const payload: EveningReportPayload = {
      restaurantName: resto.name,
      restaurantAddress: resto.address || "Côte d'Ivoire",
      reportDateLabel: todayIso,
      windowLabel: `${resto.auto_report_window_start || "06:00"} - ${resto.auto_report_window_end || "23:00"}`,
      generatedAtLabel: now.toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Abidjan",
      }),
      reportUrl,
      totalSalesFcfa,
      validOrdersCount: validOrders.length,
      totalCollectedFcfa,
      confirmedPaymentsCount: confirmedPayments.length,
      unpaidFcfa,
      unpaidBillsCount: openBills.length,
      methodBreakdown: methods.map((m) => {
        const list = confirmedPayments.filter((p) => p.method === m);
        return {
          method: m,
          label: PAYMENT_METHOD_META[m].label,
          count: list.length,
          amountFcfa: list.reduce((s, p) => s + (p.amount_due_fcfa || 0), 0),
        };
      }),
      waiterBreakdown: Array.from(waiterMap.values()).sort(
        (a, b) => b.collectedFcfa - a.collectedFcfa
      ),
      cancelledItems: cancelledOrders.map((c) => ({
        orderNumber: c.order_number,
        tableLabel: "Table",
        amountFcfa: c.subtotal_fcfa || 0,
        actorName: c.cancelled_by_name || "Équipe",
        reason: c.cancel_reason || "Non précisé",
      })),
      stockVariances: (movements || []).map((m) => ({
        productName:
          (m.stock_items as { name?: string } | null)?.name || "Produit",
        deltaLabel: `${m.qty_delta > 0 ? "+" : ""}${m.qty_delta}`,
        note: m.note || "Inventaire",
      })),
      satisfaction,
    };

    const pdfBytes = generateEveningReportPdf(payload);
    const caption = buildWhatsappEveningCaption(payload);
    const filename = `Rapport-Soir-${resto.slug}-${todayIso}.pdf`;

    const sendRes = await sendEveningReportViaWhatsApp({
      toPhone: resto.auto_report_whatsapp_phone || resto.phone || "",
      filename,
      pdfBytes,
      caption,
    });

    await admin.from("daily_reports").upsert(
      {
        restaurant_id: resto.id,
        report_date: todayIso,
        total_sales_fcfa: totalSalesFcfa,
        total_collected_fcfa: totalCollectedFcfa,
        unpaid_bills_count: openBills.length,
        unpaid_bills_fcfa: unpaidFcfa,
        cancelled_orders_count: cancelledOrders.length,
        generated_at: now.toISOString(),
      },
      { onConflict: "restaurant_id,report_date" }
    );

    await admin
      .from("restaurants")
      .update({ last_auto_report_sent_at: now.toISOString() })
      .eq("id", resto.id);

    results.push({
      restaurant: resto.name,
      whatsapp: sendRes,
    });
  }

  return NextResponse.json({
    hourAbidjan: abidjanHour,
    processed: results.length,
    results,
  });
}
