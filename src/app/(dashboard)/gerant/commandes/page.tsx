"use client";

import { useState } from "react";
import { Ban, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { ORDER_STATUS_META, PAYMENT_METHOD_META } from "@/lib/domain/constants";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, formatFCFA, formatTime } from "@/lib/utils/format";

export default function ManagerOrdersTraceabilityPage() {
  const { db, cancelOrder } = useInovResto();
  const [statusFilter, setStatusFilter] = useState("all");
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const filtered = db.orders.filter((o) =>
    statusFilter === "all" ? true : o.status === statusFilter
  );

  const handleCancel = () => {
    if (!cancellingId || !cancelReason.trim()) return;
    cancelOrder(cancellingId, cancelReason.trim(), db.activeStaffId);
    setCancellingId(null);
    setCancelReason("");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">
            Traçabilité complète des commandes
          </h1>
          <p className="text-xs text-ink-500">
            Aucune commande ne peut être supprimée : chaque étape et annulation est horodatée et attribuée.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field sm:w-52 bg-white rounded-full"
        >
          <option value="all">Tous les statuts ({db.orders.length})</option>
          {Object.entries(ORDER_STATUS_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {filtered.map((order, idx) => {
          const table = db.tables.find((t) => t.id === order.tableId);
          const meta = ORDER_STATUS_META[order.status];
          const payment = db.payments.find(
            (p) => p.billId === order.billId && p.status === "confirmed"
          );
          const canCancel =
            order.status !== "refused" && order.status !== "cancelled";

          return (
            <div
              key={order.id}
              className={`card-surface p-5 space-y-4 animate-fade-up stagger-${Math.min((idx % 5) + 1, 5)}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-extrabold text-ink-900">
                      <span className="data-num text-flame-700">
                        {order.orderNumber}
                      </span>{" "}
                      · {table?.label || "Table"}
                    </span>
                    <span
                      className={
                        order.source === "qr_consumer"
                          ? "rounded-full bg-flame-50 border border-flame-200 px-2.5 py-0.5 text-[11px] font-bold text-flame-700"
                          : "rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[11px] font-bold text-brand-800"
                      }
                    >
                      {order.source === "qr_consumer"
                        ? "QR Client"
                        : "Prise Serveur"}
                    </span>
                  </div>
                  <p className="text-xs text-ink-500 mt-0.5">
                    Créée le{" "}
                    <span className="data-num">
                      {formatDateTime(order.createdAt)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold text-ink-900 data-num">
                    {formatFCFA(order.subtotalFcfa)}
                  </span>
                  <StatusBadge
                    label={meta.label}
                    bg={meta.bg}
                    text={meta.text}
                    dot={meta.dot}
                  />
                </div>
              </div>

              {/* Détail plats */}
              <div className="rounded-2xl bg-[#FAFBFB] border border-[#ECEEED] p-3.5 space-y-1.5 text-sm">
                {order.items.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-start justify-between gap-2"
                  >
                    <div>
                      <span className="font-bold text-ink-900">
                        <span className="data-num">{it.quantity}×</span>{" "}
                        {it.itemName}
                      </span>
                      {it.modifiers.length > 0 && (
                        <span className="text-xs text-ink-500 ml-2">
                          ({it.modifiers.map((m) => m.name).join(", ")})
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-ink-700 data-num shrink-0">
                      {formatFCFA(it.lineTotalFcfa)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Piste d'audit horodatée */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-xl bg-[#F5F7F6] p-2.5">
                  <p className="text-ink-400 font-semibold">Validée par</p>
                  <p className="font-bold text-ink-900 mt-0.5">
                    {order.validatedByFirstName || "—"} ·{" "}
                    {formatTime(order.validatedAt)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F5F7F6] p-2.5">
                  <p className="text-ink-400 font-semibold">Prête cuisine</p>
                  <p className="font-bold text-ink-900 mt-0.5">
                    {formatTime(order.readyAt)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F5F7F6] p-2.5">
                  <p className="text-ink-400 font-semibold">Servie par</p>
                  <p className="font-bold text-ink-900 mt-0.5">
                    {order.servedByFirstName || "—"} ·{" "}
                    {formatTime(order.servedAt)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F5F7F6] p-2.5">
                  <p className="text-ink-400 font-semibold">Encaissement</p>
                  <p className="font-bold text-ink-900 mt-0.5">
                    {payment
                      ? `${PAYMENT_METHOD_META[payment.method].shortLabel} (${payment.confirmedByName})`
                      : "Non encaissée"}
                  </p>
                </div>
              </div>

              {order.cancelReason && (
                <div className="rounded-2xl bg-[#FEECEB] border border-[#FCA5A5] px-4 py-2.5 text-xs font-bold text-[#B91C1C]">
                  {order.status === "refused" ? "Refusée" : "Annulée"} par{" "}
                  {order.cancelledByName || "Équipe"} à{" "}
                  {formatTime(order.cancelledAt)} — Motif : {order.cancelReason}
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-3 text-xs text-ink-500">
                  {order.consumerReceivedAt && (
                    <span className="inline-flex items-center gap-1 text-[#15803D] font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Client a cliqué « Plat reçu » ({formatTime(order.consumerReceivedAt)})
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-brand-700" />
                    Trace immuable
                  </span>
                </div>

                {canCancel && (
                  <button
                    type="button"
                    onClick={() => setCancellingId(order.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FEECEB] text-[#DC2626] px-3.5 py-1.5 text-xs font-bold hover:bg-[#FDD8D6]"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Annuler avec motif
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal annulation tracée */}
      {cancellingId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-float animate-scale-in">
            <div className="flex items-center gap-2 text-[#DC2626]">
              <Clock className="h-5 w-5" />
              <h2 className="text-lg font-extrabold">
                Annulation tracée (anti-fraude)
              </h2>
            </div>
            <p className="text-xs text-ink-500">
              Cette commande restera visible dans l&apos;historique et le rapport du soir avec votre nom et ce motif.
            </p>
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Motif obligatoire (ex: Erreur de saisie, client insatisfait)..."
              className="input-field"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancellingId(null)}
                className="btn-secondary"
              >
                Fermer
              </button>
              <button
                type="button"
                disabled={!cancelReason.trim()}
                onClick={handleCancel}
                className="btn-primary bg-[#DC2626] hover:bg-[#B91C1C]"
              >
                Confirmer l&apos;annulation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
