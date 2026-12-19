"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import type { PaymentMethod } from "@/lib/domain/types";
import { PAYMENT_METHOD_META } from "@/lib/domain/constants";
import {
  generateEveningReportPdf,
  type EveningReportPayload,
} from "@/lib/reports/pdf-generator";
import { buildWhatsappEveningCaption } from "@/lib/notifications/whatsapp";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { formatFCFA, formatTime } from "@/lib/utils/format";
import { playAlert, unlockAudio } from "@/lib/utils/sound";

export default function ManagerEveningAntiFraudReportPage() {
  const { db, updateRestaurantSettings } = useInovResto();
  const [copied, setCopied] = useState(false);
  const [showWhatsappPreview, setShowWhatsappPreview] = useState(false);

  const validOrders = db.orders.filter(
    (o) => o.status !== "refused" && o.status !== "cancelled"
  );
  const totalSales = validOrders.reduce((s, o) => s + o.subtotalFcfa, 0);

  const confirmedPayments = db.payments.filter((p) => p.status === "confirmed");
  const totalCollected = confirmedPayments.reduce(
    (s, p) => s + p.amountDueFcfa,
    0
  );

  const openOrUnpaidBills = db.bills.filter(
    (b) =>
      b.status === "open" ||
      b.status === "payment_pending" ||
      b.status === "unpaid_closed"
  );
  const totalUnpaidFcfa = openOrUnpaidBills.reduce(
    (s, b) => s + Math.max(0, b.totalFcfa - b.paidFcfa),
    0
  );

  const cancelledOrRefused = db.orders.filter(
    (o) => o.status === "cancelled" || o.status === "refused"
  );

  const inventoryVariances = db.stockMovements.filter(
    (m) => m.type === "inventory_adjustment" && m.qtyDelta !== 0
  );

  const reviews = db.reviews || [];
  const satisfaction = useMemo(() => {
    if (reviews.length === 0) return undefined;
    const avgRestaurantRating = Number(
      (
        reviews.reduce((s, r) => s + r.restaurantRating, 0) / reviews.length
      ).toFixed(1)
    );
    const waiterRated = reviews.filter((r) => typeof r.waiterRating === "number");
    const avgWaiterRating =
      waiterRated.length > 0
        ? Number(
            (
              waiterRated.reduce((s, r) => s + (r.waiterRating || 0), 0) /
              waiterRated.length
            ).toFixed(1)
          )
        : undefined;
    return {
      reviewsCount: reviews.length,
      avgRestaurantRating,
      avgWaiterRating,
    };
  }, [reviews]);

  const methods: PaymentMethod[] = [
    "wave",
    "orange_money",
    "mtn_momo",
    "moov_money",
    "cash",
  ];

  // Compte par serveur (suit le nom du serveur de la commande jusqu'à l'encaissement)
  const waiterBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { waiterName: string; ordersCount: number; collectedFcfa: number }
    >();
    for (const p of confirmedPayments) {
      const name = p.waiterName || "Équipe";
      const cur = map.get(name) || {
        waiterName: name,
        ordersCount: 0,
        collectedFcfa: 0,
      };
      cur.ordersCount += 1;
      cur.collectedFcfa += p.amountDueFcfa;
      map.set(name, cur);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.collectedFcfa - a.collectedFcfa
    );
  }, [confirmedPayments]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://inov-resto.vercel.app";
  const reportUrl = `${origin}/gerant/rapport-soir?date=${todayIso}`;
  const pdfFilename = `Rapport-Soir-${db.restaurant.slug}-${todayIso}.pdf`;

  const reportPayload: EveningReportPayload = useMemo(
    () => ({
      restaurantName: db.restaurant.name,
      restaurantAddress: db.restaurant.address,
      reportDateLabel: new Date().toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }),
      windowLabel: `${db.restaurant.autoReportWindowStart || "06:00"} -> ${db.restaurant.autoReportWindowEnd || "23:00"}`,
      generatedAtLabel: formatTime(new Date().toISOString()),
      reportUrl,
      totalSalesFcfa: totalSales,
      validOrdersCount: validOrders.length,
      totalCollectedFcfa: totalCollected,
      confirmedPaymentsCount: confirmedPayments.length,
      unpaidFcfa: totalUnpaidFcfa,
      unpaidBillsCount: openOrUnpaidBills.length,
      methodBreakdown: methods.map((m) => {
        const list = confirmedPayments.filter((p) => p.method === m);
        return {
          method: m,
          label: PAYMENT_METHOD_META[m].label,
          count: list.length,
          amountFcfa: list.reduce((s, p) => s + p.amountDueFcfa, 0),
        };
      }),
      waiterBreakdown,
      cancelledItems: cancelledOrRefused.map((o) => ({
        orderNumber: o.orderNumber,
        tableLabel:
          db.tables.find((t) => t.id === o.tableId)?.label || "Table",
        amountFcfa: o.subtotalFcfa,
        actorName: o.cancelledByName || "Équipe",
        reason: o.cancelReason || "Non précisé",
      })),
      stockVariances: inventoryVariances.map((m) => {
        const st = db.stockItems.find((s) => s.id === m.stockItemId);
        return {
          productName: st?.name || "Produit",
          deltaLabel: `${m.qtyDelta > 0 ? "+" : ""}${m.qtyDelta} ${st?.unit || ""}`,
          note: m.note || "Inventaire du soir",
        };
      }),
      satisfaction,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      db,
      totalSales,
      totalCollected,
      totalUnpaidFcfa,
      waiterBreakdown,
      reportUrl,
    ]
  );

  const whatsappCaption = useMemo(
    () => buildWhatsappEveningCaption(reportPayload),
    [reportPayload]
  );

  const downloadPdfDocument = () => {
    const pdfBytes = generateEveningReportPdf(reportPayload);
    const copy = new Uint8Array(pdfBytes.length);
    copy.set(pdfBytes);
    const blob = new Blob([copy.buffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = pdfFilename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const triggerTestAutoNotification = () => {
    unlockAudio();
    playAlert("ready", true);
    updateRestaurantSettings({
      lastAutoReportSentAt: new Date().toISOString(),
    });
    setShowWhatsappPreview(true);
  };

  const copyWhatsAppSummary = () => {
    navigator.clipboard?.writeText(whatsappCaption);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const waDirectLink = `https://wa.me/${(
    db.restaurant.autoReportWhatsappPhone ||
    db.restaurant.phone ||
    ""
  ).replace(/[^\d]/g, "")}?text=${encodeURIComponent(whatsappCaption)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">
            Rapport Anti-Fraude du Soir
          </h1>
          <p className="text-xs text-ink-500">
            Plage :{" "}
            <strong>
              {db.restaurant.autoReportWindowStart} →{" "}
              {db.restaurant.autoReportWindowEnd}
            </strong>{" "}
            · Envoi auto WhatsApp{" "}
            {db.restaurant.autoReportEnabled
              ? `à ${String(db.restaurant.autoReportSendHour).padStart(2, "0")}h00 vers ${db.restaurant.autoReportWhatsappPhone}`
              : "désactivé"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadPdfDocument}
            className="btn-secondary text-xs"
          >
            <Download className="h-4 w-4 text-brand-700" />
            Télécharger PDF
          </button>

          <button
            type="button"
            onClick={triggerTestAutoNotification}
            className="btn-flame text-xs shadow-flame-glow"
          >
            <BellRing className="h-4 w-4" />
            Tester notif WhatsApp + PDF
          </button>

          <button
            type="button"
            onClick={copyWhatsAppSummary}
            className="btn-secondary text-xs"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#15803D]" />
                Copié
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copier texte
              </>
            )}
          </button>
        </div>
      </div>

      {/* Synthèse réconciliation */}
      <div className="card-insight p-6 grid grid-cols-1 md:grid-cols-3 gap-5 animate-fade-up">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-flame-200">
            Ventes validées (système)
          </p>
          <p className="text-3xl font-black mt-1">
            <AnimatedCounter value={totalSales} isCurrency />
          </p>
          <p className="text-xs text-white/75 mt-1">
            <span className="data-num font-bold">{validOrders.length}</span>{" "}
            commandes non annulées
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
            Total encaissé confirmé
          </p>
          <p className="text-3xl font-black mt-1">
            <AnimatedCounter value={totalCollected} isCurrency />
          </p>
          <p className="text-xs text-white/75 mt-1">
            <span className="data-num font-bold">
              {confirmedPayments.length}
            </span>{" "}
            encaissements (Mobile Money + Caisse)
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Reste à encaisser / Écart caisse
          </p>
          <p className="text-3xl font-black mt-1 text-amber-200">
            <AnimatedCounter
              value={Math.max(0, totalSales - totalCollected)}
              isCurrency
            />
          </p>
          <p className="text-xs text-white/75 mt-1">
            Dont{" "}
            <span className="data-num font-bold">
              {openOrUnpaidBills.length}
            </span>{" "}
            addition(s) ouverte(s) ou impayée(s)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Encaissements par canal */}
        <div className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-ink-900 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brand-700" />
            Encaissements par moyen de paiement
          </h2>
          <div className="divide-y divide-[#F0F2F1]">
            {methods.map((m) => {
              const matching = confirmedPayments.filter((p) => p.method === m);
              const sum = matching.reduce((s, p) => s + p.amountDueFcfa, 0);
              return (
                <div
                  key={m}
                  className="py-3 flex items-center justify-between text-sm"
                >
                  <span className="font-semibold text-ink-700">
                    {PAYMENT_METHOD_META[m].label}{" "}
                    <span className="text-xs text-ink-400">
                      ({matching.length})
                    </span>
                  </span>
                  <span className="font-extrabold text-ink-900 data-num">
                    {formatFCFA(sum)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compte par serveur (traçabilité jusqu'à la paie) */}
        <div className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-ink-900 flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-brand-700" />
            Compte par serveur (tables servies & payées)
          </h2>
          {waiterBreakdown.length === 0 ? (
            <p className="text-sm text-ink-500">
              Aucun encaissement attribué pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-[#F0F2F1]">
              {waiterBreakdown.map((w) => {
                const wRevs = reviews.filter(
                  (r) =>
                    r.waiterName === w.waiterName &&
                    typeof r.waiterRating === "number"
                );
                const wAvg =
                  wRevs.length > 0
                    ? (
                        wRevs.reduce((s, r) => s + (r.waiterRating || 0), 0) /
                        wRevs.length
                      ).toFixed(1)
                    : null;
                return (
                  <div
                    key={w.waiterName}
                    className="py-3 flex items-center justify-between text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-ink-900">{w.waiterName}</p>
                        {wAvg && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-extrabold text-amber-800 data-num">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                            {wAvg}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-500">
                        {w.ordersCount} addition{w.ordersCount > 1 ? "s" : ""}{" "}
                        réglée{w.ordersCount > 1 ? "s" : ""}
                      </p>
                    </div>
                    <span className="font-extrabold text-brand-800 data-num">
                      {formatFCFA(w.collectedFcfa)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Additions non encaissées */}
        <div className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-ink-900 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#D97706]" />
            Additions non encaissées ({openOrUnpaidBills.length})
          </h2>
          {openOrUnpaidBills.length === 0 ? (
            <p className="text-sm text-[#15803D] font-semibold">
              Aucune addition impayée ce soir ✓
            </p>
          ) : (
            <div className="space-y-2.5">
              {openOrUnpaidBills.map((b) => {
                const table = db.tables.find((t) => t.id === b.tableId);
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-[#FEF6E6] border border-[#FCD34D] p-3.5 flex items-center justify-between text-sm"
                  >
                    <div>
                      <p className="font-bold text-ink-900">
                        {table?.label || "Table"} ·{" "}
                        {b.status === "unpaid_closed"
                          ? "CLÔTURÉE IMPAYÉE"
                          : "Encore ouverte"}
                      </p>
                      <p className="text-xs text-ink-600">
                        Ouverte à {formatTime(b.openedAt)}
                        {b.closeNote ? ` · ${b.closeNote}` : ""}
                      </p>
                    </div>
                    <span className="font-extrabold text-[#B45309]">
                      {formatFCFA(Math.max(0, b.totalFcfa - b.paidFcfa))}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Annulations & refus tracés + Écarts stock */}
        <div className="card-surface p-5 space-y-4">
          <div className="space-y-2.5">
            <h2 className="font-bold text-ink-900 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#DC2626]" />
              Annulations & refus tracés ({cancelledOrRefused.length})
            </h2>
            {cancelledOrRefused.length === 0 ? (
              <p className="text-xs text-[#15803D] font-semibold">
                Aucune annulation ou refus aujourd&apos;hui ✓
              </p>
            ) : (
              <div className="space-y-2">
                {cancelledOrRefused.map((o) => {
                  const table = db.tables.find((t) => t.id === o.tableId);
                  return (
                    <div
                      key={o.id}
                      className="rounded-2xl bg-[#FEECEB] border border-[#FCA5A5] p-3 text-xs space-y-0.5"
                    >
                      <div className="flex justify-between font-bold text-[#B91C1C]">
                        <span>
                          {o.orderNumber} ({table?.label}) ·{" "}
                          {o.status === "refused" ? "Refusée" : "Annulée"}
                        </span>
                        <span>{formatFCFA(o.subtotalFcfa)}</span>
                      </div>
                      <p className="text-ink-700">
                        Par <strong>{o.cancelledByName || "Équipe"}</strong> à{" "}
                        {formatTime(o.cancelledAt)} — Motif : {o.cancelReason}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-[#F0F2F1] pt-3 space-y-2">
            <h3 className="font-bold text-sm text-ink-900">
              Écarts d&apos;inventaire stock ({inventoryVariances.length})
            </h3>
            {inventoryVariances.length === 0 ? (
              <p className="text-xs text-ink-500">
                Aucun écart enregistré (pensez à saisir l&apos;inventaire du soir dans l&apos;onglet Stock).
              </p>
            ) : (
              <div className="space-y-1.5">
                {inventoryVariances.map((m) => {
                  const st = db.stockItems.find((s) => s.id === m.stockItemId);
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl bg-[#FEECEB] p-2.5 flex items-center justify-between text-xs font-bold text-[#B91C1C]"
                    >
                      <span>{st?.name}</span>
                      <span>
                        {m.qtyDelta > 0 ? `+${m.qtyDelta}` : m.qtyDelta}{" "}
                        {st?.unit}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal aperçu réel de la notification WhatsApp + Document PDF reçue par le propriétaire */}
      {showWhatsappPreview && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl overflow-hidden shadow-float animate-scale-in">
            <div className="bg-[#075E54] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-full bg-[#25D366] text-white flex items-center justify-center">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold">
                    Notification WhatsApp · Inov Resto
                  </p>
                  <p className="text-[11px] text-emerald-100">
                    Destinataire : {db.restaurant.autoReportWhatsappPhone}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWhatsappPreview(false)}
                className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-[#ECE5DD] p-4 space-y-3 max-h-[65vh] overflow-y-auto">
              <div className="bg-white rounded-2xl p-3.5 shadow-sm space-y-3 text-xs text-ink-900">
                {/* Pièce jointe PDF */}
                <button
                  type="button"
                  onClick={downloadPdfDocument}
                  className="w-full rounded-xl bg-[#F5F7F6] border border-[#E2E7E5] p-3 flex items-center justify-between gap-3 text-left hover:bg-brand-50 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-10 w-10 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0">
                      <FileText className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-extrabold text-ink-900 truncate">
                        {pdfFilename}
                      </p>
                      <p className="text-[11px] text-ink-500">
                        Document PDF · Cliquer pour ouvrir / télécharger
                      </p>
                    </div>
                  </div>
                  <Download className="h-4 w-4 text-brand-700 shrink-0" />
                </button>

                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-ink-800">
                  {whatsappCaption}
                </pre>
              </div>
            </div>

            <div className="p-4 bg-white border-t border-[#ECEEED] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={downloadPdfDocument}
                className="btn-secondary text-xs py-2 min-h-[40px]"
              >
                <Download className="h-3.5 w-3.5" />
                Télécharger PDF
              </button>
              <a
                href={waDirectLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary bg-[#15803D] hover:bg-[#166534] text-xs py-2 min-h-[40px]"
              >
                Ouvrir dans WhatsApp
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
