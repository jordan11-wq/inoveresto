"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Minus, Plus, Send } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import type { CartDraftItem, MenuItem, ModifierOption } from "@/lib/domain/types";
import { computeCartTotal } from "@/lib/domain/pricing";
import { DishCustomizeModal } from "@/components/consumer/DishCustomizeModal";
import { formatFCFA, generateId } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

function WaiterProxyOrderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { db, activeStaff, placeWaiterProxyOrder } = useInovResto();

  const initialTableId =
    searchParams.get("tableId") || db.tables[0]?.id || "";
  const [selectedTableId, setSelectedTableId] = useState(initialTableId);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [cart, setCart] = useState<CartDraftItem[]>([]);
  const [customizing, setCustomizing] = useState<MenuItem | null>(null);
  const [note, setNote] = useState("");
  const [sentFeedback, setSentFeedback] = useState(false);

  const waiterId =
    activeStaff.role === "waiter"
      ? activeStaff.id
      : db.staff.find((s) => s.role === "waiter")?.id || activeStaff.id;

  const dishes = db.menuItems.filter(
    (m) =>
      !m.isArchived &&
      m.isAvailable &&
      (selectedCategory === "all" || m.categoryId === selectedCategory)
  );

  const total = computeCartTotal(cart);

  const quickAdd = (dish: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find(
        (c) =>
          c.menuItem.id === dish.id &&
          c.selectedModifiers.length === 0 &&
          !c.note
      );
      if (existing) {
        return prev.map((c) =>
          c.draftId === existing.draftId
            ? { ...c, quantity: c.quantity + 1 }
            : c
        );
      }
      return [
        ...prev,
        {
          draftId: generateId("wcart"),
          menuItem: dish,
          quantity: 1,
          selectedModifiers: [],
          note: "",
        },
      ];
    });
  };

  const handleCustomizedAdd = ({
    dish,
    quantity,
    selectedModifiers,
    note: itemNote,
  }: {
    dish: MenuItem;
    quantity: number;
    selectedModifiers: ModifierOption[];
    note: string;
  }) => {
    setCart((prev) => [
      ...prev,
      {
        draftId: generateId("wcart"),
        menuItem: dish,
        quantity,
        selectedModifiers,
        note: itemNote,
      },
    ]);
    setCustomizing(null);
  };

  const handleSubmit = () => {
    const res = placeWaiterProxyOrder({
      tableId: selectedTableId,
      items: cart,
      waiterId,
      consumerNote: note,
    });
    if (res.ok) {
      setCart([]);
      setNote("");
      setSentFeedback(true);
      setTimeout(() => {
        setSentFeedback(false);
        router.push("/serveur");
      }, 900);
    }
  };

  return (
    <div className="space-y-4 pb-20">
      <div>
        <h1 className="text-xl font-extrabold text-ink-900">
          Commande client sans smartphone
        </h1>
        <p className="text-xs text-ink-500">
          Envoyée directement en cuisine (auto-validée à votre nom).
        </p>
      </div>

      {sentFeedback && (
        <div className="rounded-2xl bg-[#E6F6EC] border border-[#86EFAC] p-4 flex items-center gap-2 text-sm font-bold text-[#15803D]">
          <Check className="h-5 w-5" />
          Commande envoyée en cuisine !
        </div>
      )}

      {/* Choix table */}
      <div className="card-surface p-4 space-y-2.5 animate-fade-up">
        <p className="text-xs font-extrabold text-flame-700 uppercase tracking-wide">
          1. Choisir la table
        </p>
        <div className="flex flex-wrap gap-2">
          {db.tables
            .filter((t) => t.isActive)
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTableId(t.id)}
                className={cn(
                  "rounded-2xl px-4 py-2.5 text-sm font-bold border transition-all duration-150 active:scale-95",
                  selectedTableId === t.id
                    ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white border-flame-600 shadow-sm"
                    : "bg-[#FAFBFB] text-ink-900 border-[#E5E7E6] hover:border-flame-200"
                )}
              >
                {t.label}
              </button>
            ))}
        </div>
      </div>

      {/* Catégories */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={cn(
            "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all active:scale-95",
            selectedCategory === "all"
              ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
              : "bg-white text-ink-700 border border-[#ECEEED] hover:border-flame-200"
          )}
        >
          Tout
        </button>
        {db.categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all active:scale-95",
              selectedCategory === cat.id
                ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                : "bg-white text-ink-700 border border-[#ECEEED] hover:border-flame-200"
            )}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Plats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {dishes.map((dish) => (
          <div
            key={dish.id}
            className="card-interactive p-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={dish.imageUrl}
                alt={dish.name}
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="h-12 w-12 rounded-2xl object-cover shrink-0 bg-brand-900"
              />
              <div className="min-w-0">
                <p className="font-bold text-sm text-ink-900 truncate">
                  {dish.name}
                </p>
                <p className="text-xs font-extrabold text-flame-700 data-num mt-0.5">
                  {formatFCFA(dish.priceFcfa)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setCustomizing(dish)}
                className="rounded-xl border border-[#E5E7E6] bg-[#FAFBFB] hover:border-flame-200 hover:text-flame-700 px-3 py-2 text-xs font-bold text-ink-700 transition-colors active:scale-95"
              >
                Options
              </button>
              <button
                type="button"
                onClick={() => quickAdd(dish)}
                className="h-10 w-10 rounded-xl bg-gradient-to-br from-flame-600 to-flame-500 text-white flex items-center justify-center shadow-sm hover:from-flame-700 hover:to-flame-600 transition-all active:scale-95"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Récap panier serveur */}
      {cart.length > 0 && (
        <div className="card-surface p-4 border-2 border-flame-500 space-y-3 animate-scale-in">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-ink-900">
              Panier · {db.tables.find((t) => t.id === selectedTableId)?.label}
            </h2>
            <span className="font-extrabold text-flame-700 data-num">
              {formatFCFA(total)}
            </span>
          </div>

          <div className="space-y-2">
            {cart.map((item) => (
              <div
                key={item.draftId}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-bold text-ink-900 truncate">
                    {item.menuItem.name}
                  </p>
                  {item.selectedModifiers.length > 0 && (
                    <p className="text-[11px] text-ink-500">
                      {item.selectedModifiers.map((m) => m.name).join(", ")}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setCart((prev) =>
                        prev
                          .map((c) =>
                            c.draftId === item.draftId
                              ? { ...c, quantity: c.quantity - 1 }
                              : c
                          )
                          .filter((c) => c.quantity > 0)
                      )
                    }
                    className="h-7 w-7 rounded-full border border-[#E5E7E6] flex items-center justify-center"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-5 text-center font-bold">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCart((prev) =>
                        prev.map((c) =>
                          c.draftId === item.draftId
                            ? { ...c, quantity: c.quantity + 1 }
                            : c
                        )
                      )
                    }
                    className="h-7 w-7 rounded-full border border-[#E5E7E6] flex items-center justify-center"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note cuisine (optionnel)..."
            className="input-field"
          />

          <button
            type="button"
            onClick={handleSubmit}
            className="btn-staff-lg w-full bg-gradient-to-r from-flame-600 to-flame-500 text-white hover:from-flame-700 hover:to-flame-600 shadow-flame-glow"
          >
            <Send className="h-5 w-5" />
            Envoyer en cuisine · <span className="data-num">{formatFCFA(total)}</span>
          </button>
        </div>
      )}

      {customizing && (
        <DishCustomizeModal
          dish={customizing}
          groups={db.modifierGroups}
          onClose={() => setCustomizing(null)}
          onAddToCart={handleCustomizedAdd}
        />
      )}
    </div>
  );
}

export default function WaiterProxyOrderPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-ink-500">Chargement...</div>}>
      <WaiterProxyOrderContent />
    </Suspense>
  );
}
