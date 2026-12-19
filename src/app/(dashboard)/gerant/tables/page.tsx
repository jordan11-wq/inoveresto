"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  ExternalLink,
  Plus,
  Printer,
  RefreshCw,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { printQrTableStands } from "@/lib/reports/qr-stand-printer";

export default function ManagerTablesQRPage() {
  const { db, addTable, updateTableWaiter, regenerateTableToken } =
    useInovResto();

  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [tableNumber, setTableNumber] = useState(
    String(db.tables.length + 1)
  );
  const [tableZone, setTableZone] = useState("Terrasse");
  const [tableCapacity, setTableCapacity] = useState("4");

  const waiters = db.staff.filter((s) => s.isActive && s.role === "waiter");

  useEffect(() => {
    let active = true;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://inov-resto.vercel.app";

    import("qrcode").then((mod) => {
      const QRCode = mod.default;
      return Promise.all(
        db.tables.map(async (t) => {
          const url = `${origin}/r/${db.restaurant.slug}/t/${t.qrToken}`;
          const dataUrl = await QRCode.toDataURL(url, {
            width: 320,
            margin: 2,
            color: { dark: "#0F372C", light: "#FFFFFF" },
          });
          return [t.id, dataUrl] as const;
        })
      );
    }).then((entries) => {
      if (!active) return;
      setQrMap(Object.fromEntries(entries));
    });

    return () => {
      active = false;
    };
  }, [db.tables, db.restaurant.slug]);

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(tableNumber) || db.tables.length + 1;
    addTable({
      number: num,
      label: `Table ${num}`,
      zone: tableZone,
      capacity: Number(tableCapacity) || 4,
      assignedWaiterId: waiters[0]?.id,
    });
    setTableNumber(String(num + 1));
  };

  const handlePrintAllStands = () => {
    const stands = db.tables
      .filter((t) => qrMap[t.id])
      .map((t) => ({
        label: t.label,
        zone: t.zone,
        qrDataUrl: qrMap[t.id],
      }));
    if (stands.length === 0) return;
    printQrTableStands({
      restaurantName: db.restaurant.name,
      restaurantTagline: db.restaurant.tagline,
      stands,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">
            Tables & Génération de QR Codes
          </h1>
          <p className="text-xs text-ink-500">
            Imprimez vos chevalets plastifiables A4, téléchargez les QR codes et affectez vos serveurs.
          </p>
        </div>

        <button
          type="button"
          disabled={Object.keys(qrMap).length === 0}
          onClick={handlePrintAllStands}
          className="btn-flame text-xs sm:text-sm shadow-flame-glow self-start sm:self-auto"
        >
          <Printer className="h-4 w-4" />
          Imprimer tous les chevalets (A4)
        </button>
      </div>

      {/* Formulaire nouvelle table */}
      <form
        onSubmit={handleAddTable}
        className="card-surface p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="text-xs font-bold text-ink-600 block mb-1">
            N° de table
          </label>
          <input
            type="number"
            min={1}
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-ink-600 block mb-1">
            Zone
          </label>
          <input
            type="text"
            value={tableZone}
            onChange={(e) => setTableZone(e.target.value)}
            placeholder="Salle, Terrasse, VIP..."
            className="input-field"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-ink-600 block mb-1">
            Places
          </label>
          <input
            type="number"
            min={1}
            value={tableCapacity}
            onChange={(e) => setTableCapacity(e.target.value)}
            className="input-field"
          />
        </div>
        <button type="submit" className="btn-flame text-sm shadow-flame-glow">
          <Plus className="h-4 w-4" />
          Créer la table
        </button>
      </form>

      {/* Grille des QR codes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {db.tables.map((t, idx) => {
          const qrDataUrl = qrMap[t.id];
          const tablePath = `/r/${db.restaurant.slug}/t/${t.qrToken}`;
          return (
            <div
              key={t.id}
              className={`card-interactive p-5 flex flex-col justify-between gap-4 animate-fade-up stagger-${Math.min((idx % 5) + 1, 5)}`}
            >
              <div className="text-center space-y-2">
                <div className="flex items-center justify-between text-left">
                  <div>
                    <h2 className="font-extrabold text-ink-900">{t.label}</h2>
                    <p className="text-xs text-ink-500">
                      {t.zone} · <span className="data-num">{t.capacity}</span>{" "}
                      places
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => regenerateTableToken(t.id)}
                    title="Régénérer le QR code (invalide l'ancien)"
                    className="h-8 w-8 rounded-full bg-[#F5F6F5] flex items-center justify-center text-ink-500 hover:bg-flame-50 hover:text-flame-600 transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="rounded-2xl bg-[#FAFBFB] border border-[#ECEEED] p-3 flex items-center justify-center">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR ${t.label}`}
                      className="h-40 w-40 rounded-xl"
                    />
                  ) : (
                    <div className="h-40 w-40 rounded-xl skeleton" />
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-ink-500 block mb-1">
                    Serveur assigné
                  </label>
                  <select
                    value={t.assignedWaiterId || ""}
                    onChange={(e) =>
                      updateTableWaiter(t.id, e.target.value || undefined)
                    }
                    className="input-field py-2 text-xs"
                  >
                    <option value="">Toute l&apos;équipe</option>
                    {waiters.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.firstName} {w.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {qrDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        printQrTableStands({
                          restaurantName: db.restaurant.name,
                          restaurantTagline: db.restaurant.tagline,
                          stands: [
                            {
                              label: t.label,
                              zone: t.zone,
                              qrDataUrl,
                            },
                          ],
                        })
                      }
                      className="btn-flame py-2 px-3 text-xs min-h-[40px]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Chevalet
                    </button>
                  )}
                  <Link
                    href={tablePath}
                    className="btn-secondary py-2 px-3 text-xs min-h-[40px]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Tester
                  </Link>
                </div>
                {qrDataUrl && (
                  <a
                    href={qrDataUrl}
                    download={`QR-${db.restaurant.slug}-${t.label.replace(/\s+/g, "-")}.png`}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F5F7F6] hover:bg-brand-50 text-ink-700 hover:text-brand-800 py-1.5 text-[11px] font-bold transition"
                  >
                    <Download className="h-3 w-3" />
                    Télécharger QR seul (.png)
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
