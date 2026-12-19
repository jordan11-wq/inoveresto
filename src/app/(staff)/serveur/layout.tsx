"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BellRing,
  CheckSquare,
  LayoutGrid,
  LogOut,
  PlusCircle,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { SoundToggleButton } from "@/components/ui/SoundToggleButton";
import { cn } from "@/lib/utils/cn";

export default function WaiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { db, dataSource, activeStaff, setActiveStaffId, signOut } = useInovResto();

  const waiters = db.staff.filter(
    (s) => s.isActive && (s.role === "waiter" || s.role === "manager" || s.role === "owner")
  );
  const currentWaiter =
    waiters.find((w) => w.id === activeStaff.id) ||
    db.staff.find((s) => s.role === "waiter") ||
    db.staff[0];

  const pendingCount = db.orders.filter(
    (o) => o.status === "pending_validation"
  ).length;
  const readyCount = db.orders.filter(
    (o) => o.status === "ready" || o.status === "on_the_way"
  ).length;

  const tabs = [
    { href: "/serveur", label: "Tables", icon: LayoutGrid, exact: true },
    {
      href: "/serveur/commandes",
      label: "À valider",
      icon: CheckSquare,
      badge: pendingCount,
      alertColor: "bg-[#D97706] text-white",
    },
    {
      href: "/serveur/prets",
      label: "À servir",
      icon: BellRing,
      badge: readyCount,
      alertColor: "bg-[#16A34A] text-white",
    },
    {
      href: "/serveur/nouvelle",
      label: "+ Commande",
      icon: PlusCircle,
    },
  ];

  return (
    <div className="min-h-screen bg-canvas pb-24">
      <header className="sticky top-0 z-30 bg-white/[0.98] md:backdrop-blur border-b border-[#ECEEED]">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm">
              S
            </div>
            <div className="min-w-0">
              <p className="text-xs text-ink-500 font-medium truncate">
                Espace Serveur · {db.restaurant.name}
              </p>
              <select
                value={currentWaiter.id}
                onChange={(e) => setActiveStaffId(e.target.value)}
                className="text-sm font-bold text-ink-900 bg-transparent focus:outline-none cursor-pointer"
                aria-label="Serveur actif"
              >
                {waiters.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.firstName} {w.lastName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <SoundToggleButton />
            {dataSource === "supabase" && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="h-9 w-9 rounded-full bg-[#FAFBFB] border border-[#ECEEED] flex items-center justify-center text-ink-600 hover:bg-[#FEECEB] hover:text-[#DC2626] transition"
                title="Se déconnecter"
                aria-label="Se déconnecter"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4">{children}</main>

      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/[0.98] md:backdrop-blur border-t border-[#ECEEED] px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-3xl mx-auto grid grid-cols-4 gap-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.exact
              ? pathname === tab.href
              : pathname?.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold transition-all duration-150 active:scale-95",
                  active
                    ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                    : "text-ink-500 hover:bg-flame-50/60 hover:text-flame-700"
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.label}</span>
                {tab.badge ? (
                  <span
                    className={cn(
                      "absolute top-1.5 right-3 h-5 min-w-[20px] px-1 rounded-full text-[11px] font-extrabold flex items-center justify-center",
                      active ? "bg-white text-brand-900" : tab.alertColor
                    )}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
