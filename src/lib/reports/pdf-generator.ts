import type { PaymentMethod } from "../domain/types";

export interface EveningReportPayload {
  restaurantName: string;
  restaurantAddress: string;
  reportDateLabel: string;
  windowLabel: string;
  generatedAtLabel: string;
  reportUrl: string;
  totalSalesFcfa: number;
  validOrdersCount: number;
  totalCollectedFcfa: number;
  confirmedPaymentsCount: number;
  unpaidFcfa: number;
  unpaidBillsCount: number;
  methodBreakdown: Array<{
    method: PaymentMethod;
    label: string;
    count: number;
    amountFcfa: number;
  }>;
  waiterBreakdown: Array<{
    waiterName: string;
    ordersCount: number;
    collectedFcfa: number;
  }>;
  cancelledItems: Array<{
    orderNumber: string;
    tableLabel: string;
    amountFcfa: number;
    actorName: string;
    reason: string;
  }>;
  stockVariances: Array<{
    productName: string;
    deltaLabel: string;
    note: string;
  }>;
  satisfaction?: {
    reviewsCount: number;
    avgRestaurantRating: number;
    avgWaiterRating?: number;
  };
}

function fmtFcfaAscii(amount: number): string {
  const rounded = Math.round(amount);
  const str = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${str} F CFA`;
}

/**
 * Encode une chaîne française en octets WinAnsi compatibles PDF Helvetica standard.
 */
function encodePdfText(input: string): string {
  const normalized = input
    .replace(/\u202F|\u00A0/g, " ")
    .replace(/œ/g, "oe")
    .replace(/Œ/g, "OE")
    .replace(/[’‘]/g, "'")
    .replace(/[«»“”]/g, '"')
    .replace(/[—–]/g, "-")
    .replace(/•/g, "*");

  let out = "";
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    const ch = normalized[i];
    if (ch === "\\" || ch === "(" || ch === ")") {
      out += `\\${ch}`;
    } else if (code >= 32 && code <= 126) {
      out += ch;
    } else if (code >= 160 && code <= 255) {
      out += `\\${code.toString(8).padStart(3, "0")}`;
    } else {
      out += " ";
    }
  }
  return out;
}

function truncate(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 3)}...` : text;
}

/**
 * Génère un document PDF A4 valide (%PDF-1.4) sans dépendance binaire externe.
 * Fonctionne identiquement dans le navigateur (téléchargement) et en Serverless Node (WhatsApp).
 */
export function generateEveningReportPdf(
  report: EveningReportPayload
): Uint8Array {
  const ops: string[] = [];

  // En-tête émeraude (#154D3E = 0.082 0.302 0.243)
  ops.push("0.082 0.302 0.243 rg");
  ops.push("0 742 595 100 re f");

  // Titre blanc dans l'en-tête
  ops.push("1 1 1 rg");
  ops.push(
    `BT /F2 18 Tf 40 806 Td (${encodePdfText("INOV RESTO - RAPPORT DU SOIR")}) Tj ET`
  );
  ops.push(
    `BT /F1 11 Tf 40 784 Td (${encodePdfText(
      `${report.restaurantName} | ${report.restaurantAddress}`
    )}) Tj ET`
  );
  ops.push(
    `BT /F1 9.5 Tf 40 764 Td (${encodePdfText(
      `Date : ${report.reportDateLabel} | Plage : ${report.windowLabel} | Genere le : ${report.generatedAtLabel}`
    )}) Tj ET`
  );

  // Bloc KPI Synthèse (fond gris très doux)
  ops.push("0.95 0.96 0.95 rg");
  ops.push("40 656 515 70 re f");
  ops.push("0.07 0.09 0.09 rg");

  ops.push(
    `BT /F1 8.5 Tf 55 708 Td (${encodePdfText("VENTES VALIDEES")}) Tj ET`
  );
  ops.push(
    `BT /F2 15 Tf 55 686 Td (${encodePdfText(
      fmtFcfaAscii(report.totalSalesFcfa)
    )}) Tj ET`
  );
  ops.push(
    `BT /F1 8.5 Tf 55 668 Td (${encodePdfText(
      `${report.validOrdersCount} commandes validees`
    )}) Tj ET`
  );

  ops.push(
    `BT /F1 8.5 Tf 230 708 Td (${encodePdfText("TOTAL ENCAISSE")}) Tj ET`
  );
  ops.push("0.082 0.502 0.239 rg");
  ops.push(
    `BT /F2 15 Tf 230 686 Td (${encodePdfText(
      fmtFcfaAscii(report.totalCollectedFcfa)
    )}) Tj ET`
  );
  ops.push("0.07 0.09 0.09 rg");
  ops.push(
    `BT /F1 8.5 Tf 230 668 Td (${encodePdfText(
      `${report.confirmedPaymentsCount} paiements recus`
    )}) Tj ET`
  );

  ops.push(
    `BT /F1 8.5 Tf 405 708 Td (${encodePdfText("RESTE / IMPAYES")}) Tj ET`
  );
  ops.push(report.unpaidFcfa > 0 ? "0.86 0.15 0.15 rg" : "0.082 0.502 0.239 rg");
  ops.push(
    `BT /F2 15 Tf 405 686 Td (${encodePdfText(
      fmtFcfaAscii(report.unpaidFcfa)
    )}) Tj ET`
  );
  ops.push("0.07 0.09 0.09 rg");
  ops.push(
    `BT /F1 8.5 Tf 405 668 Td (${encodePdfText(
      `${report.unpaidBillsCount} addition(s) ouverte(s)`
    )}) Tj ET`
  );

  let y = 630;
  const drawSectionTitle = (title: string) => {
    ops.push("0.082 0.302 0.243 rg");
    ops.push(`BT /F2 11.5 Tf 40 ${y} Td (${encodePdfText(title)}) Tj ET`);
    ops.push("0.88 0.90 0.89 RG 0.8 w");
    ops.push(`40 ${y - 6} m 555 ${y - 6} l S`);
    ops.push("0.07 0.09 0.09 rg");
    y -= 22;
  };

  // Section 1 : Encaissements par moyen de paiement
  drawSectionTitle("1. Encaissements par moyen de paiement");
  for (const row of report.methodBreakdown) {
    ops.push(
      `BT /F1 10 Tf 48 ${y} Td (${encodePdfText(
        `${row.label} (${row.count} trans.)`
      )}) Tj ET`
    );
    ops.push(
      `BT /F2 10 Tf 410 ${y} Td (${encodePdfText(
        fmtFcfaAscii(row.amountFcfa)
      )}) Tj ET`
    );
    y -= 17;
  }

  y -= 10;
  // Section 2 : Compte par serveur
  drawSectionTitle("2. Suivi & encaissements par serveur");
  if (report.waiterBreakdown.length === 0) {
    ops.push(
      `BT /F1 9.5 Tf 48 ${y} Td (${encodePdfText("Aucune activite serveur enregistree.")}) Tj ET`
    );
    y -= 17;
  } else {
    for (const w of report.waiterBreakdown.slice(0, 6)) {
      ops.push(
        `BT /F1 10 Tf 48 ${y} Td (${encodePdfText(
          `Serveur : ${w.waiterName} (${w.ordersCount} commande(s))`
        )}) Tj ET`
      );
      ops.push(
        `BT /F2 10 Tf 410 ${y} Td (${encodePdfText(
          fmtFcfaAscii(w.collectedFcfa)
        )}) Tj ET`
      );
      y -= 17;
    }
  }

  y -= 10;
  // Section 3 : Annulations & Refus (Anti-fraude)
  drawSectionTitle(
    `3. Annulations & refus traces (${report.cancelledItems.length})`
  );
  if (report.cancelledItems.length === 0) {
    ops.push("0.082 0.502 0.239 rg");
    ops.push(
      `BT /F1 9.5 Tf 48 ${y} Td (${encodePdfText(
        "Aucune commande annulee ou refusee sur cette periode."
      )}) Tj ET`
    );
    ops.push("0.07 0.09 0.09 rg");
    y -= 17;
  } else {
    for (const c of report.cancelledItems.slice(0, 5)) {
      ops.push("0.75 0.12 0.12 rg");
      ops.push(
        `BT /F1 9 Tf 48 ${y} Td (${encodePdfText(
          truncate(
            `${c.orderNumber} (${c.tableLabel}) - ${fmtFcfaAscii(c.amountFcfa)} | Par ${c.actorName} : ${c.reason}`,
            92
          )
        )}) Tj ET`
      );
      ops.push("0.07 0.09 0.09 rg");
      y -= 15;
    }
  }

  y -= 10;
  // Section 4 : Écarts de stock
  drawSectionTitle(
    `4. Ecarts d'inventaire stock (${report.stockVariances.length})`
  );
  if (report.stockVariances.length === 0) {
    ops.push(
      `BT /F1 9.5 Tf 48 ${y} Td (${encodePdfText(
        "Aucun ecart de stock enregistre (ou inventaire physique en attente)."
      )}) Tj ET`
    );
    y -= 17;
  } else {
    for (const sv of report.stockVariances.slice(0, 5)) {
      ops.push("0.75 0.12 0.12 rg");
      ops.push(
        `BT /F1 9 Tf 48 ${y} Td (${encodePdfText(
          truncate(`${sv.productName} : ${sv.deltaLabel} (${sv.note})`, 92)
        )}) Tj ET`
      );
      ops.push("0.07 0.09 0.09 rg");
      y -= 15;
    }
  }

  // Section 5 : Satisfaction clients (si avis présents)
  if (report.satisfaction && report.satisfaction.reviewsCount > 0 && y > 120) {
    y -= 10;
    drawSectionTitle(
      `5. Satisfaction clients (${report.satisfaction.reviewsCount} avis verifies)`
    );
    const waiterPart = report.satisfaction.avgWaiterRating
      ? ` | Note moyenne serveurs : ${report.satisfaction.avgWaiterRating.toFixed(1)}/5`
      : "";
    ops.push("0.082 0.302 0.243 rg");
    ops.push(
      `BT /F2 9.5 Tf 48 ${y} Td (${encodePdfText(
        `Note moyenne restaurant : ${report.satisfaction.avgRestaurantRating.toFixed(1)}/5${waiterPart}`
      )}) Tj ET`
    );
    ops.push("0.07 0.09 0.09 rg");
  }

  // Pied de page avec lien direct vers la plateforme
  ops.push("0.94 0.96 0.95 rg");
  ops.push("40 36 515 44 re f");
  ops.push("0.082 0.302 0.243 rg");
  ops.push(
    `BT /F2 9 Tf 52 62 Td (${encodePdfText(
      "Verifier le detail complet en ligne sur Inov Resto :"
    )}) Tj ET`
  );
  ops.push("0.15 0.20 0.20 rg");
  ops.push(
    `BT /F1 8.5 Tf 52 46 Td (${encodePdfText(report.reportUrl)}) Tj ET`
  );

  const streamContent = ops.join("\n");
  const streamBytes = new TextEncoder().encode(streamContent);

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
    `6 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  const header = "%PDF-1.4\n";
  let body = header;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(new TextEncoder().encode(body).length);
    body += obj;
  }

  const xrefOffset = new TextEncoder().encode(body).length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new TextEncoder().encode(body + xref + trailer);
}
