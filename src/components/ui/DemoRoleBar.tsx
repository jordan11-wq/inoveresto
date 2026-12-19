"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check,
  ChefHat,
  ChevronDown,
  Compass,
  CreditCard,
  LayoutDashboard,
  LogOut,
  QrCode,
  RotateCcw,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { cn } from "@/lib/utils/cn";

export function DemoRoleBar() {
  const pathname = usePathname();
  const { db, dataSource, activeStaff, signOut, resetDemoData } = useInovResto();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Sur un vrai QR code client connecté à Supabase, ne jamais afficher la barre interne
  const isLiveSupabase = dataSource === "supabase";
  if (isLiveSupabase && pathname?.startsWith("/r/")) {
    return null;
  }
  // Pour un serveur/cuisinier/caissière connecté en prod, pas besoin de barre de switch multi-rôles
  if (
    isLiveSupabase &&
    activeStaff.role !== "owner" &&
    activeStaff.role !== "manager"
  ) {
    return null;
  }

  const waiterBadge = db.orders.filter(
    (o) => o.status === "pending_validation" || o.status === "ready"
  ).length;
  const kitchenBadge = db.orders.filter(
    (o) => o.status === "validated" || o.status === "in_preparation"
  ).length;
  const cashierBadge = db.payments.filter(
    (p) => p.changePending || p.status === "declared"
  ).length;

  const links = [
    {
      href: "/demo",
      label: "Hub Démo",
      subtitle: "Vue globale",
      match: "/demo",
      icon: Compass,
      tint: "bg-[#F3F5F4] text-ink-800",
      badge: 0,
    },
    {
      href: `/r/${db.restaurant.slug}/t/${db.tables[0]?.qrToken || "table-1-baobab"}`,
      label: "Client QR",
      subtitle: "Menu & Paiement",
      match: "/r/",
      icon: QrCode,
      tint: "bg-flame-50 text-flame-600",
      badge: 0,
    },
    {
      href: "/serveur",
      label: "Serveur",
      subtitle: "Tables & Service",
      match: "/serveur",
      icon: UtensilsCrossed,
      tint: "bg-[#EBF3FE] text-[#1D4ED8]",
      badge: waiterBadge,
    },
    {
      href: "/cuisine",
      label: "Cuisine",
      subtitle: "Tickets KDS",
      match: "/cuisine",
      icon: ChefHat,
      tint: "bg-[#FEF6E6] text-[#B45309]",
      badge: kitchenBadge,
    },
    {
      href: "/caisse",
      label: "Caisse",
      subtitle: "Encaissements",
      match: "/caisse",
      icon: CreditCard,
      tint: "bg-[#F3EEFE] text-[#6D28D9]",
      badge: cashierBadge,
    },
    {
      href: "/gerant",
      label: "Gérant",
      subtitle: "Pilotage & Stats",
      match: "/gerant",
      icon: LayoutDashboard,
      tint: "bg-brand-50 text-brand-700",
      badge: 0,
    },
  ];

  const activeLink =
    links.find((item) => pathname?.startsWith(item.match)) || links[0];
  const ActiveIcon = activeLink.icon;

  return (
    <>
      {/* Version Desktop — Barre d'espaces SaaS professionnelle et lisible */}
      <div className="hidden md:block bg-gradient-to-r from-[#071F18] via-[#0B2E24] to-[#071F18] text-white border-b border-white/10 shadow-md">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-2.5 flex items-center justify-between gap-4">
          {/* Identité Démo Live */}
          <div className="flex items-center gap-3 shrink-0 rounded-2xl bg-white/[0.06] border border-white/10 px-3.5 py-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-flame-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-flame-500" />
            </span>
            <div className="leading-tight">
              <p className="text-xs font-extrabold tracking-tight text-white">
                {isLiveSupabase ? "Supabase Live" : "Espaces Démo Live"}
              </p>
              <p className="hidden xl:block text-[11px] text-white/55 font-medium">
                {db.restaurant.name} ·{" "}
                {db.restaurant.paymentMode === "postpaid"
                  ? "Paiement après repas"
                  : "Paiement avant repas"}
              </p>
            </div>
          </div>

          {/* Rail segmenté des 6 espaces */}
          <nav
            aria-label="Navigation des espaces démo"
            className="flex items-center gap-1 rounded-2xl bg-black/25 border border-white/10 p-1.5"
          >
            {links.map((item) => {
              const Icon = item.icon;
              const active = pathname?.startsWith(item.match);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-bold transition-all duration-150 active:scale-[0.97] whitespace-nowrap",
                    active
                      ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-flame-glow"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className={cn(
                        "inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-extrabold data-num",
                        active
                          ? "bg-white text-flame-700"
                          : "bg-flame-500/90 text-white"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Action Reset (démo) ou Déconnexion (Supabase live) */}
          {isLiveSupabase ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2 rounded-xl bg-white/[0.07] hover:bg-[#DC2626]/80 border border-white/15 px-3.5 py-2 text-xs font-bold text-white/90 hover:text-white transition-all active:scale-95 shrink-0"
              title="Se déconnecter de votre compte"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Déconnexion</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-2 rounded-xl bg-white/[0.07] hover:bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-bold text-white/90 hover:text-white transition-all active:scale-95 shrink-0"
              title="Réinitialiser les données de démonstration"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Réinitialiser</span>
            </button>
          )}
        </div>
      </div>

      {/* Version Mobile — En-tête confortable et net + tiroir d'espaces */}
      <div className="md:hidden bg-gradient-to-r from-[#071F18] via-[#0B2E24] to-[#071F18] text-white border-b border-white/10 shadow-sm">
        <div className="px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-flame-600 to-flame-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <ActiveIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="text-[10px] font-bold uppercase tracking-wider text-flame-300 flex items-center gap-1.5">
                <span className="inline-flex h-1.5 w-1.5 rounded-full bg-flame-400 animate-pulse" />
                Espace actif
              </p>
              <p className="text-sm font-extrabold text-white truncate">
                {activeLink.label}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 border border-white/20 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-white/20 active:scale-95 transition shrink-0 shadow-sm"
            aria-expanded={mobileOpen}
            aria-label="Changer d'espace démo"
          >
            <span>Espaces</span>
            <ChevronDown className="h-4 w-4 text-flame-300" />
          </button>
        </div>
      </div>

      {/* Tiroir mobile 2×3 agréable à l'œil pour basculer entre les rôles */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 shadow-float animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Barre de poignée */}
            <div className="w-10 h-1 rounded-full bg-[#DCE2DF] mx-auto -mt-1" />

            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-flame-600">
                  Mode Démo Live · Sync temps réel
                </p>
                <h2 className="text-base font-extrabold text-ink-900">
                  Choisir un espace
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="h-9 w-9 rounded-full bg-[#F3F5F4] text-ink-700 flex items-center justify-center active:scale-95 transition"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {links.map((item) => {
                const Icon = item.icon;
                const active = pathname?.startsWith(item.match);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "relative rounded-2xl border p-3.5 flex items-center gap-3 transition-all duration-150 active:scale-[0.98]",
                      active
                        ? "border-flame-500 bg-flame-50/75 ring-2 ring-flame-200 shadow-sm"
                        : "border-[#ECEEED] bg-[#FAFBFB] hover:bg-white"
                    )}
                  >
                    <span
                      className={cn(
                        "h-10 w-10 rounded-xl flex items-center justify-center shrink-0",
                        active
                          ? "bg-gradient-to-br from-flame-600 to-flame-500 text-white shadow-sm"
                          : item.tint
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-ink-900 truncate">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-ink-500 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                    {active ? (
                      <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-flame-600 text-white flex items-center justify-center">
                        <Check className="h-3 w-3" />
                      </span>
                    ) : item.badge > 0 ? (
                      <span className="absolute top-2 right-2 min-w-[20px] h-5 px-1.5 rounded-full bg-flame-600 text-white text-[10px] font-extrabold data-num flex items-center justify-center">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#F0F2F1] flex items-center justify-between gap-2">
              <span className="text-[11px] text-ink-500 font-medium">
                Mode :{" "}
                <strong className="text-ink-900">
                  {db.restaurant.paymentMode === "postpaid"
                    ? "Après le repas"
                    : "Avant le repas"}
                </strong>
              </span>
              {isLiveSupabase ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FCA5A5] bg-[#FEECEB] px-3.5 py-2 text-xs font-bold text-[#DC2626] active:scale-95 transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Déconnexion
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    setMobileOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E7E5] bg-[#FAFBFB] px-3.5 py-2 text-xs font-bold text-ink-700 hover:border-flame-200 hover:text-flame-700 active:scale-95 transition"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Réinitialiser la démo
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
