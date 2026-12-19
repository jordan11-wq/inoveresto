"use client";

import Link from "next/link";
import {
  ArrowRight,
  ChefHat,
  CreditCard,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { computeTableStatus } from "@/lib/domain/state-machine";
import { TABLE_STATUS_META } from "@/lib/domain/constants";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatFCFA } from "@/lib/utils/format";

export default function InteractiveDemoHubPage() {
  const { db } = useInovResto();

  const roles = [
    {
      title: "Espace Consommateur (QR)",
      desc: "Menu mobile sans compte, personnalisation ajouts/retraits, suivi temps réel, Wave/OM/MoMo/Espèces.",
      href: `/r/${db.restaurant.slug}/t/${db.tables[0]?.qrToken}`,
      badge: "Table 1 (Libre)",
      icon: QrCode,
      accent: "bg-flame-50 text-flame-600",
    },
    {
      title: "Interface Serveur",
      desc: "Plan des tables, validation anti-faux QR, alertes plats prêts, commande sans smartphone.",
      href: "/serveur",
      badge: `${db.orders.filter((o) => o.status === "pending_validation").length} à valider`,
      icon: UtensilsCrossed,
      accent: "bg-[#EBF3FE] text-[#1D4ED8]",
    },
    {
      title: "Écran Cuisine (KDS)",
      desc: "Tickets par ordre d'arrivée, chronos live, ajouts/retraits surlignés, rupture de plat en 1 tap.",
      href: "/cuisine",
      badge: `${db.orders.filter((o) => o.status === "validated" || o.status === "in_preparation").length} en cours`,
      icon: ChefHat,
      accent: "bg-[#FEF6E6] text-[#B45309]",
    },
    {
      title: "Poste Caisse",
      desc: "Alertes Wave/OM/MoMo/Moov, calcul automatique de la monnaie en espèces, total du jour.",
      href: "/caisse",
      badge: `${db.payments.filter((p) => p.status === "declared").length} à encaisser`,
      icon: CreditCard,
      accent: "bg-[#F3EEFE] text-[#6D28D9]",
    },
    {
      title: "Dashboard Gérant / Propriétaire",
      desc: "Ventes live à distance, traçabilité, menu, QR codes, stock, recettes, stats et rapport anti-fraude.",
      href: "/gerant",
      badge: "Back-office complet",
      icon: LayoutDashboard,
      accent: "bg-brand-700 text-white",
    },
  ];

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 sm:py-12 space-y-8">
      <div className="card-surface p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-flame-50 border border-flame-200 px-3.5 py-1.5 text-xs font-bold text-flame-700">
            <Sparkles className="h-3.5 w-3.5" />
            Bac à sable temps réel · Synchronisation multi-onglets active
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-ink-900">
            Démo Live : {db.restaurant.name}
          </h1>
          <p className="text-ink-500 text-sm sm:text-base">
            Ouvrez plusieurs rôles dans des onglets séparés (Consommateur, Serveur, Cuisine, Caisse, Gérant) pour tester en direct le circuit complet d&apos;une commande, les alertes sonores et le stock automatique.
          </p>
        </div>

        <div className="card-insight p-5 sm:p-6 min-w-[260px] space-y-3">
          <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="h-4 w-4" />
            Mode de paiement actif
          </div>
          <p className="text-lg font-bold">
            {db.restaurant.paymentMode === "postpaid"
              ? "Après le repas (Maquis / Resto)"
              : "Avant le repas (Fast-food)"}
          </p>
          <Link
            href="/gerant/parametres"
            className="inline-flex items-center gap-1.5 rounded-full bg-white text-brand-900 px-4 py-2 text-xs font-bold hover:bg-brand-50 transition"
          >
            Changer dans Paramètres
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {roles.map((r) => {
          const Icon = r.icon;
          return (
            <Link
              key={r.href}
              href={r.href}
              className="card-interactive p-6 flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div
                    className={`h-12 w-12 rounded-2xl flex items-center justify-center ${r.accent}`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-[#F3F5F4] px-3 py-1 text-xs font-semibold text-ink-700">
                    {r.badge}
                  </span>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-ink-900 group-hover:text-brand-700 transition">
                    {r.title}
                  </h2>
                  <p className="text-sm text-ink-500 mt-1">{r.desc}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-flame-600">
                Ouvrir l&apos;écran
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          );
        })}
      </section>

      <section className="card-surface p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink-900">
              Simuler un scan QR Code par table
            </h2>
            <p className="text-sm text-ink-500">
              Cliquez sur une table pour ouvrir directement son menu consommateur dédié.
            </p>
          </div>
          <Link href="/gerant/tables" className="btn-secondary text-xs">
            Gérer les QR Codes
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {db.tables.map((t) => {
            const info = computeTableStatus(
              t.id,
              db.bills,
              db.orders,
              db.payments
            );
            const meta = TABLE_STATUS_META[info.status];
            return (
              <Link
                key={t.id}
                href={`/r/${db.restaurant.slug}/t/${t.qrToken}`}
                className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-brand-200 p-4 transition flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink-900">{t.label}</span>
                  <span className="text-[11px] text-ink-400">{t.zone}</span>
                </div>
                <StatusBadge
                  label={meta.label}
                  bg={meta.bg}
                  text={meta.text}
                  dot={meta.dot}
                  className="self-start"
                />
                {info.remainingFcfa > 0 && (
                  <span className="text-xs font-bold text-brand-800">
                    Addition : {formatFCFA(info.remainingFcfa)}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
