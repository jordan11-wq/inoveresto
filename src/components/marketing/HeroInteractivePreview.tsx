"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  FileText,
  MessageCircle,
  QrCode,
  Sparkles,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

type PreviewTab = "client" | "cuisine" | "avis" | "whatsapp";

export function HeroInteractivePreview() {
  const [tab, setTab] = useState<PreviewTab>("client");

  return (
    <div className="space-y-3.5 animate-fade-up stagger-2">
      {/* Mini sélecteur interactif */}
      <div className="pill-nav p-1 grid grid-cols-4 gap-1 w-full">
        {[
          { id: "client" as const, label: "Client QR", icon: QrCode },
          { id: "cuisine" as const, label: "Cuisine", icon: ChefHat },
          { id: "avis" as const, label: "Avis ★", icon: Star },
          {
            id: "whatsapp" as const,
            label: "PDF 23h",
            icon: MessageCircle,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "inline-flex items-center justify-center gap-1 rounded-full py-2 px-2 text-[11px] sm:text-xs font-bold transition-all duration-150 whitespace-nowrap",
                active
                  ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                  : "text-ink-500 hover:text-ink-900"
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Vue interactive */}
      {tab === "client" && (
        <div className="card-surface p-5 space-y-4 animate-scale-in">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink-500">
              Maquis Le Baobab · Table 7
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F6EC] text-[#15803D] px-3 py-1 text-xs font-bold">
              <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A] animate-ping" />
              Temps réel
            </span>
          </div>

          <div className="rounded-2xl bg-[#FAFBFB] border border-[#ECEEED] p-4 space-y-2.5">
            <div className="flex items-center gap-3">
              <img
                src="/images/menu/poulet-braise.jpg"
                alt="Poulet Braisé Entier"
                className="h-14 w-14 rounded-2xl object-cover shrink-0 shadow-sm"
              />
              <div className="flex-1 min-w-0 flex justify-between items-center gap-2">
                <p className="font-extrabold text-ink-900">
                  1× Poulet Braisé Entier
                </p>
                <span className="data-num font-extrabold text-flame-600 shrink-0">
                  7 500 F
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-[#E6F6EC] text-[#15803D] px-2.5 py-0.5 text-[11px] font-bold">
                + Alloco extra (+1 000 F)
              </span>
              <span className="rounded-full bg-[#FEECEB] text-[#DC2626] px-2.5 py-0.5 text-[11px] font-bold">
                ✕ Sans oignon
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1 pt-2">
              {["Validée", "Cuisine", "Prête", "En route", "Servie"].map(
                (step, i) => (
                  <div key={step} className="space-y-1">
                    <div
                      className={cn(
                        "h-1.5 rounded-full",
                        i <= 4 ? "bg-brand-700" : "bg-[#E5E7E6]"
                      )}
                    />
                    <p className="text-[9px] text-center font-bold text-brand-800">
                      {step}
                    </p>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-brand-50 border border-brand-200 p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-brand-900 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                Validée & servie par Kouassi
              </p>
              <p className="text-[11px] text-ink-500 mt-0.5">
                Wave · Orange Money · MTN MoMo · Moov · Espèces
              </p>
            </div>
            <span className="rounded-full bg-gradient-to-r from-flame-600 to-flame-500 text-white px-4 py-1.5 text-xs font-extrabold shrink-0 shadow-sm">
              Payer
            </span>
          </div>
        </div>
      )}

      {tab === "cuisine" && (
        <div className="card-surface p-5 space-y-4 border-2 border-[#3B82F6]/30 animate-scale-in">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg font-black text-ink-900">
                Table 3 <span className="data-num text-brand-700">#005</span>
              </p>
              <p className="text-xs text-ink-500">
                Validée par <strong className="text-ink-900">Kouassi</strong>
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF6E6] text-[#B45309] border border-[#FCD34D] px-3 py-1 text-xs font-bold data-num">
              <Clock className="h-3.5 w-3.5" />
              08:42
            </span>
          </div>

          <div className="rounded-2xl bg-[#FAFBFB] border border-[#ECEEED] p-3.5 space-y-2">
            <p className="font-extrabold text-sm text-ink-900">
              1× Carpe Braisée Spéciale
            </p>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-lg bg-[#E6F6EC] text-[#15803D] border border-[#86EFAC] px-2.5 py-1 text-[11px] font-extrabold uppercase">
                + Plus de piment
              </span>
              <span className="rounded-lg bg-[#FEECEB] text-[#B91C1C] border border-[#FCA5A5] px-2.5 py-1 text-[11px] font-extrabold uppercase">
                ✕ Sans cube Maggi
              </span>
            </div>
            <p className="rounded-xl bg-[#FEF9C3] border border-[#FDE047] px-2.5 py-1.5 text-xs font-bold text-[#854D0E]">
              Note : Bien grillée, sauce à part
            </p>
          </div>

          <div className="rounded-2xl bg-[#15803D] text-white py-3 text-center text-sm font-extrabold shadow-sm">
            PRÊT ! (Alerter Kouassi)
          </div>
        </div>
      )}

      {tab === "avis" && (
        <div className="card-surface p-5 space-y-4 animate-scale-in">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-flame-600 uppercase tracking-wider">
                Notation après paiement
              </p>
              <p className="text-base font-extrabold text-ink-900">
                Table 7 · Servi par Kouassi
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-extrabold text-amber-800 data-num">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              5.0 / 5
            </span>
          </div>

          <div className="rounded-2xl bg-[#FAFBFB] border border-[#ECEEED] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-ink-700">
              <span>Serveur (Kouassi)</span>
              <span className="flex items-center gap-0.5 text-amber-500">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className="h-3.5 w-3.5 fill-amber-400" />
                ))}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["Poli & courtois", "Souriant", "Service rapide"].map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-flame-50 border border-flame-200 text-flame-700 px-2.5 py-0.5 text-[11px] font-bold"
                >
                  ✓ {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-brand-50 border border-brand-200 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-brand-900">
              <span>Maquis Le Baobab · Rapidité & Cadre</span>
              <span className="data-num font-extrabold text-brand-800">5/5 ★</span>
            </div>
            <p className="text-xs italic text-ink-700">
              « Poulet braisé chaud, cadre agréable et paiement Wave en 5 secondes ! »
            </p>
          </div>
        </div>
      )}

      {tab === "whatsapp" && (
        <div className="card-insight p-5 space-y-3.5 animate-scale-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-8 w-8 rounded-full bg-[#25D366] text-white flex items-center justify-center">
                <MessageCircle className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold">
                  Rapport auto WhatsApp · 23h00
                </p>
                <p className="text-[11px] text-emerald-200">
                  Envoyé automatiquement au propriétaire
                </p>
              </div>
            </div>
            <Sparkles className="h-4 w-4 text-emerald-300" />
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate">
                Rapport-Soir-Maquis-Le-Baobab.pdf
              </p>
              <p className="text-[11px] text-white/75">
                Ventes · Wave/OM/Espèces · Serveurs · Stock
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-white/10 p-2.5">
              <p className="text-emerald-200 text-[10px] uppercase font-bold">
                Encaissé jour
              </p>
              <p className="data-num font-black text-base mt-0.5">245 000 F</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2.5">
              <p className="text-emerald-200 text-[10px] uppercase font-bold">
                Écarts & Impayés
              </p>
              <p className="data-num font-black text-base text-emerald-300 mt-0.5">
                0 F ✓
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
