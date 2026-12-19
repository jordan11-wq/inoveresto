"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Printer,
  Receipt,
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

export default function CashierOpenBillsPage() {
  const { db, markBillUnpaidClosed } = useInovResto();
  const [activeReceipt, setActiveReceipt] =
    useState<CustomerReceiptPayload | null>(null);

  const cashierStaff =
    db.staff.find((s) => s.role === "cashier") ||
    db.staff.find((s) => s.id === db.activeStaffId);
  const cashierId = cashierStaff?.id || db.activeStaffId;
  const cashierName = cashierStaff
    ? `${cashierStaff.firstName} ${cashierStaff.lastName}`
    : "Caisse";

  const openBills = db.bills.filter(
    (b) => b.status === "open" || b.status === "payment_pending"
  );

  const paidBills = db.bills
    .filter((b) => b.status === "paid")
    .sort(
      (a, b) =>
        new Date(b.closedAt || b.openedAt).getTime() -
        new Date(a.closedAt || a.openedAt).getTime()
    );

  const totalOpenFcfa = openBills.reduce(
    (sum, b) => sum + Math.max(0, b.totalFcfa - b.paidFcfa),
    0
  );

  return (
    <div className="space-y-6">
      {/* En-tête additions ouvertes */}
      <div className="card-surface p-5 flex items-center justify-between gap-3 animate-fade-up">
        <div>
          <p className="text-xs font-semibold text-ink-500">
            Additions en cours de repas ({openBills.length})
          </p>
          <p className="text-2xl font-extrabold text-ink-900 data-num">
            {formatFCFA(totalOpenFcfa)}
          </p>
          <p className="text-[11px] text-ink-500 mt-0.5">
            Dès que le client règle sur son téléphone, l&apos;addition passe automatiquement dans « Encaissées » ci-dessous (aucun bouton à cliquer).
          </p>
        </div>
        <div className="h-12 w-12 rounded-2xl bg-flame-50 text-flame-600 flex items-center justify-center shrink-0">
          <Receipt className="h-6 w-6" />
        </div>
      </div>

      {/* Additions en cours (suivi live sans bouton Encaisser obligatoire) */}
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold text-ink-900 uppercase tracking-wide px-1">
          En cours ({openBills.length})
        </h2>

        {openBills.length === 0 ? (
          <div className="card-surface p-8 text-center text-sm text-ink-500">
            Aucune addition en attente — toutes les tables ont réglé.
          </div>
        ) : (
          <div className="space-y-3">
            {openBills.map((bill) => {
              const table = db.tables.find((t) => t.id === bill.tableId);
              const billOrders = db.orders.filter(
                (o) =>
                  o.billId === bill.id &&
                  o.status !== "refused" &&
                  o.status !== "cancelled"
              );
              const waiterName =
                billOrders.find((o) => o.servedByFirstName)?.servedByFirstName ||
                billOrders.find((o) => o.validatedByFirstName)
                  ?.validatedByFirstName ||
                db.staff.find((s) => s.id === table?.assignedWaiterId)
                  ?.firstName;
              const remaining = Math.max(0, bill.totalFcfa - bill.paidFcfa);

              return (
                <div
                  key={bill.id}
                  className="card-surface p-5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-extrabold text-ink-900">
                        {table?.label || "Table"} ·{" "}
                        <span className="data-num text-flame-700">
                          {formatFCFA(remaining)}
                        </span>
                      </h3>
                      <StatusBadge
                        label="En cours de repas"
                        bg="bg-[#FEF6E6]"
                        text="text-[#B45309]"
                        dot="bg-[#D97706]"
                      />
                    </div>
                    <p className="text-xs text-ink-500 flex items-center gap-2 flex-wrap">
                      <span>
                        Ouverte à {formatTime(bill.openedAt)} ·{" "}
                        {billOrders.length} commande
                        {billOrders.length > 1 ? "s" : ""}
                      </span>
                      {waiterName && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 text-brand-800 px-2 py-0.5 font-bold">
                          <UserCheck className="h-3 w-3" />
                          Serveur : {waiterName}
                        </span>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      markBillUnpaidClosed(
                        bill.id,
                        "Client parti sans régler (signalé caisse)",
                        cashierId
                      )
                    }
                    className="rounded-full bg-[#FEECEB] text-[#DC2626] px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1 hover:bg-[#FDD8D6]"
                    title="Uniquement en cas de départ sans payer (anti-fraude)"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Signaler impayé
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Additions automatiquement encaissées */}
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold text-[#15803D] uppercase tracking-wide px-1 flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4" />
          Déjà encaissées automatiquement ({paidBills.length})
        </h2>

        {paidBills.length === 0 ? (
          <div className="card-surface p-6 text-center text-xs text-ink-500">
            Les additions payées par les clients apparaîtront ici automatiquement.
          </div>
        ) : (
          <div className="space-y-2.5">
            {paidBills.map((bill) => {
              const table = db.tables.find((t) => t.id === bill.tableId);
              const pay = db.payments.find(
                (p) => p.billId === bill.id && p.status === "confirmed"
              );
              const methodLabel = pay
                ? PAYMENT_METHOD_META[pay.method].label
                : "Payé";

              return (
                <div
                  key={bill.id}
                  className="card-surface p-4 flex items-center justify-between gap-3 bg-[#F6FBF8] border-[#CBEAD7]"
                >
                  <div>
                    <p className="font-extrabold text-sm text-ink-900">
                      {table?.label || "Table"} · {methodLabel}
                    </p>
                    <p className="text-xs text-ink-500 flex items-center gap-2 flex-wrap mt-0.5">
                      <span>Encaissé à {formatTime(bill.closedAt)}</span>
                      {pay?.waiterName && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white text-brand-800 border border-brand-200 px-2 py-0.5 font-bold">
                          <UserCheck className="h-3 w-3" />
                          Servi par {pay.waiterName}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="flex items-center gap-2">
                      <p className="font-extrabold text-base text-[#15803D] data-num">
                        {formatFCFA(bill.totalFcfa)}
                      </p>
                      <StatusBadge
                        label="Encaissé ✓"
                        bg="bg-[#E6F6EC]"
                        text="text-[#15803D]"
                        dot="bg-[#16A34A]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveReceipt(
                            buildCustomerReceiptPayload(db, {
                              bill,
                              payment: pay,
                              cashierName,
                            })
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-flame-200 text-flame-700 hover:bg-flame-600 hover:text-white px-3 py-1 text-[11px] font-extrabold transition-colors active:scale-95"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Tirer facture
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadCustomerReceiptPdf(
                            buildCustomerReceiptPayload(db, {
                              bill,
                              payment: pay,
                              cashierName,
                            })
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-brand-200 text-brand-800 hover:bg-brand-700 hover:text-white px-2.5 py-1 text-[11px] font-extrabold transition-colors active:scale-95"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Reçu PDF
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
