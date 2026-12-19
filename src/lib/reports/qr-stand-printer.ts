export interface QrStandItem {
  label: string;
  zone: string;
  qrDataUrl: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Génère une planche A4 prête à imprimer et plastifier (chevalets QR codes de table)
 * avec branding du restaurant, n° de table, zone et moyens de paiement acceptés.
 */
export function printQrTableStands(params: {
  restaurantName: string;
  restaurantTagline: string;
  stands: QrStandItem[];
}): void {
  if (typeof window === "undefined" || params.stands.length === 0) return;
  const win = window.open("", "_blank", "width=900,height=720");
  if (!win) return;

  const cardsHtml = params.stands
    .map(
      (s) => `
    <div class="stand">
      <div class="stand-head">
        <div class="resto-name">${escapeHtml(params.restaurantName)}</div>
        <div class="resto-sub">${escapeHtml(params.restaurantTagline)}</div>
      </div>

      <div class="stand-body">
        <div class="table-pill">${escapeHtml(s.label)} · ${escapeHtml(s.zone)}</div>
        <div class="qr-frame">
          <img src="${s.qrDataUrl.startsWith("data:image/") ? escapeHtml(s.qrDataUrl) : ""}" alt="QR ${escapeHtml(s.label)}" />
        </div>
        <div class="cta-title">Scannez pour commander &amp; payer</div>
        <div class="cta-sub">Menu photo · Sans application à installer</div>
        <div class="payments">
          <span>Wave</span>
          <span>Orange Money</span>
          <span>MTN MoMo</span>
          <span>Moov</span>
          <span>Espèces</span>
        </div>
      </div>

      <div class="stand-foot">Propulsé par <strong>Inov Resto</strong></div>
    </div>`
    )
    .join("");

  win.document.write(`<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Chevalets QR — ${escapeHtml(params.restaurantName)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0;
      padding: 12px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #F6F6F3;
      color: #101816;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding: 12px 16px;
      background: #0B2E24;
      color: #fff;
      border-radius: 14px;
    }
    .toolbar button {
      background: linear-gradient(90deg, #EA580C, #F97316);
      color: #fff;
      border: none;
      border-radius: 999px;
      padding: 10px 18px;
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
    }
    .stand {
      background: #fff;
      border: 1.5px dashed #BFCAC5;
      border-radius: 22px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .stand-head {
      background: linear-gradient(135deg, #154D3E 0%, #0B2E24 100%);
      color: #fff;
      text-align: center;
      padding: 16px 14px 14px;
    }
    .resto-name {
      font-size: 17px;
      font-weight: 900;
      letter-spacing: -0.02em;
    }
    .resto-sub {
      font-size: 11px;
      color: rgba(255,255,255,0.78);
      margin-top: 3px;
    }
    .stand-body {
      padding: 16px 14px 14px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    .table-pill {
      display: inline-block;
      background: #FFF7ED;
      border: 1.5px solid #FED7AA;
      color: #C2410C;
      font-weight: 900;
      font-size: 14px;
      padding: 5px 16px;
      border-radius: 999px;
    }
    .qr-frame {
      padding: 10px;
      border-radius: 18px;
      border: 2px solid #E5ECE9;
      background: #FAFBFB;
    }
    .qr-frame img {
      display: block;
      width: 175px;
      height: 175px;
    }
    .cta-title {
      font-size: 14px;
      font-weight: 900;
      color: #101816;
    }
    .cta-sub {
      font-size: 11px;
      color: #66736F;
      margin-top: -6px;
    }
    .payments {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 5px;
      margin-top: 2px;
    }
    .payments span {
      font-size: 10px;
      font-weight: 700;
      background: #F3F5F4;
      color: #34403D;
      padding: 3px 8px;
      border-radius: 999px;
    }
    .stand-foot {
      text-align: center;
      font-size: 10px;
      color: #66736F;
      padding: 9px;
      background: #FAFBFB;
      border-top: 1px solid #EEF1EF;
    }
    .stand-foot strong {
      color: #EA580C;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>${escapeHtml(params.restaurantName)}</strong> · ${params.stands.length} chevalet${params.stands.length > 1 ? "s" : ""} QR prêt${params.stands.length > 1 ? "s" : ""} à imprimer et plastifier
    </div>
    <button onclick="window.print()">Imprimer / Enregistrer en PDF</button>
  </div>
  <div class="grid">${cardsHtml}</div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`);
  win.document.close();
}
