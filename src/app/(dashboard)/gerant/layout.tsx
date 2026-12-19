"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  QrCode,
  Settings,
  ShieldCheck,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { cn } from "@/lib/utils/cn";

const NAV_ITEMS = [
  { href: "/gerant", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/gerant/commandes", label: "Commandes", icon: ClipboardList },
  { href: "/gerant/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/gerant/tables", label: "Tables & QR", icon: QrCode },
  { href: "/gerant/stock", label: "Stock", icon: Boxes },
  { href: "/gerant/statistiques", label: "Stats", icon: BarChart3 },
  { href: "/gerant/equipe", label: "Équipe", icon: Users },
  { href: "/gerant/rapport-soir", label: "Rapport soir", icon: ShieldCheck },
];

export default function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { db, dataSource, signOut } = useInovResto();

  const lowStockCount = db.stockItems.filter(
    (s) => s.currentQty <= s.alertThreshold
  ).length;
  const owner =
    db.staff.find((s) => s.role === "owner") || db.staff[0];

  return (
    <div className="min-h-screen bg-canvas pb-16">
      {/* Top Floating Pill Header inspired by screenshot */}
      <header className="sticky top-0 z-30 bg-canvas/[0.98] md:backdrop-blur pt-3 pb-2 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="bg-surface rounded-full border border-[#ECEEED] shadow-pill px-3 sm:px-5 py-2 flex items-center justify-between gap-3">
            {/* Brand */}
            <Link
              href="/gerant"
              className="flex items-center gap-2.5 shrink-0 pl-1 group"
            >
              <span className="h-9 w-9 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white font-black text-sm flex items-center justify-center shadow-sm transition-transform duration-150 group-hover:scale-105 group-hover:-rotate-3">
                IR
              </span>
              <span className="font-extrabold text-ink-900 tracking-tight hidden sm:inline">
                Inov <span className="text-flame-600">Resto</span>
              </span>
            </Link>

            {/* Desktop Pill Navigation */}
            <nav className="hidden lg:flex items-center gap-1 overflow-x-auto no-scrollbar">
              {NAV_ITEMS.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "rounded-full px-4 py-2 text-xs font-bold transition-all duration-150 whitespace-nowrap active:scale-95",
                      active
                        ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                        : "text-ink-600 hover:bg-flame-50/70 hover:text-flame-700"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/gerant/parametres"
                className={cn(
                  "h-9 w-9 rounded-full flex items-center justify-center border transition",
                  pathname?.startsWith("/gerant/parametres")
                    ? "bg-brand-700 text-white border-brand-700"
                    : "bg-[#FAFBFB] text-ink-700 border-[#ECEEED] hover:bg-white"
                )}
                title="Paramètres & Abonnement"
              >
                <Settings className="h-4 w-4" />
              </Link>

              <Link
                href="/gerant/stock"
                className="relative h-9 w-9 rounded-full bg-[#FAFBFB] border border-[#ECEEED] flex items-center justify-center text-ink-700 hover:bg-white"
                title="Alertes stock"
              >
                <Bell className="h-4 w-4" />
                {lowStockCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center">
                    {lowStockCount}
                  </span>
                )}
              </Link>

              <div className="h-9 w-9 rounded-full bg-brand-800 text-white text-xs font-extrabold flex items-center justify-center">
                {owner?.firstName?.[0] || "G"}
                {owner?.lastName?.[0] || ""}
              </div>

              {dataSource === "supabase" && (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="h-9 w-9 rounded-full bg-[#FAFBFB] border border-[#ECEEED] flex items-center justify-center text-ink-600 hover:bg-[#FEECEB] hover:text-[#DC2626] hover:border-[#FCA5A5] transition"
                  title="Se déconnecter"
                  aria-label="Se déconnecter"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile / Tablet horizontal scrollable pills */}
          <nav className="flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pt-2.5 pb-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold border transition-all duration-150 active:scale-95",
                    active
                      ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white border-flame-600 shadow-sm"
                      : "bg-white text-ink-600 border-[#ECEEED] hover:border-flame-200"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-4">{children}</main>
    </div>
  );
}
