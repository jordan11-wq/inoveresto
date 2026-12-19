"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  Clock,
  MessageCircle,
  Receipt,
  Sparkles,
  Star,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { computeTableStatus } from "@/lib/domain/state-machine";
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_META,
  TABLE_STATUS_META,
} from "@/lib/domain/constants";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { formatFCFA, formatTime } from "@/lib/utils/format";

export default function ManagerDashboardPage() {
  const { db } = useInovResto();

  const owner = db.staff.find((s) => s.role === "owner") || db.staff[0];

  const confirmedPayments = db.payments.filter((p) => p.status === "confirmed");
  const totalCollectedFcfa = confirmedPayments.reduce(
    (s, p) => s + p.amountDueFcfa,
    0
  );

  const validOrders = db.orders.filter(
    (o) => o.status !== "refused" && o.status !== "cancelled"
  );
  const totalSalesFcfa = validOrders.reduce((s, o) => s + o.subtotalFcfa, 0);

  const activeOrders = db.orders.filter(
    (o) =>
      o.status === "pending_validation" ||
      o.status === "awaiting_payment" ||
      o.status === "validated" ||
      o.status === "in_preparation" ||
      o.status === "ready" ||
      o.status === "on_the_way"
  );

  const openBills = db.bills.filter(
    (b) => b.status === "open" || b.status === "payment_pending"
  );
  const openBillsAmount = openBills.reduce(
    (s, b) => s + Math.max(0, b.totalFcfa - b.paidFcfa),
    0
  );

  const lowStockItems = db.stockItems.filter(
    (s) => s.currentQty <= s.alertThreshold
  );
  const cancelledOrders = db.orders.filter(
    (o) => o.status === "cancelled" || o.status === "refused"
  );
  const reviews = db.reviews || [];
  const avgRestaurantRating =
    reviews.length > 0
      ? (
          reviews.reduce((s, r) => s + r.restaurantRating, 0) / reviews.length
        ).toFixed(1)
      : null;

  const kpis = [
    {
      label: "Commandes actives",
      numeric: activeOrders.length,
      isCurrency: false,
      sub: `${validOrders.length} aujourd'hui`,
      badge: "En direct",
      icon: UtensilsCrossed,
      href: "/gerant/commandes",
    },
    {
      label: "Additions ouvertes",
      numeric: openBills.length,
      isCurrency: false,
      sub: formatFCFA(openBillsAmount),
      badge: openBills.length > 0 ? "En cours" : "Soldé",
      icon: Receipt,
      href: "/caisse/additions",
    },
    {
      label: "Alertes stock",
      numeric: lowStockItems.length,
      isCurrency: false,
      sub: lowStockItems.length > 0 ? "À réapprovisionner" : "Stock sain",
      badge: lowStockItems.length > 0 ? "Vérifier" : "OK",
      icon: AlertTriangle,
      href: "/gerant/stock",
    },
    {
      label: "Encaissé du jour",
      numeric: totalCollectedFcfa,
      isCurrency: true,
      sub: `Ventes : ${formatFCFA(totalSalesFcfa)}`,
      badge: `${confirmedPayments.length} payés`,
      icon: Banknote,
      href: "/gerant/rapport-soir",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting + Animated KPI Strip */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 pt-1 animate-fade-up">
        <div>
          <div className="flex items-center flex-wrap gap-2 mb-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-brand-700">
              <span className="h-2 w-2 rounded-full bg-[#16A34A] animate-pulse" />
              Service en direct · {db.restaurant.name}
            </div>
            {avgRestaurantRating && (
              <Link
                href="/gerant/statistiques#avis"
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800 hover:bg-amber-100 transition-colors data-num"
              >
                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                {avgRestaurantRating}/5 · {reviews.length} avis
              </Link>
            )}
          </div>
          <h1 className="text-3xl sm:text-[34px] font-extrabold tracking-tight text-ink-900 leading-tight">
            Bonjour, {owner.firstName} {owner.lastName}
          </h1>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {kpis.map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <Link
                key={kpi.label}
                href={kpi.href}
                className={`card-interactive group px-4 py-4 flex items-center gap-3.5 animate-fade-up stagger-${idx + 1}`}
              >
                <div
                  className={
                    idx % 2 === 0
                      ? "h-11 w-11 rounded-full bg-flame-50 text-flame-600 flex items-center justify-center shrink-0 transition-all duration-150 group-hover:scale-110 group-hover:bg-flame-600 group-hover:text-white"
                      : "h-11 w-11 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center shrink-0 transition-all duration-150 group-hover:scale-110 group-hover:bg-brand-700 group-hover:text-white"
                  }
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xl font-extrabold text-ink-900 leading-tight truncate">
                      <AnimatedCounter
                        value={kpi.numeric}
                        isCurrency={kpi.isCurrency}
                      />
                    </p>
                  </div>
                  <p className="text-xs text-ink-500 truncate mt-0.5">
                    {kpi.label}
                  </p>
                  <p className="text-[11px] font-semibold text-brand-700 truncate">
                    {kpi.sub}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3-Column Bento Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Column 1: Service en direct (Tables) */}
        <div className="card-surface p-6 space-y-4 animate-fade-up stagger-1">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-ink-900">
                Service en direct
              </h2>
              <p className="text-xs text-ink-500">
                État temps réel des {db.tables.length} tables
              </p>
            </div>
            <Link
              href="/gerant/tables"
              className="btn-secondary py-1.5 px-3.5 text-xs min-h-[36px]"
            >
              Plan & QR
            </Link>
          </div>

          <div className="space-y-2.5">
            {db.tables.map((table) => {
              const st = computeTableStatus(
                table.id,
                db.bills,
                db.orders,
                db.payments
              );
              const meta = TABLE_STATUS_META[st.status];
              const waiter = db.staff.find(
                (s) => s.id === table.assignedWaiterId
              );

              return (
                <Link
                  key={table.id}
                  href={`/r/${db.restaurant.slug}/t/${table.qrToken}`}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-[#EEF1EF] bg-[#FAFBFB] hover:bg-white hover:border-brand-200 hover:shadow-sm p-3.5 transition-all duration-200"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-2xl bg-brand-50 text-brand-800 data-num font-bold text-sm flex items-center justify-center shrink-0 transition-colors group-hover:bg-brand-700 group-hover:text-white">
                      T{table.number}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-ink-900 truncate">
                        {table.label} · {table.zone}
                      </p>
                      <p className="text-xs text-ink-500 truncate">
                        {waiter ? `Serveur : ${waiter.firstName}` : "Libre"}
                        {st.remainingFcfa > 0 ? (
                          <span className="data-num font-bold text-brand-800">
                            {" "}
                            · {formatFCFA(st.remainingFcfa)}
                          </span>
                        ) : (
                          ""
                        )}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    label={meta.label}
                    bg={meta.bg}
                    text={meta.text}
                    dot={meta.dot}
                    pulse={st.status === "ready_to_serve"}
                  />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Column 2: Commandes récentes */}
        <div className="card-surface p-6 space-y-4 animate-fade-up stagger-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-ink-900">
                Commandes récentes
              </h2>
              <p className="text-xs text-ink-500">
                Traçabilité horodatée en continu
              </p>
            </div>
            <Link
              href="/gerant/commandes"
              className="btn-secondary py-1.5 px-3.5 text-xs min-h-[36px]"
            >
              Voir tout
            </Link>
          </div>

          <div className="space-y-2.5">
            {db.orders.slice(0, 6).map((order) => {
              const table = db.tables.find((t) => t.id === order.tableId);
              const meta = ORDER_STATUS_META[order.status];
              return (
                <Link
                  key={order.id}
                  href="/gerant/commandes"
                  className="group block rounded-2xl border border-[#EEF1EF] bg-[#FAFBFB] hover:bg-white hover:border-brand-200 hover:shadow-sm p-3.5 transition-all duration-200 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-extrabold text-sm text-ink-900">
                        {table?.label || "Table"}{" "}
                        <span className="data-num text-brand-700">
                          {order.orderNumber}
                        </span>
                      </span>
                      <span className="text-xs text-ink-400 data-num flex items-center gap-0.5">
                        <Clock className="h-3 w-3" />
                        {formatTime(order.createdAt)}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-ink-400 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
                  </div>

                  <p className="text-xs text-ink-500 truncate">
                    {order.items
                      .map((i) => `${i.quantity}× ${i.itemName}`)
                      .join(", ")}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-xs font-extrabold text-brand-800">
                      <span className="data-num">
                        {formatFCFA(order.subtotalFcfa)}
                      </span>
                      {order.validatedByFirstName
                        ? ` · ${order.validatedByFirstName}`
                        : ""}
                    </span>
                    <StatusBadge
                      label={meta.shortLabel}
                      bg={meta.bg}
                      text={meta.text}
                      dot={meta.dot}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Column 3: Encaissements + Dark Emerald Anti-Fraud Highlight Card */}
        <div className="space-y-5 animate-fade-up stagger-3">
          <div className="card-surface p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-ink-900">
                  Encaissements récents
                </h2>
                <p className="text-xs text-ink-500">
                  Mobile Money & Espèces avec serveur
                </p>
              </div>
              <Link
                href="/caisse"
                className="btn-secondary py-1.5 px-3.5 text-xs min-h-[36px]"
              >
                Caisse
              </Link>
            </div>

            <div className="space-y-2.5">
              {db.payments.slice(0, 4).map((pay) => {
                const table = db.tables.find((t) => t.id === pay.tableId);
                const mMeta = PAYMENT_METHOD_META[pay.method];
                return (
                  <div
                    key={pay.id}
                    className="rounded-2xl border border-[#EEF1EF] bg-[#FAFBFB] hover:bg-white p-3.5 flex items-center justify-between gap-2 transition"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-ink-900 truncate">
                        {table?.label || "Table"} ·{" "}
                        <span className="data-num">
                          {formatFCFA(pay.amountDueFcfa)}
                        </span>
                      </p>
                      <p className="text-xs text-ink-500 truncate">
                        {mMeta.label} · {formatTime(pay.declaredAt)}
                        {pay.waiterName ? ` · ${pay.waiterName}` : ""}
                      </p>
                    </div>
                    <StatusBadge
                      label={pay.status === "confirmed" ? "Encaissé" : "En cours"}
                      bg={
                        pay.status === "confirmed"
                          ? "bg-[#E6F6EC]"
                          : "bg-[#FEF6E6]"
                      }
                      text={
                        pay.status === "confirmed"
                          ? "text-[#15803D]"
                          : "text-[#B45309]"
                      }
                      dot={
                        pay.status === "confirmed"
                          ? "bg-[#16A34A]"
                          : "bg-[#D97706]"
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Signature Dark Emerald Card — Anti-Fraude & WhatsApp PDF */}
          <div className="card-insight p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="h-10 w-10 rounded-full bg-white text-brand-900 flex items-center justify-center shrink-0 shadow-sm">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-lg font-extrabold leading-tight">
                    Veille Anti-Fraude
                  </h3>
                  <p className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1 mt-0.5">
                    <MessageCircle className="h-3 w-3" />
                    WhatsApp PDF auto à{" "}
                    {String(db.restaurant.autoReportSendHour).padStart(2, "0")}
                    h00
                  </p>
                </div>
              </div>
            </div>

            <p className="text-sm text-white/85 leading-relaxed">
              <strong className="data-num">{openBills.length}</strong> addition
              {openBills.length > 1 ? "s" : ""} ouverte
              {openBills.length > 1 ? "s" : ""} (
              <strong className="data-num">{formatFCFA(openBillsAmount)}</strong>
              ), <strong className="data-num">{cancelledOrders.length}</strong>{" "}
              annulation/refus tracé{cancelledOrders.length > 1 ? "s" : ""} et{" "}
              <strong className="data-num">{lowStockItems.length}</strong>{" "}
              alerte{lowStockItems.length > 1 ? "s" : ""} stock sur le service.
            </p>

            <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <TrendingUp className="h-4 w-4" />
                Traçabilité 100 % active
              </span>
              <Link
                href="/gerant/rapport-soir"
                className="btn-flame py-2.5 px-5 text-xs min-h-[40px] shadow-flame-glow"
              >
                Rapport du soir
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
