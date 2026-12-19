"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { formatFCFA } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export default function KitchenAvailabilityPage() {
  const { db, toggleMenuItemAvailability } = useInovResto();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-ink-900">
          Gestion rapide des plats épuisés
        </h2>
        <p className="text-xs text-ink-500">
          Marquer un plat « Épuisé » le fait disparaître immédiatement du menu QR des clients.
        </p>
      </div>

      {db.categories.map((cat) => {
        const items = db.menuItems.filter(
          (m) => !m.isArchived && m.categoryId === cat.id
        );
        if (items.length === 0) return null;
        return (
          <div key={cat.id} className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-500 px-1">
              {cat.name}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {items.map((dish) => (
                <div
                  key={dish.id}
                  className={cn(
                    "card-interactive p-3.5 flex items-center justify-between gap-3 border-2",
                    dish.isAvailable
                      ? "border-[#ECEEED]"
                      : "border-[#FCA5A5] bg-[#FFF8F8]"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={dish.imageUrl}
                      alt={dish.name}
                      width={48}
                      height={48}
                      loading="lazy"
                      decoding="async"
                      className={cn(
                        "h-12 w-12 rounded-2xl object-cover shrink-0 bg-brand-900 transition",
                        !dish.isAvailable && "grayscale opacity-60"
                      )}
                    />
                    <div className="min-w-0">
                      <p className="font-extrabold text-sm text-ink-900 truncate">
                        {dish.name}
                      </p>
                      <p className="text-xs text-ink-500 mt-0.5">
                        <span className="data-num font-bold text-flame-700">
                          {formatFCFA(dish.priceFcfa)}
                        </span>
                        {!dish.isAvailable && dish.outOfStockReason === "auto_stock"
                          ? " · Rupture auto stock"
                          : ""}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      toggleMenuItemAvailability(
                        dish.id,
                        !dish.isAvailable,
                        "manual_kitchen"
                      )
                    }
                    className={cn(
                      "shrink-0 inline-flex items-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-extrabold transition active:scale-95",
                      dish.isAvailable
                        ? "bg-[#E6F6EC] text-[#15803D] hover:bg-[#FEECEB] hover:text-[#DC2626]"
                        : "bg-[#DC2626] text-white"
                    )}
                  >
                    {dish.isAvailable ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Disponible
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4" />
                        ÉPUISÉ
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
