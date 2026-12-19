"use client";

import { Banknote, Smartphone } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import type { PaymentMethod } from "@/lib/domain/types";
import { PAYMENT_METHOD_META } from "@/lib/domain/constants";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { formatFCFA } from "@/lib/utils/format";

export default function CashierSummaryPage() {
  const { db } = useInovResto();

  const confirmedPayments = db.payments.filter((p) => p.status === "confirmed");
  const totalCollected = confirmedPayments.reduce(
    (sum, p) => sum + p.amountDueFcfa,
    0
  );

  const openTotal = db.bills
    .filter((b) => b.status === "open" || b.status === "payment_pending")
    .reduce((sum, b) => sum + Math.max(0, b.totalFcfa - b.paidFcfa), 0);

  const methods: PaymentMethod[] = [
    "wave",
    "orange_money",
    "mtn_momo",
    "moov_money",
    "cash",
  ];

  return (
    <div className="space-y-5">
      <div className="card-insight p-6 space-y-2 animate-fade-up">
        <p className="text-xs font-semibold uppercase tracking-wider text-flame-200">
          Total encaissé aujourd&apos;hui
        </p>
        <p className="text-4xl font-black tracking-tight data-num">
          <AnimatedCounter value={totalCollected} isCurrency />
        </p>
        <p className="text-xs text-white/75">
          <span className="data-num font-bold">{confirmedPayments.length}</span>{" "}
          encaissement{confirmedPayments.length > 1 ? "s" : ""} confirmé
          {confirmedPayments.length > 1 ? "s" : ""} · Additions encore ouvertes :{" "}
          <strong className="data-num">{formatFCFA(openTotal)}</strong>
        </p>
      </div>

      <div className="card-surface p-5 space-y-3 animate-fade-up stagger-1">
        <h3 className="font-extrabold text-ink-900">
          Répartition par moyen de paiement
        </h3>
        <div className="space-y-2.5">
          {methods.map((m) => {
            const meta = PAYMENT_METHOD_META[m];
            const matching = confirmedPayments.filter((p) => p.method === m);
            const sum = matching.reduce((s, p) => s + p.amountDueFcfa, 0);
            const pct =
              totalCollected > 0 ? Math.round((sum / totalCollected) * 100) : 0;

            return (
              <div
                key={m}
                className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-flame-200 p-4 space-y-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`h-9 w-9 rounded-xl flex items-center justify-center ${meta.accentBg} ${meta.accentText}`}
                    >
                      {m === "cash" ? (
                        <Banknote className="h-4 w-4" />
                      ) : (
                        <Smartphone className="h-4 w-4" />
                      )}
                    </span>
                    <div>
                      <p className="font-bold text-sm text-ink-900">
                        {meta.label}
                      </p>
                      <p className="text-xs text-ink-500">
                        <span className="data-num">{matching.length}</span>{" "}
                        transaction{matching.length > 1 ? "s" : ""} (
                        <span className="data-num">{pct}%</span>)
                      </p>
                    </div>
                  </div>
                  <span className="font-extrabold text-base text-ink-900 data-num">
                    {formatFCFA(sum)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#E9ECEB] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-flame-600 to-flame-400 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
