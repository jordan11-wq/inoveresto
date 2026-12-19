"use client";

import { useState } from "react";
import { Check, ShieldAlert, X } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { REFUSAL_REASONS } from "@/lib/domain/constants";
import { ElapsedTimer } from "@/components/ui/ElapsedTimer";
import { formatFCFA } from "@/lib/utils/format";

export default function WaiterPendingOrdersPage() {
  const { db, activeStaff, validateOrder, refuseOrder } = useInovResto();
  const [refusingOrderId, setRefusingOrderId] = useState<string | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>(
    REFUSAL_REASONS[0]
  );
  const [customReason, setCustomReason] = useState("");

  const waiterId =
    activeStaff.role === "waiter"
      ? activeStaff.id
      : db.staff.find((s) => s.role === "waiter")?.id || activeStaff.id;

  const pendingOrders = db.orders
    .filter((o) => o.status === "pending_validation")
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

  const confirmRefusal = () => {
    if (!refusingOrderId) return;
    const reason =
      selectedReason === "Autre motif"
        ? customReason.trim() || "Autre motif"
        : selectedReason;
    refuseOrder(refusingOrderId, reason, waiterId);
    setRefusingOrderId(null);
    setCustomReason("");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-ink-900">
            Commandes à valider
          </h1>
          <p className="text-xs text-ink-500">
            Valider envoie en cuisine et bloque les fausses commandes QR.
          </p>
        </div>
        <span className="rounded-full bg-flame-50 border border-flame-200 text-flame-700 px-3.5 py-1.5 text-sm font-extrabold data-num">
          {pendingOrders.length}
        </span>
      </div>

      {pendingOrders.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-2 animate-fade-up">
          <div className="h-12 w-12 rounded-2xl bg-[#E6F6EC] text-[#15803D] mx-auto flex items-center justify-center">
            <Check className="h-6 w-6" />
          </div>
          <p className="font-bold text-ink-900">Aucune commande en attente</p>
          <p className="text-sm text-ink-500">
            Vous recevrez une alerte sonore et vibration dès qu&apos;une table commande.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingOrders.map((order, idx) => {
            const table = db.tables.find((t) => t.id === order.tableId);
            return (
              <div
                key={order.id}
                className={`card-surface p-5 border-2 border-flame-400 space-y-4 animate-fade-up stagger-${Math.min(idx + 1, 5)}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-2xl bg-flame-50 border border-flame-200 text-flame-700 px-3.5 py-1.5 text-lg font-extrabold">
                      {table?.label || "Table"}
                    </span>
                    <div>
                      <p className="font-bold text-sm text-ink-900">
                        Ticket{" "}
                        <span className="data-num text-flame-700">
                          {order.orderNumber}
                        </span>
                      </p>
                      <p className="text-xs text-ink-500">{table?.zone}</p>
                    </div>
                  </div>
                  <ElapsedTimer
                    fromIso={order.createdAt}
                    warnMinutes={3}
                    dangerMinutes={6}
                  />
                </div>

                {/* Liste des plats */}
                <div className="space-y-2.5 bg-[#FAFBFB] rounded-2xl p-3.5 border border-[#ECEEED]">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2"
                    >
                      <div>
                        <p className="font-extrabold text-base text-ink-900">
                          <span className="data-num">{item.quantity}×</span>{" "}
                          {item.itemName}
                        </p>
                        {item.modifiers.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {item.modifiers.map((m) => (
                              <span
                                key={m.id}
                                className={
                                  m.type === "removal"
                                    ? "rounded-full bg-[#FEECEB] text-[#DC2626] px-2 py-0.5 text-xs font-bold"
                                    : "rounded-full bg-[#E6F6EC] text-[#15803D] px-2 py-0.5 text-xs font-bold"
                                }
                              >
                                {m.name}
                              </span>
                            ))}
                          </div>
                        )}
                        {item.itemNote && (
                          <p className="text-xs font-semibold text-[#B45309] mt-1">
                            Note : {item.itemNote}
                          </p>
                        )}
                      </div>
                      <span className="font-bold text-sm text-ink-700 data-num shrink-0">
                        {formatFCFA(item.lineTotalFcfa)}
                      </span>
                    </div>
                  ))}
                  {order.consumerNote && (
                    <div className="pt-2 border-t border-[#ECEEED] text-xs font-semibold text-brand-800">
                      Message table : « {order.consumerNote} »
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-sm font-bold px-1">
                  <span className="text-ink-500">Total commande</span>
                  <span className="text-lg font-extrabold text-ink-900 data-num">
                    {formatFCFA(order.subtotalFcfa)}
                  </span>
                </div>

                {/* Gros boutons d'action */}
                <div className="grid grid-cols-5 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRefusingOrderId(order.id)}
                    className="col-span-2 btn-staff-lg bg-[#FEECEB] text-[#DC2626] hover:bg-[#FDD8D6]"
                  >
                    <X className="h-5 w-5" />
                    Refuser
                  </button>
                  <button
                    type="button"
                    onClick={() => validateOrder(order.id, waiterId)}
                    className="col-span-3 btn-staff-lg bg-gradient-to-r from-flame-600 to-flame-500 text-white hover:from-flame-700 hover:to-flame-600 shadow-flame-glow"
                  >
                    <Check className="h-5 w-5" />
                    Valider → Cuisine
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal motif de refus obligatoire */}
      {refusingOrderId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 space-y-4 shadow-float animate-scale-in">
            <div className="flex items-center gap-2 text-[#DC2626]">
              <ShieldAlert className="h-5 w-5" />
              <h2 className="text-lg font-extrabold">Motif du refus</h2>
            </div>
            <p className="text-xs text-ink-500">
              Traçabilité obligatoire : ce refus sera enregistré dans le journal du gérant.
            </p>

            <div className="space-y-2">
              {REFUSAL_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setSelectedReason(reason)}
                  className={
                    selectedReason === reason
                      ? "w-full text-left rounded-2xl border-2 border-[#DC2626] bg-[#FFF5F5] px-4 py-3 text-sm font-bold text-[#B91C1C]"
                      : "w-full text-left rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] px-4 py-3 text-sm font-medium text-ink-900"
                  }
                >
                  {reason}
                </button>
              ))}
            </div>

            {selectedReason === "Autre motif" && (
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Précisez le motif..."
                className="input-field"
              />
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRefusingOrderId(null)}
                className="btn-secondary"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmRefusal}
                className="btn-staff-lg bg-[#DC2626] text-white hover:bg-[#B91C1C] rounded-full"
              >
                Confirmer refus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
