"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { BellRing, CreditCard, UtensilsCrossed } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { computeTableStatus } from "@/lib/domain/state-machine";
import { ORDER_STATUS_META } from "@/lib/domain/constants";
import { cn } from "@/lib/utils/cn";

export default function ConsumerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams<{ slug: string; qrToken: string }>();
  const pathname = usePathname();
  const { db } = useInovResto();

  const table = db.tables.find(
    (t) => t.qrToken === params.qrToken && t.isActive
  );

  if (!table) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
        <div className="card-surface max-w-md w-full p-8 text-center space-y-3">
          <div className="h-14 w-14 rounded-2xl bg-[#FEECEB] text-[#DC2626] mx-auto flex items-center justify-center font-black text-xl">
            !
          </div>
          <h1 className="text-xl font-extrabold text-ink-900">
            QR code invalide ou expiré
          </h1>
          <p className="text-sm text-ink-500">
            Ce QR code n&apos;est plus actif. Veuillez scanner le QR code posé sur votre table ou demander à un serveur.
          </p>
        </div>
      </div>
    );
  }

  const tableState = computeTableStatus(
    table.id,
    db.bills,
    db.orders,
    db.payments
  );

  const basePath = `/r/${params.slug}/t/${params.qrToken}`;
  const latestOrder = tableState.activeOrders[0];
  const canPay =
    tableState.remainingFcfa > 0 &&
    tableState.activeOrders.some(
      (o) => o.status === "served" && Boolean(o.consumerReceivedAt)
    );

  const navItems = [
    { href: basePath, label: "Menu", icon: UtensilsCrossed, exact: true },
    {
      href: `${basePath}/suivi`,
      label: "Suivi",
      icon: BellRing,
      badge: tableState.activeOrders.length || undefined,
    },
    {
      href: `${basePath}/payer`,
      label: "Payer",
      icon: CreditCard,
      highlight: canPay,
    },
  ];

  return (
    <div className="min-h-screen bg-canvas pb-32">
      {/* Compact Sticky Restaurant Header */}
      <header className="sticky top-0 z-30 bg-white/[0.98] md:backdrop-blur-md border-b border-[#ECEEED]">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-brand-700 to-brand-900 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm">
                IR
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-ink-900 truncate">
                  {db.restaurant.name}
                </h1>
                <p className="text-[11px] text-ink-500 truncate">
                  {db.restaurant.tagline}
                </p>
              </div>
            </div>
          </div>

          <span className="shrink-0 rounded-full bg-flame-50 border border-flame-200 px-3.5 py-1.5 text-xs font-extrabold text-flame-700">
            {table.label} · {table.zone}
          </span>
        </div>

        {/* Live notification ribbon when consumer has an active order */}
        {latestOrder && !pathname?.endsWith("/suivi") && (
          <Link
            href={`${basePath}/suivi`}
            className="block bg-gradient-to-r from-brand-800 via-brand-700 to-flame-700 text-white px-4 py-2 text-xs font-medium"
          >
            <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 truncate">
                <span className="h-2 w-2 rounded-full bg-flame-400 animate-pulse shrink-0" />
                <span className="truncate">
                  {latestOrder.status === "validated" &&
                  latestOrder.validatedByFirstName
                    ? `Reçue par ${latestOrder.validatedByFirstName} · Envoi en cuisine`
                    : ORDER_STATUS_META[latestOrder.status].consumerLabel}
                </span>
              </span>
              <span className="shrink-0 font-bold underline underline-offset-2">
                Suivre →
              </span>
            </div>
          </Link>
        )}
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-4">{children}</div>

      {/* Bottom Mobile Nav */}
      <nav
        className="fixed bottom-0 inset-x-0 z-30 bg-white/[0.98] md:backdrop-blur-md border-t border-[#ECEEED] px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-3 gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-xs font-bold transition-all duration-150 active:scale-95",
                  active
                    ? "bg-brand-700 text-white shadow-sm"
                    : item.highlight
                      ? "bg-flame-50 text-flame-700 border border-flame-200"
                      : "text-ink-500 hover:bg-[#F5F6F5]"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.badge ? (
                  <span
                    className={cn(
                      "absolute top-1.5 right-6 h-4 min-w-[16px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center",
                      active
                        ? "bg-flame-500 text-white"
                        : "bg-flame-600 text-white"
                    )}
                  >
                    {item.badge}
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
