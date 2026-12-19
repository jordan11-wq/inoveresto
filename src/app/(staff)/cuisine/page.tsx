"use client";

import { CheckCircle2, Flame, Utensils } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { ElapsedTimer } from "@/components/ui/ElapsedTimer";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils/cn";

export default function KitchenQueuePage() {
  const { db, startPreparingOrder, markOrderReady } = useInovResto();

  const kitchenStaffId =
    db.staff.find((s) => s.role === "kitchen")?.id || db.activeStaffId;

  // Ordre strict FIFO (premier validé = premier affiché)
  const tickets = db.orders
    .filter((o) => o.status === "validated" || o.status === "in_preparation")
    .sort(
      (a, b) =>
        new Date(a.validatedAt || a.createdAt).getTime() -
        new Date(b.validatedAt || b.createdAt).getTime()
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-xl font-extrabold text-ink-900">
            File des tickets cuisine (ordre d&apos;arrivée)
          </h2>
          <p className="text-xs text-ink-500">
            Ajouts en vert · Retraits en rouge · Chrono depuis validation
          </p>
        </div>
        <span className="rounded-full bg-flame-50 border border-flame-200 text-flame-700 px-3.5 py-1.5 text-xs font-extrabold">
          <span className="data-num">{tickets.length}</span> ticket
          {tickets.length > 1 ? "s" : ""} actif
          {tickets.length > 1 ? "s" : ""}
        </span>
      </div>

      {tickets.length === 0 ? (
        <div className="card-surface p-12 text-center space-y-2 animate-fade-up">
          <div className="h-14 w-14 rounded-2xl bg-[#E6F6EC] text-[#15803D] mx-auto flex items-center justify-center">
            <Utensils className="h-7 w-7" />
          </div>
          <p className="text-lg font-extrabold text-ink-900">
            Cuisine à jour !
          </p>
          <p className="text-sm text-ink-500">
            Les commandes validées par les serveurs apparaîtront ici automatiquement.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tickets.map((order, idx) => {
            const table = db.tables.find((t) => t.id === order.tableId);
            const isPrep = order.status === "in_preparation";
            return (
              <div
                key={order.id}
                className={cn(
                  "card-interactive p-5 border-2 flex flex-col justify-between gap-4 animate-fade-up",
                  `stagger-${Math.min((idx % 5) + 1, 5)}`,
                  isPrep ? "border-[#3B82F6]" : "border-flame-400"
                )}
              >
                <div className="space-y-4">
                  {/* En-tête Ticket */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-black text-ink-900">
                          {table?.label || "Table"}
                        </span>
                        <span className="text-xs font-bold text-ink-400 data-num">
                          {order.orderNumber}
                        </span>
                      </div>
                      <p className="text-xs text-ink-500 mt-0.5">
                        Serveur :{" "}
                        <strong className="text-ink-900">
                          {order.validatedByFirstName || "Équipe"}
                        </strong>
                      </p>
                    </div>
                    <ElapsedTimer
                      fromIso={order.validatedAt || order.createdAt}
                      warnMinutes={12}
                      dangerMinutes={20}
                    />
                  </div>

                  <StatusBadge
                    label={isPrep ? "En préparation" : "Nouveau ticket"}
                    bg={isPrep ? "bg-[#EBF3FE]" : "bg-flame-50"}
                    text={isPrep ? "text-[#1D4ED8]" : "text-flame-700"}
                    dot={isPrep ? "bg-[#2563EB]" : "bg-flame-500"}
                    pulse={!isPrep}
                  />

                  {/* Plats + Ajouts / Retraits TRÈS visibles */}
                  <div className="space-y-3 border-t border-[#ECEEED] pt-3">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-[#FAFBFB] border border-[#ECEEED] p-3 space-y-2"
                      >
                        <p className="text-base font-extrabold text-ink-900 leading-snug">
                          <span className="inline-flex h-6 min-w-[24px] px-1.5 mr-2 rounded-lg bg-gradient-to-br from-flame-600 to-flame-500 text-white text-sm font-black data-num items-center justify-center shadow-sm">
                            {item.quantity}
                          </span>
                          {item.itemName}
                        </p>

                        {item.modifiers.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {item.modifiers.map((m) => (
                              <span
                                key={m.id}
                                className={cn(
                                  "rounded-lg px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide",
                                  m.type === "removal"
                                    ? "bg-[#FEECEB] text-[#B91C1C] border border-[#FCA5A5]"
                                    : "bg-[#E6F6EC] text-[#15803D] border border-[#86EFAC]"
                                )}
                              >
                                {m.type === "removal" ? `✕ ${m.name}` : `+ ${m.name}`}
                              </span>
                            ))}
                          </div>
                        )}

                        {item.itemNote && (
                          <p className="rounded-xl bg-[#FEF9C3] border border-[#FDE047] px-2.5 py-1.5 text-xs font-bold text-[#854D0E]">
                            Note : {item.itemNote}
                          </p>
                        )}
                      </div>
                    ))}

                    {order.consumerNote && (
                      <p className="rounded-xl bg-[#FEF9C3] border border-[#FDE047] px-3 py-2 text-xs font-bold text-[#854D0E]">
                        Remarque table : {order.consumerNote}
                      </p>
                    )}
                  </div>
                </div>

                {/* Gros bouton d'action cuisine */}
                {!isPrep ? (
                  <button
                    type="button"
                    onClick={() =>
                      startPreparingOrder(order.id, kitchenStaffId)
                    }
                    className="btn-staff-lg w-full bg-gradient-to-r from-flame-600 to-flame-500 hover:from-flame-700 hover:to-flame-600 text-white shadow-flame-glow"
                  >
                    <Flame className="h-5 w-5" />
                    Lancer en préparation
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => markOrderReady(order.id, kitchenStaffId)}
                    className="btn-staff-lg w-full bg-[#15803D] hover:bg-[#166534] text-white shadow-float"
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    PRÊT ! (Alerter serveur)
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
