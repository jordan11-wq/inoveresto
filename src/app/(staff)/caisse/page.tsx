"use client";

import { useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Download,
  Printer,
  Smartphone,
  UserCheck,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { PAYMENT_METHOD_META } from "@/lib/domain/constants";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ReceiptPreviewModal } from "@/components/caisse/ReceiptPreviewModal";
import {
  buildCustomerReceiptPayload,
  downloadCustomerReceiptPdf,
  type CustomerReceiptPayload,
} from "@/lib/reports/receipt-generator";
import { formatFCFA, formatTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export default function CashierLivePaymentsPage() {
  const { db, markChangeHanded } = useInovResto();
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] =
    useState<CustomerReceiptPayload | null>(null);

  const cashierStaff =
    db.staff.find((s) => s.role === "cashier") ||
    db.staff.find((s) => s.id === db.activeStaffId);
  const cashierId = cashierStaff?.id || db.activeStaffId;
  const cashierName = cashierStaff
    ? `${cashierStaff.firstName} ${cashierStaff.lastName}`
    : "Caisse";

  // Monnaies espèces à préparer et remettre au serveur (le paiement lui-même est déjà encaissé)
  const changeToPrepare = db.payments
    .filter((p) => p.changePending || p.status === "declared")
    .sort(
      (a, b) =>
        new Date(a.declaredAt).getTime() - new Date(b.declaredAt).getTime()
    );

  // Tous les encaissements (Wave, Orange Money, MTN MoMo, Moov Money, Espèces) arrivent directement ici !
  const recentConfirmed = db.payments
    .filter((p) => p.status === "confirmed")
    .sort(
      (a, b) =>
        new Date(b.confirmedAt || b.declaredAt).getTime() -
        new Date(a.confirmedAt || a.declaredAt).getTime()
    )
    .slice(0, 15);

  const handleMarkChange = (payId: string, label: string, changeFcfa: number, waiter?: string) => {
    markChangeHanded(payId, cashierId);
    setToastMsg(
      `Monnaie (${formatFCFA(changeFcfa)}) remise${waiter ? ` à ${waiter}` : ""} pour ${label} ✓`
    );
    setTimeout(() => setToastMsg(null), 3000);
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="rounded-2xl bg-[#E6F6EC] border border-[#86EFAC] px-4 py-3 text-sm font-bold text-[#15803D] flex items-center gap-2 shadow-card animate-scale-in">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Bloc 1 : Monnaie à préparer pour le serveur (Espèces avec rendu de monnaie) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-ink-900">
              Monnaie à préparer (Espèces)
            </h2>
            <p className="text-xs text-ink-500">
              Le paiement du client est déjà enregistré : préparez la monnaie et cliquez une fois remise au serveur.
            </p>
          </div>
          <span className="rounded-full bg-flame-50 border border-flame-200 text-flame-700 px-3.5 py-1.5 text-sm font-extrabold data-num shrink-0">
            {changeToPrepare.length}
          </span>
        </div>

        {changeToPrepare.length === 0 ? (
          <div className="card-surface p-6 text-center space-y-1.5 animate-fade-up">
            <div className="h-10 w-10 rounded-2xl bg-[#E6F6EC] text-[#15803D] mx-auto flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="font-bold text-sm text-ink-900">
              Aucune monnaie à préparer en attente
            </p>
            <p className="text-xs text-ink-500">
              Dès qu&apos;un client paie en espèces avec rendu de monnaie, le montant à remettre au serveur apparaît ici.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {changeToPrepare.map((pay, idx) => {
              const table = db.tables.find((t) => t.id === pay.tableId);
              const meta = PAYMENT_METHOD_META[pay.method];
              const tableLabel = table?.label || "Table";

              return (
                <div
                  key={pay.id}
                  className={`card-surface p-5 border-2 border-flame-500 space-y-4 animate-fade-up stagger-${Math.min(idx + 1, 5)}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "h-12 w-12 rounded-2xl flex items-center justify-center shrink-0",
                          meta.accentBg,
                          meta.accentText
                        )}
                      >
                        <Banknote className="h-6 w-6" />
                      </span>
                      <div>
                        <p className="text-lg font-extrabold text-ink-900">
                          {tableLabel} ·{" "}
                          <span className="data-num">
                            {formatFCFA(pay.amountDueFcfa)}
                          </span>
                        </p>
                        <p className="text-xs font-semibold text-ink-500 flex items-center gap-1.5 flex-wrap">
                          <span>
                            Payé à{" "}
                            <span className="data-num">
                              {formatTime(pay.declaredAt)}
                            </span>
                          </span>
                          {pay.waiterName && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-flame-50 text-flame-700 px-2 py-0.5 font-bold">
                              <UserCheck className="h-3 w-3" />
                              Remettre la monnaie à {pay.waiterName}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      label="Payé · Préparer monnaie"
                      bg="bg-[#E6F6EC]"
                      text="text-[#15803D]"
                      dot="bg-[#16A34A]"
                    />
                  </div>

                  <div className="rounded-2xl bg-flame-50/70 border border-flame-200 p-4 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <p className="text-[11px] font-semibold text-ink-500">
                        Addition (Payée)
                      </p>
                      <p className="text-base font-extrabold text-ink-900 data-num mt-0.5">
                        {formatFCFA(pay.amountDueFcfa)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-ink-500">
                        Donné par client
                      </p>
                      <p className="text-base font-extrabold text-ink-900 data-num mt-0.5">
                        {formatFCFA(pay.amountTenderedFcfa || pay.amountDueFcfa)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-gradient-to-br from-flame-600 to-flame-500 text-white py-1.5 px-2 shadow-sm">
                      <p className="text-[10px] font-semibold text-flame-100 uppercase">
                        Monnaie à remettre
                      </p>
                      <p className="text-lg font-black data-num">
                        {formatFCFA(pay.changeDueFcfa)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleMarkChange(
                          pay.id,
                          tableLabel,
                          pay.changeDueFcfa,
                          pay.waiterName
                        )
                      }
                      className="sm:col-span-3 btn-staff-lg w-full bg-gradient-to-r from-flame-600 to-flame-500 text-white hover:from-flame-700 hover:to-flame-600 shadow-flame-glow cursor-pointer"
                    >
                      <CheckCircle2 className="h-5 w-5" />
                      Remettre {formatFCFA(pay.changeDueFcfa)}
                      {pay.waiterName ? ` à ${pay.waiterName}` : ""} ✓
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveReceipt(
                          buildCustomerReceiptPayload(db, {
                            payment: pay,
                            cashierName,
                          })
                        )
                      }
                      className="sm:col-span-2 btn-staff-lg w-full bg-brand-700 text-white hover:bg-brand-800 shadow-sm cursor-pointer"
                    >
                      <Printer className="h-5 w-5" />
                      Facture / Reçu
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bloc 2 : Journal temps réel de tous les paiements (Wave, OM, MTN MoMo, Moov, Espèces) */}
      <section className="card-surface p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-ink-900 text-base">
              Derniers encaissements en direct
            </h3>
            <p className="text-xs text-ink-500">
              Chaque paiement validé par le client arrive automatiquement ici avec le nom du serveur.
            </p>
          </div>
          <span className="rounded-full bg-[#E6F6EC] text-[#15803D] px-3 py-1 text-xs font-extrabold">
            {recentConfirmed.length} payé{recentConfirmed.length > 1 ? "s" : ""}
          </span>
        </div>

        {recentConfirmed.length === 0 ? (
          <p className="text-xs text-ink-500">
            Aucun encaissement aujourd&apos;hui.
          </p>
        ) : (
          <div className="divide-y divide-[#F0F2F1]">
            {recentConfirmed.map((p) => {
              const table = db.tables.find((t) => t.id === p.tableId);
              const meta = PAYMENT_METHOD_META[p.method];
              const isRecent =
                p.confirmedAt &&
                Date.now() - new Date(p.confirmedAt).getTime() < 5 * 60 * 1000;

              return (
                <div
                  key={p.id}
                  className={cn(
                    "py-3.5 px-2 -mx-2 rounded-2xl flex items-center justify-between gap-3 transition",
                    isRecent && "bg-[#E6F6EC]/50"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        "h-10 w-10 rounded-xl flex items-center justify-center shrink-0",
                        meta.accentBg,
                        meta.accentText
                      )}
                    >
                      {p.method === "cash" ? (
                        <Banknote className="h-5 w-5" />
                      ) : (
                        <Smartphone className="h-5 w-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-extrabold text-sm text-ink-900">
                          {table?.label || "Table"} · {meta.label}
                        </p>
                        {isRecent && (
                          <span className="rounded-full bg-[#15803D] text-white px-2 py-0.5 text-[10px] font-extrabold uppercase">
                            Payé
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-500 flex items-center gap-1.5 flex-wrap mt-0.5">
                        <span>
                          Reçu à {formatTime(p.confirmedAt)}
                          {p.method === "cash" && p.changeDueFcfa > 0
                            ? ` · Donné ${formatFCFA(p.amountTenderedFcfa || 0)} (monnaie ${formatFCFA(p.changeDueFcfa)}${p.changePending ? " à remettre" : " remise ✓"})`
                            : ""}
                        </span>
                        {p.waiterName && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 text-brand-800 px-2 py-0.5 font-bold">
                            <UserCheck className="h-3 w-3" />
                            Servi par {p.waiterName}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0 items-end">
                    <span className="font-extrabold text-base text-[#15803D] data-num">
                      +{formatFCFA(p.amountDueFcfa)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveReceipt(
                            buildCustomerReceiptPayload(db, {
                              payment: p,
                              cashierName,
                            })
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-flame-50 border border-flame-200 text-flame-700 hover:bg-flame-600 hover:text-white px-3 py-1.5 text-[11px] font-extrabold transition-colors active:scale-95"
                        title="Aperçu & impression de la facture client"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Facture
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadCustomerReceiptPdf(
                            buildCustomerReceiptPayload(db, {
                              payment: p,
                              cashierName,
                            })
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-brand-50 border border-brand-200 text-brand-800 hover:bg-brand-700 hover:text-white px-2.5 py-1.5 text-[11px] font-extrabold transition-colors active:scale-95"
                        title="Télécharger le reçu client en PDF"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {activeReceipt && (
        <ReceiptPreviewModal
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
}
