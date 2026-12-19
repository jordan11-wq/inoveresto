import type { EveningReportPayload } from "../reports/pdf-generator";
import { formatFCFA } from "../utils/format";

export function buildWhatsappEveningCaption(
  report: EveningReportPayload
): string {
  const methodLines = report.methodBreakdown
    .filter((m) => m.amountFcfa > 0)
    .map((m) => `  • ${m.label} : ${formatFCFA(m.amountFcfa)} (${m.count})`)
    .join("\n");

  const waiterLines = report.waiterBreakdown
    .map(
      (w) =>
        `  • ${w.waiterName} : ${formatFCFA(w.collectedFcfa)} (${w.ordersCount} cmd)`
    )
    .join("\n");

  return [
    `🔔 *RAPPORT DU SOIR — ${report.restaurantName}*`,
    `📅 ${report.reportDateLabel} (${report.windowLabel})`,
    ``,
    `💰 *Ventes validées :* ${formatFCFA(report.totalSalesFcfa)} (${report.validOrdersCount} commandes)`,
    `✅ *Total encaissé :* ${formatFCFA(report.totalCollectedFcfa)}`,
    methodLines ? methodLines : `  • Aucun encaissement`,
    waiterLines ? `\n👤 *Par serveur :*\n${waiterLines}` : "",
    ``,
    `⚠️ *Impayés / Ouvertes :* ${report.unpaidBillsCount} (${formatFCFA(report.unpaidFcfa)})`,
    `🚫 *Annulations / Refus :* ${report.cancelledItems.length}`,
    `📦 *Écarts de stock :* ${report.stockVariances.length}`,
    report.satisfaction && report.satisfaction.reviewsCount > 0
      ? `⭐ *Satisfaction clients :* ${report.satisfaction.avgRestaurantRating.toFixed(1)}/5 ★ (${report.satisfaction.reviewsCount} avis${report.satisfaction.avgWaiterRating ? ` · Serveurs ${report.satisfaction.avgWaiterRating.toFixed(1)}/5 ★` : ""})`
      : "",
    ``,
    `📄 Le rapport complet PDF est joint ci-dessus.`,
    `🔗 Vérifier directement sur la plateforme : ${report.reportUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function normalizePhoneForMeta(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

/**
 * Envoie automatiquement le document PDF + résumé + lien direct au numéro WhatsApp du propriétaire
 * via l'API officielle Meta WhatsApp Cloud (v21.0).
 */
export async function sendEveningReportViaWhatsApp(params: {
  toPhone: string;
  filename: string;
  pdfBytes: Uint8Array;
  caption: string;
}): Promise<{
  ok: boolean;
  mode: "live_meta" | "dry_run";
  messageId?: string;
  error?: string;
}> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

  if (!phoneNumberId || !accessToken) {
    return {
      ok: true,
      mode: "dry_run",
      messageId: `dryrun_${Date.now()}`,
    };
  }

  const recipient = normalizePhoneForMeta(params.toPhone);
  if (!recipient) {
    return {
      ok: false,
      mode: "live_meta",
      error: "Numéro WhatsApp propriétaire manquant ou invalide.",
    };
  }

  // 1. Upload du fichier PDF sur les serveurs média Meta
  const form = new FormData();
  const pdfCopy = new Uint8Array(params.pdfBytes.length);
  pdfCopy.set(params.pdfBytes);
  const pdfBlob = new Blob([pdfCopy.buffer], { type: "application/pdf" });
  form.append("messaging_product", "whatsapp");
  form.append("file", pdfBlob, params.filename);

  const uploadRes = await fetch(
    `https://graph.facebook.com/v21.0/${phoneNumberId}/media`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );

  const uploadJson = (await uploadRes.json().catch(() => null)) as {
    id?: string;
    error?: { message?: string };
  } | null;

  if (!uploadRes.ok || !uploadJson?.id) {
    return {
      ok: false,
      mode: "live_meta",
      error:
        uploadJson?.error?.message ||
        "Échec de l'upload du document PDF vers WhatsApp Cloud API.",
    };
  }

  // 2. Envoi du message document PDF + légende + lien de vérification
  const sendRes = await fetch(
    `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: recipient,
        type: "document",
        document: {
          id: uploadJson.id,
          filename: params.filename,
          caption: params.caption.slice(0, 1024),
        },
      }),
    }
  );

  const sendJson = (await sendRes.json().catch(() => null)) as {
    messages?: Array<{ id?: string }>;
    error?: { message?: string };
  } | null;

  if (!sendRes.ok) {
    return {
      ok: false,
      mode: "live_meta",
      error:
        sendJson?.error?.message ||
        "Échec de l'envoi du message WhatsApp au propriétaire.",
    };
  }

  return {
    ok: true,
    mode: "live_meta",
    messageId: sendJson?.messages?.[0]?.id,
  };
}
