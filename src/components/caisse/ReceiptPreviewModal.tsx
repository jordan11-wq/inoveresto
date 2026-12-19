"use client";

import { CheckCircle2, Download, Printer, Receipt, X } from "lucide-react";
import {
  downloadCustomerReceiptPdf,
  printThermalReceipt,
  type CustomerReceiptPayload,
} from "@/lib/reports/receipt-generator";
import { formatFCFA } from "@/lib/utils/format";

interface ReceiptPreviewModalProps {
  receipt: CustomerReceiptPayload;
  onClose: () => void;
}

export function ReceiptPreviewModal({
  receipt,
  onClose,
}: ReceiptPreviewModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-float animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header modal */}
        <div className="px-5 py-4 bg-gradient-to-r from-brand-800 to-brand-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Receipt className="h-5 w-5 text-flame-300" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold truncate">
                Facture & Reçu Client
              </p>
              <p className="text-[11px] text-white/75 data-num truncate">
                {receipt.receiptNumber} · Format 80 mm & PDF
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l'aperçu facture"
            className="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Aperçu ticket papier réaliste */}
        <div className="flex-1 overflow-y-auto bg-[#F3F5F4] p-4 sm:p-5">
          <div className="bg-white rounded-2xl border border-[#E2E7E5] shadow-sm p-5 space-y-4 font-mono text-xs text-ink-900">
            {/* En-tête restaurant */}
            <div className="text-center space-y-1 border-b border-dashed border-[#CBD4D0] pb-3.5">
              <p className="text-base font-black tracking-wide uppercase font-sans text-ink-900">
                {receipt.restaurantName}
              </p>
              <p className="text-[11px] text-ink-500 font-sans">
                {receipt.restaurantAddress}
              </p>
              <p className="text-[11px] text-ink-500">
                Tél : {receipt.restaurantPhone}
              </p>
            </div>

            {/* Détails facture */}
            <div className="space-y-1 text-[11px] border-b border-dashed border-[#CBD4D0] pb-3.5">
              <div className="flex justify-between gap-2">
                <span className="text-ink-500">Facture N°</span>
                <span className="font-bold">{receipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-500">Date & Heure</span>
                <span className="font-bold">
                  {receipt.dateLabel} · {receipt.timeLabel}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-500">Table</span>
                <span className="font-bold">
                  {receipt.tableLabel} ({receipt.tableZone})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-500">Serveur</span>
                <span className="font-bold font-sans">{receipt.waiterName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-500">Caissière</span>
                <span className="font-bold font-sans">{receipt.cashierName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-500">Règlement</span>
                <span className="font-bold text-[#15803D] inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  {receipt.paymentMethodLabel} (PAYÉ)
                </span>
              </div>
            </div>

            {/* Articles consommés */}
            <div className="space-y-2 border-b border-dashed border-[#CBD4D0] pb-3.5">
              <div className="flex justify-between text-[10px] font-bold uppercase text-ink-400">
                <span>Qté / Article</span>
                <span>Montant</span>
              </div>
              {receipt.items.length === 0 ? (
                <div className="flex justify-between font-bold">
                  <span className="font-sans">Consommation table</span>
                  <span>{formatFCFA(receipt.totalFcfa)}</span>
                </div>
              ) : (
                receipt.items.map((it, idx) => (
                  <div
                    key={`${it.itemName}-${idx}`}
                    className="flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold font-sans text-ink-900">
                        {it.quantity}× {it.itemName}
                      </p>
                      {it.modifiersLabel && (
                        <p className="text-[10px] text-ink-500 font-sans">
                          {it.modifiersLabel}
                        </p>
                      )}
                    </div>
                    <span className="font-bold shrink-0">
                      {formatFCFA(it.lineTotalFcfa)}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Total + espèces */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-base font-black">
                <span className="font-sans">TOTAL TTC</span>
                <span className="text-brand-800">
                  {formatFCFA(receipt.totalFcfa)}
                </span>
              </div>

              {receipt.isCash && receipt.amountTenderedFcfa ? (
                <div className="rounded-xl bg-flame-50 border border-flame-200 px-3 py-2 space-y-1 text-[11px] font-sans">
                  <div className="flex justify-between">
                    <span className="text-ink-600">Espèces reçues</span>
                    <strong className="data-num">
                      {formatFCFA(receipt.amountTenderedFcfa)}
                    </strong>
                  </div>
                  <div className="flex justify-between text-flame-800">
                    <span className="font-bold">Monnaie rendue</span>
                    <strong className="data-num font-black">
                      {formatFCFA(receipt.changeDueFcfa)}
                    </strong>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="text-center pt-2 border-t border-dashed border-[#CBD4D0] text-[11px] text-ink-500 font-sans">
              <p className="font-bold text-ink-700">Merci de votre visite !</p>
              <p>Reçu officiel généré par Inov Resto</p>
            </div>
          </div>
        </div>

        {/* Actions Caisse : Tirer la facture (Imprimer) + Télécharger PDF */}
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-white border-t border-[#ECEEED] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => printThermalReceipt(receipt)}
            className="btn-flame text-xs sm:text-sm py-3 shadow-flame-glow"
          >
            <Printer className="h-4 w-4" />
            Tirer la facture
          </button>
          <button
            type="button"
            onClick={() => downloadCustomerReceiptPdf(receipt)}
            className="btn-primary text-xs sm:text-sm py-3"
          >
            <Download className="h-4 w-4" />
            Télécharger reçu PDF
          </button>
        </div>
      </div>
    </div>
  );
}
