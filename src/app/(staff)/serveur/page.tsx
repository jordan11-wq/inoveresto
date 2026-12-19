"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BellRing, CheckCircle2, CreditCard, QrCode, Users } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { computeTableStatus } from "@/lib/domain/state-machine";
import { PAYMENT_METHOD_META, TABLE_STATUS_META } from "@/lib/domain/constants";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatFCFA, formatTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export default function WaiterTablesPage() {
  const { db, activeStaff } = useInovResto();
  const [filterScope, setFilterScope] = useState<"all" | "mine">("all");

  const currentWaiter =
    db.staff.find((s) => s.id === activeStaff.id && s.role === "waiter") ||
    db.staff.find((s) => s.role === "waiter");

  const pendingOrders = db.orders.filter(
    (o) => o.status === "pending_validation"
  );
  const readyOrders = db.orders.filter((o) => o.status === "ready");
  const recentPaidPayments = db.payments
    .filter(
      (p) =>
        p.status === "confirmed" &&
        p.confirmedAt &&
        Date.now() - new Date(p.confirmedAt).getTime() < 15 * 60 * 1000
    )
    .slice(0, 3);

  const enrichedTables = db.tables
    .filter((t) => t.isActive)
    .filter((t) =>
      filterScope === "mine" && currentWaiter
        ? t.assignedWaiterId === currentWaiter.id
        : true
    )
    .map((table) => {
      const state = computeTableStatus(
        table.id,
        db.bills,
        db.orders,
        db.payments
      );
      const waiter = db.staff.find((s) => s.id === table.assignedWaiterId);
      return { table, state, waiter };
    })
    .sort(
      (a, b) =>
        TABLE_STATUS_META[a.state.status].priority -
        TABLE_STATUS_META[b.state.status].priority
    );

  return (
    <div className="space-y-4">
      {/* Alertes urgentes en haut */}
      {readyOrders.length > 0 && (
        <Link
          href="/serveur/prets"
          className="flex items-center justify-between gap-3 rounded-3xl bg-[#15803D] text-white p-4 shadow-float active:scale-[0.99] transition"
        >
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <BellRing className="h-6 w-6 animate-bounce" />
            </span>
            <div>
              <p className="font-extrabold text-base">
                {readyOrders.length} plat{readyOrders.length > 1 ? "s" : ""} prêt
                {readyOrders.length > 1 ? "s" : ""} en cuisine !
              </p>
              <p className="text-xs text-white/85">
                Appuyer pour récupérer et marquer servi
              </p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0" />
        </Link>
      )}

      {pendingOrders.length > 0 && (
        <Link
          href="/serveur/commandes"
          className="flex items-center justify-between gap-3 rounded-3xl bg-gradient-to-r from-flame-600 to-flame-500 text-white p-4 shadow-flame-glow active:scale-[0.99] transition animate-fade-up"
        >
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <div>
              <p className="font-extrabold text-base">
                <span className="data-num">{pendingOrders.length}</span> nouvelle
                {pendingOrders.length > 1 ? "s" : ""} commande
                {pendingOrders.length > 1 ? "s" : ""} à valider
              </p>
              <p className="text-xs text-white/90">
                Vérifier la table avant envoi cuisine
              </p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0" />
        </Link>
      )}

      {/* Alertes paiements reçus en direct pour le serveur */}
      {recentPaidPayments.length > 0 && (
        <div className="rounded-3xl bg-brand-50 border border-brand-200 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-brand-800">
            <CreditCard className="h-4 w-4 text-brand-700" />
            Notifications paiements reçus
          </div>
          <div className="space-y-1.5">
            {recentPaidPayments.map((pay) => {
              const tbl = db.tables.find((t) => t.id === pay.tableId);
              return (
                <div
                  key={pay.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-xs border border-brand-100"
                >
                  <span className="font-bold text-ink-900">
                    {tbl?.label || "Table"} payée ·{" "}
                    <strong className="text-[#15803D]">
                      {formatFCFA(pay.amountDueFcfa)}
                    </strong>{" "}
                    ({PAYMENT_METHOD_META[pay.method].label})
                    {pay.waiterName ? ` · Servi par ${pay.waiterName}` : ""}
                    {pay.method === "cash" && pay.changeDueFcfa > 0 && pay.changePending ? (
                      <span className="block text-[#B45309] mt-0.5">
                        → Récupérer {formatFCFA(pay.changeDueFcfa)} de monnaie à la caisse pour le client
                      </span>
                    ) : null}
                  </span>
                  <span className="text-ink-400 shrink-0 font-semibold">
                    {formatTime(pay.confirmedAt)} ✓
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filtre Mes tables / Toutes */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-extrabold text-ink-900">Plan des tables</h1>
        <div className="pill-nav p-1">
          <button
            type="button"
            onClick={() => setFilterScope("all")}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-150 active:scale-95",
              filterScope === "all"
                ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                : "text-ink-500 hover:text-flame-700"
            )}
          >
            Toutes ({db.tables.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterScope("mine")}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-150 active:scale-95",
              filterScope === "mine"
                ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                : "text-ink-500 hover:text-flame-700"
            )}
          >
            Mes tables
          </button>
        </div>
      </div>

      {/* Grille des tables */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {enrichedTables.map(({ table, state, waiter }, idx) => {
          const meta = TABLE_STATUS_META[state.status];
          const targetHref =
            state.status === "pending_validation"
              ? "/serveur/commandes"
              : state.status === "ready_to_serve"
                ? "/serveur/prets"
                : `/serveur/nouvelle?tableId=${table.id}`;

          return (
            <div
              key={table.id}
              className={cn(
                "card-interactive p-4 border-2 flex flex-col justify-between gap-3 animate-fade-up",
                `stagger-${Math.min((idx % 5) + 1, 5)}`,
                state.status === "free" ? "border-[#ECEEED]" : meta.border
              )}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-1">
                  <div>
                    <h2 className="text-lg font-extrabold text-ink-900 leading-tight">
                      {table.label}
                    </h2>
                    <p className="text-[11px] text-ink-500 flex items-center gap-1 mt-0.5">
                      <span>{table.zone}</span>
                      <span>·</span>
                      <Users className="h-3 w-3" />
                      <span className="data-num">{table.capacity}</span>
                    </p>
                  </div>
                  <Link
                    href={`/r/${db.restaurant.slug}/t/${table.qrToken}`}
                    title="Ouvrir la vue client QR"
                    className="h-8 w-8 rounded-full bg-[#F5F6F5] flex items-center justify-center text-ink-500 hover:bg-flame-50 hover:text-flame-600 transition-colors"
                  >
                    <QrCode className="h-4 w-4" />
                  </Link>
                </div>

                <StatusBadge
                  label={meta.label}
                  bg={meta.bg}
                  text={meta.text}
                  dot={meta.dot}
                  pulse={
                    state.status === "ready_to_serve" ||
                    state.status === "pending_validation"
                  }
                />
              </div>

              <div className="space-y-2 pt-1 border-t border-[#F0F2F1]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-400 truncate">
                    {waiter ? waiter.firstName : "Non assignée"}
                  </span>
                  {state.remainingFcfa > 0 && (
                    <span className="font-extrabold text-ink-900 data-num">
                      {formatFCFA(state.remainingFcfa)}
                    </span>
                  )}
                </div>

                <Link
                  href={targetHref}
                  className={cn(
                    "w-full inline-flex items-center justify-center rounded-xl py-2.5 text-xs font-bold transition-all duration-150 active:scale-95",
                    state.status === "ready_to_serve"
                      ? "bg-[#15803D] hover:bg-[#166534] text-white shadow-sm"
                      : state.status === "pending_validation"
                        ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                        : "bg-[#F4F6F5] text-ink-900 hover:bg-flame-50 hover:text-flame-700"
                  )}
                >
                  {state.status === "ready_to_serve"
                    ? "Servir maintenant"
                    : state.status === "pending_validation"
                      ? "Valider commande"
                      : "+ Ajouter plats"}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
