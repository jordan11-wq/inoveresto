"use client";

import { BellRing, CheckCircle2, Truck } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { ElapsedTimer } from "@/components/ui/ElapsedTimer";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function WaiterReadyPage() {
  const { db, activeStaff, markOrderOnTheWay, markOrderServed } =
    useInovResto();

  const waiterId =
    activeStaff.role === "waiter"
      ? activeStaff.id
      : db.staff.find((s) => s.role === "waiter")?.id || activeStaff.id;

  const readyOrders = db.orders
    .filter((o) => o.status === "ready" || o.status === "on_the_way")
    .sort(
      (a, b) =>
        new Date(a.readyAt || a.createdAt).getTime() -
        new Date(b.readyAt || b.createdAt).getTime()
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-ink-900">
            Plats prêts à servir
          </h1>
          <p className="text-xs text-ink-500">
            Appuyer sur « Servi » envoie automatiquement le lien Payer au client.
          </p>
        </div>
        <span className="rounded-full bg-[#E6F6EC] text-[#15803D] px-3.5 py-1.5 text-sm font-extrabold data-num">
          {readyOrders.length}
        </span>
      </div>

      {readyOrders.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-2 animate-fade-up">
          <div className="h-12 w-12 rounded-2xl bg-flame-50 text-flame-600 mx-auto flex items-center justify-center">
            <BellRing className="h-6 w-6" />
          </div>
          <p className="font-bold text-ink-900">Aucun plat en attente au passe</p>
          <p className="text-sm text-ink-500">
            Dès que la cuisine marque un ticket « Prêt », il apparaît ici avec alerte sonore.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {readyOrders.map((order, idx) => {
            const table = db.tables.find((t) => t.id === order.tableId);
            const isOnWay = order.status === "on_the_way";
            return (
              <div
                key={order.id}
                className={`card-surface p-5 border-2 border-[#86EFAC] space-y-4 animate-fade-up stagger-${Math.min(idx + 1, 5)}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-2xl bg-[#E6F6EC] text-[#15803D] px-3.5 py-1.5 text-lg font-extrabold">
                      {table?.label || "Table"}
                    </span>
                    <div>
                      <p className="font-bold text-sm text-ink-900">
                        <span className="data-num">{order.orderNumber}</span> ·{" "}
                        {table?.zone}
                      </p>
                      <StatusBadge
                        label={isOnWay ? "En route vers la table" : "Prêt en cuisine"}
                        bg="bg-[#E6F6EC]"
                        text="text-[#15803D]"
                        dot="bg-[#16A34A]"
                        pulse={!isOnWay}
                        className="mt-1"
                      />
                    </div>
                  </div>
                  <ElapsedTimer
                    fromIso={order.readyAt || order.createdAt}
                    warnMinutes={4}
                    dangerMinutes={8}
                  />
                </div>

                <div className="space-y-2 bg-[#FAFBFB] rounded-2xl p-3.5 border border-[#ECEEED]">
                  {order.items.map((item) => (
                    <div key={item.id}>
                      <p className="font-extrabold text-base text-ink-900">
                        {item.quantity}× {item.itemName}
                      </p>
                      {item.modifiers.length > 0 && (
                        <p className="text-xs text-ink-500">
                          {item.modifiers.map((m) => m.name).join(" · ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {!isOnWay ? (
                    <button
                      type="button"
                      onClick={() => markOrderOnTheWay(order.id, waiterId)}
                      className="btn-staff-lg bg-[#EBF3FE] text-[#1D4ED8] hover:bg-[#DBEAFE]"
                    >
                      <Truck className="h-5 w-5" />
                      En route
                    </button>
                  ) : (
                    <div className="rounded-2xl bg-[#EBF3FE] text-[#1D4ED8] flex items-center justify-center text-xs font-bold px-3">
                      Notifié au client ✓
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => markOrderServed(order.id, waiterId)}
                    className="btn-staff-lg bg-[#15803D] text-white hover:bg-[#166534] shadow-float"
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    Servi !
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
