"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChefHat, Flame, LogOut, Slash } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { SoundToggleButton } from "@/components/ui/SoundToggleButton";
import { cn } from "@/lib/utils/cn";

export default function KitchenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { db, dataSource, signOut } = useInovResto();

  const activeTickets = db.orders.filter(
    (o) => o.status === "validated" || o.status === "in_preparation"
  ).length;
  const outCount = db.menuItems.filter(
    (m) => !m.isArchived && !m.isAvailable
  ).length;

  return (
    <div className="min-h-screen bg-canvas pb-20">
      <header className="sticky top-0 z-30 bg-white/[0.98] md:backdrop-blur border-b border-[#ECEEED]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-ink-500 font-medium">
                Écran Cuisine (KDS)
              </p>
              <h1 className="text-sm font-extrabold text-ink-900">
                {db.restaurant.name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="pill-nav p-1">
              <Link
                href="/cuisine"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-150 active:scale-95",
                  pathname === "/cuisine"
                    ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                    : "text-ink-600 hover:text-flame-700"
                )}
              >
                <Flame className="h-3.5 w-3.5" />
                Tickets ({activeTickets})
              </Link>
              <Link
                href="/cuisine/disponibilite"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-150 active:scale-95",
                  pathname?.startsWith("/cuisine/disponibilite")
                    ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                    : "text-ink-600 hover:text-flame-700"
                )}
              >
                <Slash className="h-3.5 w-3.5" />
                Épuisés ({outCount})
              </Link>
            </div>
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

      <main className="max-w-5xl mx-auto px-4 pt-4">{children}</main>
    </div>
  );
}
