"use client";

import { useState } from "react";
import { Minus, Plus, X, Check } from "lucide-react";
import type { MenuItem, ModifierGroup, ModifierOption } from "@/lib/domain/types";
import { computeLineTotal } from "@/lib/domain/pricing";
import { formatFCFA } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

interface DishCustomizeModalProps {
  dish: MenuItem;
  groups: ModifierGroup[];
  onClose: () => void;
  onAddToCart: (params: {
    dish: MenuItem;
    quantity: number;
    selectedModifiers: ModifierOption[];
    note: string;
  }) => void;
}

export function DishCustomizeModal({
  dish,
  groups,
  onClose,
  onAddToCart,
}: DishCustomizeModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [note, setNote] = useState("");

  const relevantGroups = groups.filter((g) =>
    dish.modifierGroupIds.includes(g.id)
  );

  const selectedModifiers = relevantGroups
    .flatMap((g) => g.options)
    .filter((o) => selectedIds.includes(o.id));

  const toggleOption = (group: ModifierGroup, optionId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(optionId)) {
        return prev.filter((id) => id !== optionId);
      }
      const groupOptionIds = group.options.map((o) => o.id);
      const currentInGroup = prev.filter((id) => groupOptionIds.includes(id));
      if (group.maxSelect === 1) {
        return [...prev.filter((id) => !groupOptionIds.includes(id)), optionId];
      }
      if (currentInGroup.length >= group.maxSelect) {
        return prev;
      }
      return [...prev, optionId];
    });
  };

  const total = computeLineTotal(dish.priceFcfa, selectedModifiers, quantity);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-float animate-scale-in">
        {/* Image & Close */}
        <div className="relative h-52 w-full shrink-0 bg-brand-900">
          <img
            src={dish.imageUrl}
            alt={dish.name}
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute top-3 right-3 h-10 w-10 rounded-full bg-white/95 text-ink-900 flex items-center justify-center shadow-md active:scale-90 transition"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
            <span className="rounded-full bg-flame-600 px-3.5 py-1.5 text-xs font-black text-white shadow-md data-num">
              {formatFCFA(dish.priceFcfa)}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-ink-900">{dish.name}</h2>
            <p className="text-sm text-ink-500 mt-1">{dish.description}</p>
          </div>

          {relevantGroups.map((group) => (
            <div key={group.id} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink-900">{group.name}</h3>
                <span
                  className={cn(
                    "text-[11px] font-semibold rounded-full px-2.5 py-0.5",
                    group.type === "removal"
                      ? "bg-[#FEECEB] text-[#DC2626]"
                      : group.type === "addition"
                        ? "bg-[#E6F6EC] text-[#15803D]"
                        : "bg-[#F3F5F4] text-ink-500"
                  )}
                >
                  {group.type === "removal"
                    ? "Retraits gratuits"
                    : group.type === "addition"
                      ? "Suppléments"
                      : `Jusqu'à ${group.maxSelect} choix`}
                </span>
              </div>

              <div className="space-y-2">
                {group.options
                  .filter((o) => o.isAvailable)
                  .map((opt) => {
                    const checked = selectedIds.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleOption(group, opt.id)}
                        className={cn(
                          "w-full flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99]",
                          checked
                            ? group.type === "removal"
                              ? "border-[#FCA5A5] bg-[#FFF5F5]"
                              : "border-brand-600 bg-brand-50/70"
                            : "border-[#ECEEED] bg-[#FAFBFB] hover:bg-white"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              "h-5 w-5 rounded-full flex items-center justify-center border transition",
                              checked
                                ? group.type === "removal"
                                  ? "border-[#DC2626] bg-[#DC2626] text-white"
                                  : "border-brand-700 bg-brand-700 text-white"
                                : "border-[#CBD2CF] bg-white"
                            )}
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <span className="text-sm font-medium text-ink-900">
                            {opt.name}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "text-xs font-bold shrink-0",
                            opt.priceDeltaFcfa > 0
                              ? "text-brand-700"
                              : "text-ink-400"
                          )}
                        >
                          {opt.priceDeltaFcfa > 0
                            ? `+${formatFCFA(opt.priceDeltaFcfa)}`
                            : "Gratuit"}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}

          {/* Free note */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-ink-900 block">
              Note pour la cuisine (optionnel)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex : Bien grillé, sauce piment à part, pas trop cuit..."
              className="input-field resize-none"
            />
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-[#ECEEED] bg-white p-4 flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-full border border-[#E5E7E6] bg-[#FAFBFB] p-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="h-10 w-10 rounded-full bg-white flex items-center justify-center text-ink-900 shadow-sm active:scale-95"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-7 text-center font-bold text-base tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="h-10 w-10 rounded-full bg-white flex items-center justify-center text-ink-900 shadow-sm active:scale-95"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              onAddToCart({ dish, quantity, selectedModifiers, note })
            }
            className="btn-flame flex-1 text-sm sm:text-base shadow-flame-glow"
          >
            Ajouter · <span className="data-num">{formatFCFA(total)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
