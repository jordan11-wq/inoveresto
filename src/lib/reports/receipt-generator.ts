import type { LocalDatabaseState } from "../data/mock-seed";
import type { Bill, Payment } from "../domain/types";
import { PAYMENT_METHOD_META } from "../domain/constants";
import { formatTime } from "../utils/format";

export interface ReceiptLineItem {
  quantity: number;
  itemName: string;
  unitPriceFcfa: number;
  lineTotalFcfa: number;
  modifiersLabel?: string;
}

export interface CustomerReceiptPayload {
  receiptNumber: string;
  restaurantName: string;
  restaurantTagline: string;
  restaurantAddress: string;
  restaurantPhone: string;
  tableLabel: string;
  tableZone: string;
  dateLabel: string;
  timeLabel: string;
  waiterName: string;
  cashierName: string;
  paymentMethodLabel: string;
  isCash: boolean;
  items: ReceiptLineItem[];
  totalFcfa: number;
  amountTenderedFcfa?: number;
  changeDueFcfa: number;
}

function fmtFcfaAscii(amount: number): string {
  const rounded = Math.round(amount);
  const str = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${str} F CFA`;
}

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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Assemble les données complètes d'une facture / reçu client à partir d'un paiement ou d'une addition.
 */
export function buildCustomerReceiptPayload(
  db: LocalDatabaseState,
  params: { payment?: Payment; bill?: Bill; cashierName?: string }
): CustomerReceiptPayload {
  const payment =
    params.payment ||
    (params.bill
      ? db.payments.find(
          (p) => p.billId === params.bill!.id && p.status === "confirmed"
        )
      : undefined);
  const bill =
    params.bill ||
    (payment ? db.bills.find((b) => b.id === payment.billId) : undefined);

  const tableId = payment?.tableId || bill?.tableId;
  const table = db.tables.find((t) => t.id === tableId);

  const billOrders = bill
    ? db.orders.filter(
        (o) =>
          o.billId === bill.id &&
          o.status !== "refused" &&
          o.status !== "cancelled"
      )
    : [];

  const items: ReceiptLineItem[] = billOrders.flatMap((ord) =>
    ord.items.map((it) => ({
      quantity: it.quantity,
      itemName: it.itemName,
      unitPriceFcfa: it.unitPriceFcfa,
      lineTotalFcfa: it.lineTotalFcfa,
      modifiersLabel:
        it.modifiers.length > 0
          ? it.modifiers.map((m) => m.name).join(", ")
          : undefined,
    }))
  );

  const paidIso =
    payment?.confirmedAt ||
    payment?.declaredAt ||
    bill?.closedAt ||
    new Date().toISOString();
  const paidDate = new Date(paidIso);
  const dateLabel = paidDate.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeLabel = formatTime(paidIso);

  const waiterName =
    payment?.waiterName ||
    billOrders.find((o) => o.servedByFirstName)?.servedByFirstName ||
    billOrders.find((o) => o.validatedByFirstName)?.validatedByFirstName ||
    db.staff.find((s) => s.id === table?.assignedWaiterId)?.firstName ||
    "Équipe en salle";

  const cashier =
    db.staff.find((s) => s.role === "cashier" && s.isActive) ||
    db.staff.find((s) => s.id === db.activeStaffId);
  const cashierName =
    params.cashierName ||
    (cashier ? `${cashier.firstName} ${cashier.lastName}` : "Caisse");

  const method = payment?.method || "cash";
  const paymentMethodLabel = PAYMENT_METHOD_META[method]?.label || "Payé";

  const shortSuffix = (payment?.id || bill?.id || "001")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(-4)
    .toUpperCase();
  const ymd = paidDate.toISOString().slice(0, 10).replace(/-/g, "");
  const receiptNumber = `FAC-${ymd}-${shortSuffix}`;

  const totalFcfa = payment?.amountDueFcfa ?? bill?.totalFcfa ?? 0;

  return {
    receiptNumber,
    restaurantName: db.restaurant.name,
    restaurantTagline: db.restaurant.tagline,
    restaurantAddress: db.restaurant.address,
    restaurantPhone: db.restaurant.phone,
    tableLabel: table?.label || "Table",
    tableZone: table?.zone || "Salle",
    dateLabel,
    timeLabel,
    waiterName,
    cashierName,
    paymentMethodLabel,
    isCash: method === "cash",
    items,
    totalFcfa,
    amountTenderedFcfa: payment?.amountTenderedFcfa,
    changeDueFcfa: payment?.changeDueFcfa ?? 0,
  };
}

/**
 * Génère un reçu / facture PDF valide (%PDF-1.4, format ticket large 320pt) sans dépendance externe.
 */
export function generateCustomerReceiptPdf(
  receipt: CustomerReceiptPayload
): Uint8Array {
  const width = 320;
  // Hauteur dynamique selon le nombre d'articles pour un rendu ticket propre
  const lineCount = receipt.items.reduce(
    (sum, it) => sum + (it.modifiersLabel ? 2 : 1),
    0
  );
  const height = Math.max(460, 340 + lineCount * 18);
  const ops: string[] = [];

  // En-tête émeraude
  ops.push("0.082 0.302 0.243 rg");
  ops.push(`0 ${height - 78} ${width} 78 re f`);

  // Nom du restaurant + infos en blanc
  ops.push("1 1 1 rg");
  ops.push(
    `BT /F2 14 Tf 20 ${height - 30} Td (${encodePdfText(
      truncate(receipt.restaurantName.toUpperCase(), 28)
    )}) Tj ET`
  );
  ops.push(
    `BT /F1 8.5 Tf 20 ${height - 46} Td (${encodePdfText(
      truncate(receipt.restaurantAddress, 46)
    )}) Tj ET`
  );
  ops.push(
    `BT /F1 8.5 Tf 20 ${height - 60} Td (${encodePdfText(
      `Tel : ${receipt.restaurantPhone}`
    )}) Tj ET`
  );

  // Titre FACTURE / REÇU + N°
  let y = height - 102;
  ops.push("0.918 0.345 0.047 rg"); // Flame orange
  ops.push(
    `BT /F2 11 Tf 20 ${y} Td (${encodePdfText("FACTURE / RECU CLIENT")}) Tj ET`
  );
  ops.push("0.07 0.09 0.09 rg");
  ops.push(
    `BT /F2 8.5 Tf 192 ${y} Td (${encodePdfText(receipt.receiptNumber)}) Tj ET`
  );

  y -= 16;
  ops.push("0.88 0.90 0.89 RG 0.7 w");
  ops.push(`20 ${y + 6} m ${width - 20} ${y + 6} l S`);

  // Métadonnées (Date, Heure, Table, Serveur, Caisse)
  const metaRows: Array<[string, string]> = [
    ["Date & Heure", `${receipt.dateLabel} a ${receipt.timeLabel}`],
    ["Table", `${receipt.tableLabel} (${receipt.tableZone})`],
    ["Serveur", receipt.waiterName],
    ["Caissiere", receipt.cashierName],
    ["Reglement", receipt.paymentMethodLabel],
  ];

  for (const [label, val] of metaRows) {
    ops.push("0.40 0.45 0.43 rg");
    ops.push(`BT /F1 8.5 Tf 20 ${y} Td (${encodePdfText(label + " :")}) Tj ET`);
    ops.push("0.07 0.09 0.09 rg");
    ops.push(
      `BT /F2 8.5 Tf 105 ${y} Td (${encodePdfText(truncate(val, 30))}) Tj ET`
    );
    y -= 14;
  }

  y -= 4;
  ops.push("0.88 0.90 0.89 RG 0.7 w");
  ops.push(`20 ${y + 6} m ${width - 20} ${y + 6} l S`);
  y -= 8;

  // En-tête colonnes articles
  ops.push("0.40 0.45 0.43 rg");
  ops.push(`BT /F2 8 Tf 20 ${y} Td (${encodePdfText("QTE / ARTICLE")}) Tj ET`);
  ops.push(`BT /F2 8 Tf 225 ${y} Td (${encodePdfText("MONTANT")}) Tj ET`);
  ops.push("0.07 0.09 0.09 rg");
  y -= 16;

  if (receipt.items.length === 0) {
    ops.push(
      `BT /F1 8.5 Tf 20 ${y} Td (${encodePdfText("Consommation table")}) Tj ET`
    );
    ops.push(
      `BT /F2 8.5 Tf 225 ${y} Td (${encodePdfText(
        fmtFcfaAscii(receipt.totalFcfa)
      )}) Tj ET`
    );
    y -= 16;
  } else {
    for (const item of receipt.items) {
      ops.push(
        `BT /F2 9 Tf 20 ${y} Td (${encodePdfText(
          truncate(`${item.quantity}x ${item.itemName}`, 32)
        )}) Tj ET`
      );
      ops.push(
        `BT /F2 9 Tf 225 ${y} Td (${encodePdfText(
          fmtFcfaAscii(item.lineTotalFcfa)
        )}) Tj ET`
      );
      y -= 14;
      if (item.modifiersLabel) {
        ops.push("0.40 0.45 0.43 rg");
        ops.push(
          `BT /F1 7.5 Tf 28 ${y} Td (${encodePdfText(
            truncate(item.modifiersLabel, 38)
          )}) Tj ET`
        );
        ops.push("0.07 0.09 0.09 rg");
        y -= 12;
      }
    }
  }

  y -= 6;
  ops.push("0.082 0.302 0.243 RG 1.1 w");
  ops.push(`20 ${y + 8} m ${width - 20} ${y + 8} l S`);
  y -= 12;

  // Bloc TOTAL TTC FCFA
  ops.push("0.94 0.96 0.95 rg");
  ops.push(`20 ${y - 10} ${width - 40} 30 re f`);
  ops.push("0.07 0.09 0.09 rg");
  ops.push(`BT /F2 11 Tf 30 ${y} Td (${encodePdfText("TOTAL PAYE TTC")}) Tj ET`);
  ops.push("0.082 0.302 0.243 rg");
  ops.push(
    `BT /F2 12 Tf 192 ${y} Td (${encodePdfText(
      fmtFcfaAscii(receipt.totalFcfa)
    )}) Tj ET`
  );
  y -= 24;

  // Détail espèces si applicable
  if (receipt.isCash && receipt.amountTenderedFcfa) {
    ops.push("0.35 0.40 0.38 rg");
    ops.push(
      `BT /F1 8.5 Tf 20 ${y} Td (${encodePdfText(
        `Especes recues : ${fmtFcfaAscii(receipt.amountTenderedFcfa)}`
      )}) Tj ET`
    );
    y -= 13;
    ops.push(
      `BT /F2 8.5 Tf 20 ${y} Td (${encodePdfText(
        `Monnaie rendue : ${fmtFcfaAscii(receipt.changeDueFcfa)}`
      )}) Tj ET`
    );
    y -= 16;
  }

  // Pied de page remerciement
  ops.push("0.40 0.45 0.43 rg");
  ops.push(
    `BT /F2 8.5 Tf 20 34 Td (${encodePdfText(
      "Merci de votre visite ! A tres bientot."
    )}) Tj ET`
  );
  ops.push(
    `BT /F1 7.5 Tf 20 20 Td (${encodePdfText(
      "Recu officiel genere par Inov Resto (Cote d'Ivoire)"
    )}) Tj ET`
  );

  const streamContent = ops.join("\n");
  const streamBytes = new TextEncoder().encode(streamContent);

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
    `6 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let body = "%PDF-1.4\n";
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

/** Télécharge le reçu client en PDF (.pdf) */
export function downloadCustomerReceiptPdf(
  receipt: CustomerReceiptPayload
): void {
  const bytes = generateCustomerReceiptPdf(receipt);
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const slugName = receipt.restaurantName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  a.download = `Facture-${slugName}-${receipt.receiptNumber}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Ouvre une fenêtre d'impression calibrée imprimante thermique 80mm / A4 */
export function printThermalReceipt(receipt: CustomerReceiptPayload): void {
  if (typeof window === "undefined") return;
  const win = window.open("", "_blank", "width=400,height=680");
  if (!win) {
    // Fallback si popup bloquée : télécharge le PDF
    downloadCustomerReceiptPdf(receipt);
    return;
  }

  const rowsHtml =
    receipt.items.length > 0
      ? receipt.items
          .map(
            (it) => `
          <tr>
            <td style="padding:5px 0;vertical-align:top;">
              <strong>${it.quantity}× ${escapeHtml(it.itemName)}</strong>
              ${
                it.modifiersLabel
                  ? `<div style="font-size:11px;color:#555;">${escapeHtml(it.modifiersLabel)}</div>`
                  : ""
              }
            </td>
            <td style="padding:5px 0;text-align:right;white-space:nowrap;font-weight:700;">
              ${escapeHtml(fmtFcfaAscii(it.lineTotalFcfa))}
            </td>
          </tr>`
          )
          .join("")
      : `<tr><td style="padding:6px 0;">Consommation table</td><td style="text-align:right;font-weight:700;">${escapeHtml(fmtFcfaAscii(receipt.totalFcfa))}</td></tr>`;

  const cashHtml =
    receipt.isCash && receipt.amountTenderedFcfa
      ? `
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-top:6px;">
        <span>Espèces reçues</span>
        <strong>${escapeHtml(fmtFcfaAscii(receipt.amountTenderedFcfa))}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-top:3px;">
        <span>Monnaie rendue</span>
        <strong>${escapeHtml(fmtFcfaAscii(receipt.changeDueFcfa))}</strong>
      </div>`
      : "";

  win.document.write(`<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Facture ${escapeHtml(receipt.receiptNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      color: #111;
      max-width: 76mm;
      margin: 0 auto;
      padding: 8px;
      font-size: 12px;
      line-height: 1.4;
    }
    .center { text-align: center; }
    .sep { border-top: 1px dashed #444; margin: 10px 0; }
    table { width: 100%; border-collapse: collapse; }
    .total-box {
      display: flex;
      justify-content: space-between;
      font-size: 15px;
      font-weight: 800;
      padding: 6px 0;
    }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:16px;font-weight:900;letter-spacing:0.5px;">${escapeHtml(receipt.restaurantName.toUpperCase())}</div>
    <div style="font-size:11px;color:#444;">${escapeHtml(receipt.restaurantAddress)}</div>
    <div style="font-size:11px;color:#444;">Tél : ${escapeHtml(receipt.restaurantPhone)}</div>
  </div>
  <div class="sep"></div>
  <div style="font-size:11px;">
    <div><strong>FACTURE N° :</strong> ${escapeHtml(receipt.receiptNumber)}</div>
    <div><strong>Date :</strong> ${escapeHtml(receipt.dateLabel)} à ${escapeHtml(receipt.timeLabel)}</div>
    <div><strong>Table :</strong> ${escapeHtml(receipt.tableLabel)} (${escapeHtml(receipt.tableZone)})</div>
    <div><strong>Serveur :</strong> ${escapeHtml(receipt.waiterName)}</div>
    <div><strong>Caissière :</strong> ${escapeHtml(receipt.cashierName)}</div>
    <div><strong>Paiement :</strong> ${escapeHtml(receipt.paymentMethodLabel)} (PAYÉ)</div>
  </div>
  <div class="sep"></div>
  <table>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="sep"></div>
  <div class="total-box">
    <span>TOTAL TTC</span>
    <span>${escapeHtml(fmtFcfaAscii(receipt.totalFcfa))}</span>
  </div>
  ${cashHtml}
  <div class="sep"></div>
  <div class="center" style="font-size:11px;margin-top:8px;">
    <strong>Merci de votre visite !</strong><br/>
    À très bientôt chez ${escapeHtml(receipt.restaurantName)}<br/>
    <span style="color:#666;font-size:10px;">Propulsé par Inov Resto</span>
  </div>
  <script>
    window.onload = function() {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`);
  win.document.close();
}
