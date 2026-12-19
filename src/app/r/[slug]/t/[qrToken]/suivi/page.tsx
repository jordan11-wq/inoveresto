"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  PlusCircle,
  Star,
  Truck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { computeTableStatus } from "@/lib/domain/state-machine";
import { ORDER_STATUS_META } from "@/lib/domain/constants";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatFCFA, formatTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const STEPS = [
  { key: "validated", label: "Validée", icon: UserCheck },
  { key: "in_preparation", label: "Cuisine", icon: ChefHat },
  { key: "ready", label: "Prête", icon: CheckCircle2 },
  { key: "on_the_way", label: "En route", icon: Truck },
  { key: "served", label: "Servie", icon: CheckCircle2 },
] as const;

function getStepIndex(status: string): number {
  switch (status) {
    case "pending_validation":
    case "awaiting_payment":
      return -1;
    case "validated":
      return 0;
    case "in_preparation":
      return 1;
    case "ready":
      return 2;
    case "on_the_way":
      return 3;
    case "served":
      return 4;
    default:
      return -1;
  }
}

export default function ConsumerTrackingPage() {
  const params = useParams<{ slug: string; qrToken: string }>();
  const { db, markConsumerReceived } = useInovResto();

  const table =
    db.tables.find((t) => t.qrToken === params.qrToken) || db.tables[0];
  const basePath = `/r/${params.slug}/t/${params.qrToken}`;

  const tableState = computeTableStatus(
    table.id,
    db.bills,
    db.orders,
    db.payments
  );

  // Affiche aussi les commandes récentes refusées de cette table
  const recentTableOrders = db.orders
    .filter((o) =>
      tableState.activeBill
        ? o.billId === tableState.activeBill.id
        : o.tableId === table.id &&
          Date.now() - new Date(o.createdAt).getTime() < 30 * 60 * 1000
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  const hasReceivedOrder = tableState.activeOrders.some(
    (o) => o.status === "served" && Boolean(o.consumerReceivedAt)
  );

  // En mode prépayé (ou après paiement), proposer de noter le serveur & le restaurant dès le plat reçu
  const recentlyPaidUnreviewedBill = !tableState.activeBill
    ? db.bills
        .filter(
          (b) =>
            b.tableId === table.id &&
            b.status === "paid" &&
            b.closedAt &&
            Date.now() - new Date(b.closedAt).getTime() < 30 * 60 * 1000 &&
            !(db.reviews || []).some((r) => r.billId === b.id)
        )
        .sort(
          (a, b) =>
            new Date(b.closedAt || 0).getTime() -
            new Date(a.closedAt || 0).getTime()
        )[0]
    : undefined;

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center justify-between gap-2 animate-fade-up">
        <div>
          <h2 className="text-xl font-extrabold text-ink-900">
            Suivi de votre table
          </h2>
          <p className="text-xs text-ink-500">
            Mises à jour en temps réel · {table.label}
          </p>
        </div>

        <Link
          href={basePath}
          className="inline-flex items-center gap-1.5 rounded-full bg-white border border-flame-200 px-3.5 py-2 text-xs font-bold text-flame-700 shadow-sm hover:bg-flame-50 transition-all active:scale-95"
        >
          <PlusCircle className="h-4 w-4" />
          Ajouter au repas
        </Link>
      </div>

      {/* CTA « Payer maintenant » qui sort dès que le client a confirmé « Plat reçu » */}
      {tableState.activeBill &&
        tableState.remainingFcfa > 0 &&
        hasReceivedOrder && (
          <div className="card-insight p-5 flex items-center justify-between gap-4 animate-scale-in">
            <div className="space-y-1">
              <p className="text-xs text-flame-200 font-bold uppercase tracking-wide">
                Plat reçu · Passez au paiement
              </p>
              <p className="text-2xl font-extrabold data-num">
                {formatFCFA(tableState.remainingFcfa)}
              </p>
              <p className="text-xs text-white/75">
                Wave, Orange Money, MTN MoMo, Moov ou Espèces
              </p>
            </div>
            <Link
              href={`${basePath}/payer`}
              className="btn-flame shrink-0 py-3 px-5 text-sm shadow-flame-glow"
            >
              <CreditCard className="h-4 w-4" />
              Payer maintenant
            </Link>
          </div>
        )}

      {/* Invitation à noter le serveur et le restaurant après paiement */}
      {recentlyPaidUnreviewedBill && (
        <div className="card-insight p-5 flex items-center justify-between gap-4 animate-scale-in">
          <div className="space-y-1">
            <p className="text-xs text-flame-200 font-bold uppercase tracking-wide flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              Addition réglée · Votre avis compte
            </p>
            <p className="text-base font-extrabold">
              Notez votre serveur et {db.restaurant.name}
            </p>
            <p className="text-xs text-white/75">
              Politesse, rapidité et cadre — en moins de 10 secondes
            </p>
          </div>
          <Link
            href={`${basePath}/payer`}
            className="btn-flame shrink-0 py-2.5 px-4 text-xs shadow-flame-glow"
          >
            <Star className="h-4 w-4 fill-white" />
            Noter ★
          </Link>
        </div>
      )}

      {recentTableOrders.length === 0 ? (
        <div className="card-surface p-8 text-center space-y-3 animate-fade-up">
          <div className="h-12 w-12 rounded-2xl bg-flame-50 text-flame-600 mx-auto flex items-center justify-center">
            <Clock className="h-6 w-6" />
          </div>
          <h3 className="font-bold text-ink-900">Aucune commande en cours</h3>
          <p className="text-sm text-ink-500">
            Consultez la carte et personnalisez vos plats pour démarrer votre commande sur {table.label}.
          </p>
          <Link href={basePath} className="btn-flame inline-flex shadow-flame-glow">
            Voir le menu
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {recentTableOrders.map((order, orderIdx) => {
            const meta = ORDER_STATUS_META[order.status];
            const stepIdx = getStepIndex(order.status);
            const isFailed =
              order.status === "refused" || order.status === "cancelled";

            return (
              <div
                key={order.id}
                className={cn(
                  "card-surface p-5 space-y-4 animate-fade-up",
                  `stagger-${Math.min(orderIdx + 1, 5)}`
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-ink-900">
                        Commande{" "}
                        <span className="data-num text-flame-700">
                          {order.orderNumber}
                        </span>
                      </span>
                      <span className="text-xs text-ink-400 data-num">
                        {formatTime(order.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-brand-800 mt-0.5">
                      {order.status === "validated" &&
                      order.validatedByFirstName
                        ? `Reçue par ${order.validatedByFirstName} (serveur)`
                        : order.status === "on_the_way" &&
                            order.servedByFirstName
                          ? `${order.servedByFirstName} arrive vers votre table !`
                          : meta.consumerLabel}
                    </p>
                  </div>
                  <StatusBadge
                    label={meta.shortLabel}
                    bg={meta.bg}
                    text={meta.text}
                    dot={meta.dot}
                    pulse={
                      order.status === "ready" || order.status === "on_the_way"
                    }
                  />
                </div>

                {/* Refusal / Cancel alert */}
                {isFailed ? (
                  <div className="rounded-2xl bg-[#FEECEB] border border-[#FCA5A5] p-3.5 flex items-start gap-2.5 text-xs text-[#B91C1C]">
                    <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Motif : {order.cancelReason}</p>
                      <p className="mt-0.5 text-[#DC2626]/80">
                        Vous pouvez repasser commande depuis le menu ou appeler un serveur.
                      </p>
                    </div>
                  </div>
                ) : (
                  /* Progress stepper */
                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {STEPS.map((st, idx) => {
                      const done = idx <= stepIdx;
                      const current = idx === stepIdx;
                      return (
                        <div
                          key={st.key}
                          className="flex flex-col items-center gap-1.5"
                        >
                          <div
                            className={cn(
                              "h-2 w-full rounded-full transition-all duration-300",
                              done
                                ? "bg-gradient-to-r from-flame-600 to-flame-500"
                                : "bg-[#E9ECEB]",
                              current && "ring-2 ring-flame-200"
                            )}
                          />
                          <span
                            className={cn(
                              "text-[10px] font-bold text-center",
                              done ? "text-flame-700" : "text-ink-400"
                            )}
                          >
                            {st.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Items summary */}
                <div className="border-t border-[#F0F2F1] pt-3 space-y-2">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="font-bold text-ink-900">
                          <span className="data-num">{item.quantity}×</span>{" "}
                          {item.itemName}
                        </span>
                        {item.modifiers.length > 0 && (
                          <p className="text-xs text-ink-500">
                            {item.modifiers.map((m) => m.name).join(" · ")}
                          </p>
                        )}
                      </div>
                      <span className="font-bold text-ink-700 data-num shrink-0">
                        {formatFCFA(item.lineTotalFcfa)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Confirmation "Plat reçu" puis bouton "Payer maintenant" */}
                {order.status === "served" && (
                  <div className="pt-2 space-y-2.5">
                    {order.consumerReceivedAt ? (
                      <>
                        <div className="rounded-2xl bg-[#E6F6EC] text-[#15803D] px-4 py-3 text-xs font-bold flex items-center justify-center gap-2">
                          <CheckCircle2 className="h-4 w-4" />
                          Plat reçu confirmé à{" "}
                          <span className="data-num">
                            {formatTime(order.consumerReceivedAt)}
                          </span>{" "}
                          — Bon appétit !
                        </div>
                        {tableState.activeBill && tableState.remainingFcfa > 0 && (
                          <Link
                            href={`${basePath}/payer`}
                            className="btn-flame w-full text-base shadow-flame-glow"
                          >
                            <CreditCard className="h-5 w-5" />
                            Payer maintenant ·{" "}
                            <span className="data-num">
                              {formatFCFA(tableState.remainingFcfa)}
                            </span>
                          </Link>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => markConsumerReceived(order.id)}
                        className="btn-primary w-full bg-[#15803D] hover:bg-[#166534]"
                      >
                        <CheckCircle2 className="h-5 w-5" />
                        Confirmer « Plat reçu »
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
