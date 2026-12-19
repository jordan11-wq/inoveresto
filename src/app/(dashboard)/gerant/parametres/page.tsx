"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Settings,
  Store,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import type { PaymentMode } from "@/lib/domain/types";
import { formatFCFA } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const WINDOW_PRESETS = [
  { label: "06h00 → 23h00 (Journée resto)", start: "06:00", end: "23:00", hour: 23 },
  { label: "06h00 → 00h00 (Soirée)", start: "06:00", end: "00:00", hour: 0 },
  { label: "00h00 → 00h00 (24h complet)", start: "00:00", end: "00:00", hour: 0 },
  { label: "11h00 → 02h00 (Maquis tardif)", start: "11:00", end: "02:00", hour: 2 },
];

export default function ManagerSettingsPage() {
  const { db, updateRestaurantSettings } = useInovResto();

  const [name, setName] = useState(db.restaurant.name);
  const [tagline, setTagline] = useState(db.restaurant.tagline);
  const [address, setAddress] = useState(db.restaurant.address);
  const [phone, setPhone] = useState(db.restaurant.phone);
  const [whatsappPhone, setWhatsappPhone] = useState(
    db.restaurant.autoReportWhatsappPhone || db.restaurant.phone
  );
  const [saved, setSaved] = useState(false);
  const [savedReport, setSavedReport] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateRestaurantSettings({ name, tagline, address, phone });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleSaveAutoReport = (e: React.FormEvent) => {
    e.preventDefault();
    updateRestaurantSettings({
      autoReportWhatsappPhone: whatsappPhone.trim(),
    });
    setSavedReport(true);
    setTimeout(() => setSavedReport(false), 2000);
  };

  const setMode = (paymentMode: PaymentMode) => {
    updateRestaurantSettings({ paymentMode });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900">
          Paramètres du restaurant & Abonnement
        </h1>
        <p className="text-xs text-ink-500">
          Configurez votre établissement, le moment du paiement et votre offre mensuelle Inov Resto.
        </p>
      </div>

      {/* Moment du paiement */}
      <div className="card-surface p-6 space-y-4 animate-fade-up">
        <div className="flex items-center gap-2">
          <span className="h-8 w-8 rounded-xl bg-flame-50 text-flame-600 flex items-center justify-center">
            <Settings className="h-4 w-4" />
          </span>
          <h2 className="text-lg font-extrabold text-ink-900">
            Moment du paiement
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setMode("postpaid")}
            className={cn(
              "rounded-2xl border-2 p-4 text-left space-y-1.5 transition-all duration-150 active:scale-[0.99]",
              db.restaurant.paymentMode === "postpaid"
                ? "border-flame-500 bg-flame-50/70 shadow-sm"
                : "border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-flame-200"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-ink-900">
                Après le repas
              </span>
              {db.restaurant.paymentMode === "postpaid" && (
                <CheckCircle2 className="h-5 w-5 text-flame-600" />
              )}
            </div>
            <p className="text-xs text-ink-500">
              Idéal pour maquis, restaurants, terrasses et hôtels. Le client peut ajouter plusieurs commandes sur la même addition et reçoit le lien Payer dès qu&apos;il est servi.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode("prepaid")}
            className={cn(
              "rounded-2xl border-2 p-4 text-left space-y-1.5 transition-all duration-150 active:scale-[0.99]",
              db.restaurant.paymentMode === "prepaid"
                ? "border-flame-500 bg-flame-50/70 shadow-sm"
                : "border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-flame-200"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-ink-900">
                Avant le repas (Fast-Food)
              </span>
              {db.restaurant.paymentMode === "prepaid" && (
                <CheckCircle2 className="h-5 w-5 text-flame-600" />
              )}
            </div>
            <p className="text-xs text-ink-500">
              Idéal pour fast-foods et comptoirs. Le client choisit Wave, Orange Money, MoMo, Moov ou Espèces à la commande ; la confirmation caisse envoie directement en cuisine.
            </p>
          </button>
        </div>
      </div>

      {/* Rapport automatique du soir via WhatsApp (Document PDF + Lien) */}
      <form
        onSubmit={handleSaveAutoReport}
        className="card-surface p-6 space-y-4 border-2 border-brand-100"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-10 w-10 rounded-2xl bg-[#E6F6EC] text-[#15803D] flex items-center justify-center shrink-0">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-ink-900">
                Rapport automatique du soir (WhatsApp + PDF)
              </h2>
              <p className="text-xs text-ink-500">
                Notifie automatiquement le propriétaire sur WhatsApp avec le document PDF + lien direct de vérification.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              updateRestaurantSettings({
                autoReportEnabled: !db.restaurant.autoReportEnabled,
              })
            }
            className={cn(
              "rounded-full px-4 py-2 text-xs font-extrabold transition",
              db.restaurant.autoReportEnabled
                ? "bg-[#15803D] text-white"
                : "bg-[#F3F5F4] text-ink-600"
            )}
          >
            {db.restaurant.autoReportEnabled ? "Activé ✓" : "Désactivé"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-ink-600 block mb-1">
              Numéro WhatsApp du propriétaire
            </label>
            <input
              type="tel"
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
              placeholder="+225 07 08 42 19 30"
              className="input-field"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-ink-600 block mb-1">
              Heure d&apos;envoi automatique (Abidjan GMT+0)
            </label>
            <select
              value={db.restaurant.autoReportSendHour}
              onChange={(e) =>
                updateRestaurantSettings({
                  autoReportSendHour: Number(e.target.value),
                })
              }
              className="input-field"
            >
              <option value={22}>22h00</option>
              <option value={23}>23h00 (Recommandé resto)</option>
              <option value={0}>00h00 (Minuit)</option>
              <option value={1}>01h00</option>
              <option value={2}>02h00 (Maquis tardif)</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-ink-600">
            Plage horaire couverte par le rapport journalier :
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {WINDOW_PRESETS.map((preset) => {
              const active =
                db.restaurant.autoReportWindowStart === preset.start &&
                db.restaurant.autoReportWindowEnd === preset.end;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    updateRestaurantSettings({
                      autoReportWindowStart: preset.start,
                      autoReportWindowEnd: preset.end,
                      autoReportSendHour: preset.hour,
                    })
                  }
                  className={cn(
                    "rounded-2xl border px-3.5 py-2.5 text-left text-xs font-bold transition-all duration-150",
                    active
                      ? "border-flame-500 bg-flame-50 text-flame-800 shadow-sm"
                      : "border-[#ECEEED] bg-[#FAFBFB] text-ink-700 hover:bg-white hover:border-flame-200"
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-3">
            <button type="submit" className="btn-flame text-xs shadow-flame-glow">
              Enregistrer la planification
            </button>
            {savedReport && (
              <span className="text-xs font-bold text-[#15803D]">
                Planification enregistrée ✓
              </span>
            )}
          </div>
          <Link
            href="/gerant/rapport-soir"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-flame-600 hover:underline"
          >
            <BellRing className="h-3.5 w-3.5" />
            Tester la notification WhatsApp & PDF →
          </Link>
        </div>
      </form>

      {/* Infos établissement */}
      <form onSubmit={handleSave} className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Store className="h-5 w-5 text-brand-700" />
          <h2 className="text-lg font-bold text-ink-900">
            Identité du restaurant
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-ink-600 block mb-1">
              Nom de l&apos;établissement
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-ink-600 block mb-1">
              Téléphone
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-ink-600 block mb-1">
            Slogan / Description courte
          </label>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="input-field"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-ink-600 block mb-1">
            Adresse complète
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="flex items-center gap-3">
          <button type="submit" className="btn-flame text-sm shadow-flame-glow">
            Enregistrer les modifications
          </button>
          {saved && (
            <span className="text-xs font-bold text-[#15803D]">
              Modifications enregistrées ✓
            </span>
          )}
        </div>
      </form>

      {/* Abonnement SaaS mensuel */}
      <div className="card-insight p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-flame-200 text-xs font-bold uppercase tracking-wider">
            <CreditCard className="h-4 w-4" />
            Abonnement Inov Resto · Plan PRO
          </div>
          <p className="text-2xl font-black data-num">
            {formatFCFA(db.restaurant.subscriptionPriceFcfa)} / mois
          </p>
          <p className="text-xs text-white/75">
            Statut : <strong>Actif</strong> · Tables illimitées · Multi-rôles · Stock & Anti-fraude inclus
          </p>
        </div>
        <span className="rounded-full bg-white text-brand-900 px-5 py-2.5 text-xs font-extrabold self-start sm:self-center">
          Abonnement actif ✓
        </span>
      </div>
    </div>
  );
}
