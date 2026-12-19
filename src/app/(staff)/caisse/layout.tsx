"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Banknote, BarChart3, CreditCard, LogOut, Receipt } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { SoundToggleButton } from "@/components/ui/SoundToggleButton";
import { cn } from "@/lib/utils/cn";

export default function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { db, dataSource, signOut } = useInovResto();

  const pendingPayments = db.payments.filter(
    (p) => p.changePending || p.status === "declared"
  ).length;
  const openBills = db.bills.filter(
    (b) => b.status === "open" || b.status === "payment_pending"
  ).length;

  const tabs = [
    {
      href: "/caisse",
      label: "Encaissements",
      icon: Banknote,
      exact: true,
      badge: pendingPayments,
    },
    {
      href: "/caisse/additions",
      label: "Additions",
      icon: Receipt,
      badge: openBills,
    },
    {
      href: "/caisse/resume",
      label: "Total du jour",
      icon: BarChart3,
    },
  ];

  return (
    <div className="min-h-screen bg-canvas pb-24">
      <header className="sticky top-0 z-30 bg-white/[0.98] md:backdrop-blur border-b border-[#ECEEED]">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-ink-500 font-medium">Poste Caisse</p>
              <h1 className="text-sm font-extrabold text-ink-900">
                {db.restaurant.name}
              </h1>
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

      <main className="max-w-4xl mx-auto px-4 pt-4">{children}</main>

      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/[0.98] md:backdrop-blur border-t border-[#ECEEED] px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-4xl mx-auto grid grid-cols-3 gap-2">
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
                  "relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 text-xs font-bold transition-all duration-150 active:scale-95",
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
                      "absolute top-1.5 right-6 h-5 min-w-[20px] px-1 rounded-full text-[11px] font-extrabold flex items-center justify-center",
                      active
                        ? "bg-white text-brand-900"
                        : "bg-[#6D28D9] text-white"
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
