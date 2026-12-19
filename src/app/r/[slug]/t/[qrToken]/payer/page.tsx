"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Receipt,
  Smartphone,
  Wallet,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import type { PaymentMethod } from "@/lib/domain/types";
import {
  computeChangeDue,
  getSmartCashSuggestions,
} from "@/lib/domain/pricing";
import { computeTableStatus } from "@/lib/domain/state-machine";
import { PAYMENT_METHOD_META } from "@/lib/domain/constants";
import { PostPaymentReviewCard } from "@/components/consumer/PostPaymentReviewCard";
import {
  buildCustomerReceiptPayload,
  downloadCustomerReceiptPdf,
} from "@/lib/reports/receipt-generator";
import { formatFCFA, formatTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export default function ConsumerPaymentPage() {
  const params = useParams<{ slug: string; qrToken: string }>();
  const { db, declarePayment } = useInovResto();

  const table =
    db.tables.find((t) => t.qrToken === params.qrToken) || db.tables[0];
  const basePath = `/r/${params.slug}/t/${params.qrToken}`;

  const tableState = computeTableStatus(
    table.id,
    db.bills,
    db.orders,
    db.payments
  );

  // Dernière addition payée récemment pour afficher le reçu confirmé + la notation
  const recentlyPaidBill = !tableState.activeBill
    ? db.bills
        .filter(
          (b) =>
            b.tableId === table.id &&
            b.status === "paid" &&
            b.closedAt &&
            Date.now() - new Date(b.closedAt).getTime() < 30 * 60 * 1000
        )
        .sort(
          (a, b) =>
            new Date(b.closedAt || 0).getTime() -
            new Date(a.closedAt || 0).getTime()
        )[0]
    : undefined;

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("wave");
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [customCashInput, setCustomCashInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showBillDetails, setShowBillDetails] = useState(false);
  const cashPanelRef = useRef<HTMLDivElement | null>(null);

  const amountDue = tableState.remainingFcfa;
  const effectiveTendered = cashTendered || amountDue;
  const changeDue = computeChangeDue(amountDue, effectiveTendered);
  const quickCashBills = getSmartCashSuggestions(amountDue);

  const pendingPayment = tableState.pendingPayments[0];

  const handlePay = () => {
    if (!tableState.activeBill) return;
    setErrorMsg(null);
    const res = declarePayment({
      billId: tableState.activeBill.id,
      method: selectedMethod,
      amountTenderedFcfa:
        selectedMethod === "cash" ? effectiveTendered : undefined,
    });
    if (!res.ok) {
      setErrorMsg(res.error || "Erreur lors de la déclaration.");
    }
  };

  // Cas 1 : Addition réglée (sans attente de validation caisse !) + Notation Serveur & Restaurant
  if (recentlyPaidBill) {
    const paidPayment = db.payments.find(
      (p) => p.billId === recentlyPaidBill.id && p.status === "confirmed"
    );
    const paidMeta = paidPayment ? PAYMENT_METHOD_META[paidPayment.method] : null;
    const isCashWithChange =
      paidPayment?.method === "cash" && paidPayment.changeDueFcfa > 0;

    return (
      <div className="space-y-4 pb-8">
        <div className="card-surface p-6 sm:p-7 text-center space-y-4 animate-scale-in">
          <div className="h-14 w-14 rounded-full bg-[#E6F6EC] text-[#15803D] mx-auto flex items-center justify-center shadow-sm">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-extrabold text-ink-900">
            Merci ! Addition réglée
          </h2>
          <p className="text-sm text-ink-500">
            Votre paiement de{" "}
            <strong className="text-ink-900 data-num">
              {formatFCFA(recentlyPaidBill.totalFcfa)}
            </strong>{" "}
            {paidMeta ? (
              <>
                par <strong className="text-flame-700">{paidMeta.label}</strong>{" "}
              </>
            ) : null}
            a bien été enregistré à{" "}
            <span className="data-num">{formatTime(recentlyPaidBill.closedAt)}</span>.
          </p>

          {isCashWithChange && paidPayment && (
            <div className="rounded-2xl bg-flame-50 border border-flame-200 p-4 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-ink-600">Montant donné :</span>
                <span className="font-bold text-ink-900 data-num">
                  {formatFCFA(paidPayment.amountTenderedFcfa || 0)}
                </span>
              </div>
              <div className="flex justify-between text-flame-800 text-sm">
                <span className="font-bold">Monnaie à recevoir :</span>
                <span className="font-black data-num">
                  {formatFCFA(paidPayment.changeDueFcfa)}
                </span>
              </div>
              <p className="text-ink-600 pt-1">
                La caisse prépare votre monnaie et{" "}
                <strong className="text-ink-900">
                  {paidPayment.waiterName || "votre serveur"}
                </strong>{" "}
                vous l&apos;apporte à table.
              </p>
            </div>
          )}

          {paidPayment?.waiterName && (
            <p className="text-xs font-semibold text-brand-700 bg-brand-50 rounded-full inline-block px-3.5 py-1.5">
              {table.label} · Servi par {paidPayment.waiterName} · La caisse et le serveur ont été notifiés ✓
            </p>
          )}

          <div className="pt-1">
            <button
              type="button"
              onClick={() =>
                downloadCustomerReceiptPdf(
                  buildCustomerReceiptPayload(db, {
                    bill: recentlyPaidBill,
                    payment: paidPayment,
                  })
                )
              }
              className="btn-secondary text-xs py-2.5 px-4 min-h-[40px]"
            >
              <Download className="h-4 w-4 text-flame-600" />
              Télécharger mon reçu (PDF)
            </button>
          </div>
        </div>

        {/* Notation post-paiement du serveur et du restaurant */}
        <PostPaymentReviewCard
          billId={recentlyPaidBill.id}
          tableId={table.id}
          waiterStaffId={paidPayment?.waiterStaffId}
          waiterName={paidPayment?.waiterName}
          restaurantName={db.restaurant.name}
        />

        <div className="text-center pt-1">
          <Link href={basePath} className="btn-secondary inline-flex text-xs">
            Retour au menu
          </Link>
        </div>
      </div>
    );
  }

  // Cas 2 : Aucune addition active
  if (!tableState.activeBill || amountDue <= 0) {
    return (
      <div className="card-surface p-8 text-center space-y-3 animate-fade-up">
        <div className="h-12 w-12 rounded-2xl bg-flame-50 text-flame-600 mx-auto flex items-center justify-center">
          <Receipt className="h-6 w-6" />
        </div>
        <h2 className="font-bold text-ink-900">Aucune addition à régler</h2>
        <p className="text-sm text-ink-500">
          Commandez vos plats depuis le menu pour ouvrir votre addition sur {table.label}.
        </p>
        <Link href={basePath} className="btn-flame inline-flex shadow-flame-glow">
          Voir le menu
        </Link>
      </div>
    );
  }

  // Cas 3 : Paiement déjà déclaré, en attente confirmation Caisse
  if (pendingPayment) {
    const methodMeta = PAYMENT_METHOD_META[pendingPayment.method];
    return (
      <div className="space-y-4 animate-fade-up">
        <div className="card-insight p-6 text-center space-y-4">
          <div className="h-14 w-14 rounded-full bg-white/15 mx-auto flex items-center justify-center">
            <Clock className="h-7 w-7 text-flame-300 animate-pulse" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-flame-200">
              En attente de confirmation caisse
            </p>
            <h2 className="text-2xl font-extrabold data-num">
              {formatFCFA(pendingPayment.amountDueFcfa)}
            </h2>
            <p className="text-sm text-white/80">
              Moyen choisi : <strong>{methodMeta.label}</strong>
            </p>
          </div>

          {pendingPayment.method === "cash" ? (
            <div className="rounded-2xl bg-white/10 p-4 text-left text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-white/75">Montant donné :</span>
                <span className="font-bold data-num">
                  {formatFCFA(pendingPayment.amountTenderedFcfa || 0)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-300">
                <span>Monnaie préparée par la caisse :</span>
                <span className="font-extrabold data-num">
                  {formatFCFA(pendingPayment.changeDueFcfa)}
                </span>
              </div>
              <p className="text-xs text-white/70 pt-2">
                Un serveur ou la caisse passe récupérer vos espèces avec la monnaie exacte.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-white/10 p-4 text-xs text-white/85">
              La caisse a été notifiée de votre paiement <strong>{methodMeta.label}</strong>. Dès validation au comptoir, cet écran affichera votre reçu.
            </div>
          )}
        </div>

        <Link href={`${basePath}/suivi`} className="btn-secondary w-full">
          Retour au suivi des plats
        </Link>
      </div>
    );
  }

  const allOrderItems = tableState.activeOrders.flatMap((o) => o.items);

  return (
    <div className="space-y-3.5 pb-28">
      {/* Récapitulatif addition compact (sans zone scrollable bloquante) */}
      <div className="card-surface p-4 space-y-2.5 animate-fade-up">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-ink-500">
              Votre addition · {table.label}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink-900 data-num mt-0.5">
              {formatFCFA(amountDue)}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowBillDetails((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full bg-flame-50 border border-flame-200 px-3 py-1.5 text-xs font-bold text-flame-700 active:scale-95 transition"
          >
            <span>
              {allOrderItems.length} plat{allOrderItems.length > 1 ? "s" : ""}
            </span>
            {showBillDetails ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {(showBillDetails || allOrderItems.length <= 2) && (
          <div className="border-t border-[#F0F2F1] pt-2.5 space-y-1.5">
            {allOrderItems.map((it) => (
              <div
                key={it.id}
                className="flex justify-between gap-2 text-xs text-ink-700"
              >
                <span className="truncate">
                  <span className="data-num font-bold">{it.quantity}×</span>{" "}
                  {it.itemName}
                </span>
                <span className="font-bold data-num shrink-0">
                  {formatFCFA(it.lineTotalFcfa)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Choix moyen de paiement (compact & 100% accessible au pouce) */}
      <div className="card-surface p-4 sm:p-5 space-y-3.5 animate-fade-up stagger-1">
        <div className="flex items-center gap-2">
          <span className="h-8 w-8 rounded-xl bg-flame-50 text-flame-600 flex items-center justify-center shrink-0">
            <Wallet className="h-4 w-4" />
          </span>
          <h3 className="font-extrabold text-sm sm:text-base text-ink-900">
            Choisir votre moyen de paiement
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(
            ["wave", "orange_money", "mtn_momo", "moov_money"] as PaymentMethod[]
          ).map((method) => {
            const meta = PAYMENT_METHOD_META[method];
            const active = selectedMethod === method;
            return (
              <button
                key={method}
                type="button"
                onClick={() => setSelectedMethod(method)}
                className={cn(
                  "rounded-2xl border px-3 py-3 text-left transition-all duration-150 flex items-center justify-between gap-2 active:scale-[0.98]",
                  active
                    ? "border-flame-500 bg-flame-50/75 ring-2 ring-flame-200 shadow-sm"
                    : "border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-flame-200"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "h-9 w-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
                      meta.accentBg,
                      meta.accentText
                    )}
                  >
                    <Smartphone className="h-4 w-4" />
                  </span>
                  <span className="font-bold text-xs sm:text-sm text-ink-900 leading-tight truncate">
                    {meta.label}
                  </span>
                </div>
                {active && (
                  <CheckCircle2 className="h-4 w-4 text-flame-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Option Espèces en pleine largeur — bien visible sans scroller */}
        <button
          type="button"
          onClick={() => {
            setSelectedMethod("cash");
            if (!cashTendered || cashTendered < amountDue) {
              setCashTendered(amountDue);
            }
            setTimeout(() => {
              cashPanelRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "nearest",
              });
            }, 80);
          }}
          className={cn(
            "w-full rounded-2xl border p-3.5 text-left transition-all duration-150 flex items-center justify-between gap-2 active:scale-[0.99]",
            selectedMethod === "cash"
              ? "border-flame-500 bg-flame-50/75 ring-2 ring-flame-200 shadow-sm"
              : "border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-flame-200"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-10 w-10 rounded-xl bg-brand-700 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Banknote className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-bold text-sm text-ink-900">Espèces (FCFA)</p>
              <p className="text-[11px] text-ink-500 leading-snug">
                Indiquez votre billet pour préparer la monnaie
              </p>
            </div>
          </div>
          {selectedMethod === "cash" && (
            <CheckCircle2 className="h-5 w-5 text-flame-600 shrink-0" />
          )}
        </button>

        {/* Boutons rapides espèces */}
        {selectedMethod === "cash" && (
          <div
            ref={cashPanelRef}
            className="rounded-2xl bg-[#F5F7F6] border border-[#E2E7E5] p-3.5 space-y-3 animate-scale-in scroll-mb-36"
          >
            <p className="text-xs font-bold text-ink-900">
              Quel montant donnez-vous en espèces ?
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {quickCashBills.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setCashTendered(amt);
                    setCustomCashInput("");
                  }}
                  className={cn(
                    "rounded-xl py-2.5 px-2.5 text-xs sm:text-sm font-bold data-num border transition-all duration-150 active:scale-95",
                    effectiveTendered === amt && !customCashInput
                      ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white border-flame-600 shadow-sm"
                      : "bg-white text-ink-900 border-[#E5E7E6] hover:border-flame-200"
                  )}
                >
                  {amt === amountDue ? `Exact (${formatFCFA(amt)})` : formatFCFA(amt)}
                </button>
              ))}
            </div>

            <div>
              <label className="text-[11px] font-semibold text-ink-500 block mb-1">
                Ou saisir un autre montant (FCFA)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={amountDue}
                step={500}
                value={customCashInput}
                onChange={(e) => {
                  setCustomCashInput(e.target.value);
                  const num = Number(e.target.value);
                  if (!Number.isNaN(num) && num > 0) {
                    setCashTendered(num);
                  }
                }}
                placeholder={`Minimum ${formatFCFA(amountDue)}`}
                className="input-field bg-white data-num"
              />
            </div>

            <div className="rounded-2xl bg-white border border-flame-200 p-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-700">
                Monnaie à vous rendre :
              </span>
              <span className="text-base sm:text-lg font-extrabold text-flame-700 data-num">
                {formatFCFA(changeDue)}
              </span>
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="text-xs font-bold text-[#DC2626]">{errorMsg}</p>
        )}
      </div>

      {/* Bouton de validation flottant toujours accessible au pouce au-dessus de la nav mobile */}
      <div className="fixed bottom-[68px] inset-x-0 z-20 px-4 pb-2 pointer-events-none">
        <div className="max-w-3xl mx-auto">
          <button
            type="button"
            onClick={handlePay}
            className="pointer-events-auto btn-flame w-full text-sm sm:text-base shadow-flame-glow"
          >
            {selectedMethod === "cash"
              ? `Payer en espèces · Donné ${formatFCFA(effectiveTendered)}`
              : `Payer par ${PAYMENT_METHOD_META[selectedMethod].label} · ${formatFCFA(amountDue)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
