"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Clock,
  Flame,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import type {
  CartDraftItem,
  MenuItem,
  ModifierOption,
  PaymentMethod,
} from "@/lib/domain/types";
import {
  computeCartTotal,
  computeChangeDue,
  computeLineTotal,
  getSmartCashSuggestions,
} from "@/lib/domain/pricing";
import { computeTableStatus } from "@/lib/domain/state-machine";
import { PAYMENT_METHOD_META } from "@/lib/domain/constants";
import { formatFCFA, generateId } from "@/lib/utils/format";
import { DishCustomizeModal } from "@/components/consumer/DishCustomizeModal";
import { cn } from "@/lib/utils/cn";

export default function ConsumerMenuPage() {
  const params = useParams<{ slug: string; qrToken: string }>();
  const router = useRouter();
  const { db, placeConsumerOrder } = useInovResto();

  const table =
    db.tables.find((t) => t.qrToken === params.qrToken) || db.tables[0];
  const tableState = computeTableStatus(
    table.id,
    db.bills,
    db.orders,
    db.payments
  );

  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [customizingDish, setCustomizingDish] = useState<MenuItem | null>(null);
  const [cart, setCart] = useState<CartDraftItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [consumerNote, setConsumerNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [prepaidMethod, setPrepaidMethod] = useState<PaymentMethod>("wave");
  const [prepaidCashTendered, setPrepaidCashTendered] = useState<number>(0);

  // Règle stricte : les plats épuisés (isAvailable === false) disparaissent immédiatement du menu
  const availableItems = useMemo(() => {
    return db.menuItems.filter((item) => {
      if (item.isArchived || !item.isAvailable) return false;
      if (activeCategory !== "all" && item.categoryId !== activeCategory) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.menuItems, activeCategory, search]);

  const cartTotal = computeCartTotal(cart);
  const cartCount = cart.reduce((sum, c) => sum + c.quantity, 0);

  const handleAddToCart = ({
    dish,
    quantity,
    selectedModifiers,
    note,
  }: {
    dish: MenuItem;
    quantity: number;
    selectedModifiers: ModifierOption[];
    note: string;
  }) => {
    setCart((prev) => [
      ...prev,
      {
        draftId: generateId("cart"),
        menuItem: dish,
        quantity,
        selectedModifiers,
        note,
      },
    ]);
    setCustomizingDish(null);
    setErrorMsg(null);
  };

  const updateCartQty = (draftId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.draftId === draftId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const submitOrder = () => {
    setErrorMsg(null);
    const isPrepaid = db.restaurant.paymentMode === "prepaid";
    const tendered =
      isPrepaid && prepaidMethod === "cash"
        ? Math.max(cartTotal, prepaidCashTendered || cartTotal)
        : undefined;

    const res = placeConsumerOrder({
      tableId: table.id,
      items: cart,
      consumerNote,
      prepaidPayment: isPrepaid
        ? { method: prepaidMethod, amountTenderedFcfa: tendered }
        : undefined,
    });

    if (!res.ok) {
      setErrorMsg(res.error || "Impossible d'envoyer la commande.");
      return;
    }

    setCart([]);
    setConsumerNote("");
    setCartOpen(false);
    router.push(`/r/${params.slug}/t/${params.qrToken}/suivi`);
  };

  const cashSuggestions = getSmartCashSuggestions(cartTotal);

  return (
    <div className="space-y-4 pb-20">
      {/* Banner addition en cours */}
      {tableState.activeBill && (
        <div className="rounded-3xl border border-flame-200 bg-gradient-to-r from-flame-50 via-white to-brand-50 p-3.5 flex items-center justify-between gap-3 animate-fade-up">
          <div className="text-xs">
            <p className="font-extrabold text-ink-900">
              Addition en cours sur {table.label}
            </p>
            <p className="text-ink-600">
              Vos nouveaux plats s&apos;ajoutent sur la même addition (
              <strong className="data-num text-flame-700">
                {formatFCFA(tableState.activeBill.totalFcfa)}
              </strong>
              ).
            </p>
          </div>
          <Sparkles className="h-5 w-5 text-flame-600 shrink-0" />
        </div>
      )}

      {/* Search bar + Category pills */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-ink-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher poulet braisé, garba, bissap..."
            className="input-field pl-10 bg-white rounded-full shadow-pill"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all duration-150 active:scale-95",
              activeCategory === "all"
                ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white shadow-sm"
                : "bg-white text-ink-700 border border-[#ECEEED] hover:border-flame-200"
            )}
          >
            Tout le menu ({db.menuItems.filter((m) => !m.isArchived && m.isAvailable).length})
          </button>
          {db.categories
            .filter((c) => c.isActive)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all duration-150 active:scale-95",
                  activeCategory === cat.id
                    ? "bg-brand-700 text-white shadow-sm"
                    : "bg-white text-ink-700 border border-[#ECEEED] hover:border-brand-200"
                )}
              >
                {cat.name}
              </button>
            ))}
        </div>
      </div>

      {/* Grille 2 colonnes de cartes SPLIT alternées (inspirée de la capture menu #12) */}
      {availableItems.length === 0 ? (
        <div className="card-surface p-8 text-center space-y-2">
          <p className="font-bold text-ink-900">Aucun plat disponible</p>
          <p className="text-sm text-ink-500">
            Essayez une autre catégorie ou recherche. Les plats épuisés sont automatiquement masqués.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {availableItems.map((dish, idx) => {
            // Alterne gauche/droite exactement comme l'inspiration menu :
            // Colonne gauche (pair) : texte coloré à gauche + photo à droite
            // Colonne droite (impair) : photo à gauche + texte coloré à droite
            const imageOnLeft = idx % 2 === 1;
            // Alterne harmonieusement entre Orange Chaleureux (grillades/signature) et Vert Émeraude Profond
            const isOrangeTheme =
              dish.categoryId === "cat_grill" ||
              dish.categoryId === "cat_local"
                ? idx % 3 !== 2
                : idx % 2 === 1;

            const panelGradient = isOrangeTheme
              ? "bg-gradient-to-br from-[#EA580C] via-[#DC4C08] to-[#B83A06]"
              : "bg-gradient-to-br from-[#195A48] via-[#154D3E] to-[#0D3328]";

            const qtyInCart = cart
              .filter((c) => c.menuItem.id === dish.id)
              .reduce((s, c) => s + c.quantity, 0);

            return (
              <button
                key={dish.id}
                type="button"
                onClick={() => setCustomizingDish(dish)}
                style={{ animationDelay: `${Math.min(idx, 6) * 35}ms` }}
                className={cn(
                  "group relative h-[152px] sm:h-[164px] w-full rounded-3xl overflow-hidden text-left shadow-card hover:shadow-float transition-all duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.98] flex animate-fade-up",
                  panelGradient,
                  imageOnLeft ? "flex-row-reverse" : "flex-row"
                )}
              >
                {/* Panneau Texte Coloré (Titre + temps + Prix FCFA + bouton +) */}
                <div className="relative w-[48%] h-full p-3.5 sm:p-4 flex flex-col justify-between text-white z-10">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/75">
                      {dish.categoryId === "cat_grill" ? (
                        <Flame className="h-3 w-3 text-amber-300 shrink-0" />
                      ) : (
                        <Clock className="h-3 w-3 text-white/75 shrink-0" />
                      )}
                      <span>{dish.prepMinutes} min</span>
                    </div>
                    <h3 className="font-extrabold text-[15px] sm:text-base leading-tight line-clamp-2 drop-shadow-sm">
                      {dish.name}
                    </h3>
                  </div>

                  <div className="flex items-end justify-between gap-1">
                    <div>
                      <span className="data-num text-lg sm:text-xl font-black tracking-tight text-white block leading-none">
                        {formatFCFA(dish.priceFcfa)}
                      </span>
                      <span className="text-[10px] text-white/75 font-medium">
                        Personnaliser
                      </span>
                    </div>

                    <span
                      className={cn(
                        "h-8 w-8 rounded-full flex items-center justify-center shrink-0 shadow-sm transition-transform duration-150 group-hover:scale-110",
                        qtyInCart > 0
                          ? "bg-white text-flame-700 font-black text-xs"
                          : "bg-white/20 text-white border border-white/30 group-hover:bg-white group-hover:text-ink-900"
                      )}
                    >
                      {qtyInCart > 0 ? qtyInCart : <Plus className="h-4 w-4" />}
                    </span>
                  </div>
                </div>

                {/* Panneau Photo Réelle Compressée (coins arrondis vers l'intérieur comme l'inspiration) */}
                <div
                  className={cn(
                    "relative w-[52%] h-full overflow-hidden bg-black/15",
                    imageOnLeft
                      ? "rounded-r-3xl"
                      : "rounded-l-3xl"
                  )}
                >
                  <img
                    src={dish.imageUrl}
                    alt={dish.name}
                    width={280}
                    height={200}
                    loading={idx < 4 ? "eager" : "lazy"}
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Floating Cart Button (Orange Chaleureux ultra-visible) */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-20 inset-x-0 z-30 px-4 pointer-events-none animate-scale-in">
          <button
            type="button"
            onClick={() => {
              setPrepaidCashTendered(cartTotal);
              setCartOpen(true);
            }}
            className="pointer-events-auto max-w-3xl mx-auto w-full rounded-full bg-gradient-to-r from-flame-600 to-flame-500 hover:from-flame-700 hover:to-flame-600 text-white px-5 py-3.5 shadow-flame-glow flex items-center justify-between transition-all duration-150 hover:scale-[1.01] active:scale-[0.98]"
          >
            <span className="flex items-center gap-2.5 font-extrabold text-sm">
              <span className="h-7 min-w-[28px] px-1.5 rounded-full bg-white text-flame-700 text-xs font-black flex items-center justify-center data-num">
                {cartCount}
              </span>
              Voir ma commande
            </span>
            <span className="font-black text-base data-num">
              {formatFCFA(cartTotal)}
            </span>
          </button>
        </div>
      )}

      {/* Customization Modal */}
      {customizingDish && (
        <DishCustomizeModal
          dish={customizingDish}
          groups={db.modifierGroups}
          onClose={() => setCustomizingDish(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-float animate-scale-in">
            <div className="px-5 py-4 border-b border-[#ECEEED] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-flame-600" />
                <h2 className="text-lg font-extrabold text-ink-900">
                  Votre commande · {table.label}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="h-9 w-9 rounded-full bg-[#F5F6F5] hover:bg-[#ECEEED] flex items-center justify-center transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {errorMsg && (
                <div className="rounded-2xl bg-[#FEECEB] border border-[#FCA5A5] px-4 py-3 text-xs font-semibold text-[#DC2626]">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-3">
                {cart.map((item) => {
                  const lineTotal = computeLineTotal(
                    item.menuItem.priceFcfa,
                    item.selectedModifiers,
                    item.quantity
                  );
                  return (
                    <div
                      key={item.draftId}
                      className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] p-3 flex items-center gap-3"
                    >
                      <img
                        src={item.menuItem.imageUrl}
                        alt={item.menuItem.name}
                        className="h-14 w-14 rounded-xl object-cover shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-sm text-ink-900 truncate">
                            {item.menuItem.name}
                          </p>
                          <span className="font-extrabold text-sm text-brand-800 shrink-0 data-num">
                            {formatFCFA(lineTotal)}
                          </span>
                        </div>
                        {item.selectedModifiers.length > 0 && (
                          <p className="text-xs text-ink-500 mt-0.5 line-clamp-1">
                            {item.selectedModifiers
                              .map((m) =>
                                m.priceDeltaFcfa > 0
                                  ? `${m.name} (+${formatFCFA(m.priceDeltaFcfa)})`
                                  : m.name
                              )
                              .join(" · ")}
                          </p>
                        )}
                        {item.note && (
                          <p className="text-xs text-flame-700 italic mt-0.5 truncate">
                            « {item.note} »
                          </p>
                        )}

                        <div className="flex items-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.draftId, -1)}
                            className="h-7 w-7 rounded-full bg-white border border-[#E5E7E6] flex items-center justify-center active:scale-90 transition"
                          >
                            {item.quantity === 1 ? (
                              <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                            ) : (
                              <Minus className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <span className="w-6 text-center text-sm font-bold data-num">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.draftId, 1)}
                            className="h-7 w-7 rounded-full bg-white border border-[#E5E7E6] flex items-center justify-center active:scale-90 transition"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-ink-700">
                  Remarque générale (optionnel)
                </label>
                <input
                  type="text"
                  value={consumerNote}
                  onChange={(e) => setConsumerNote(e.target.value)}
                  placeholder="Ex : Servir les boissons bien glacées en premier..."
                  className="input-field"
                />
              </div>

              {db.restaurant.paymentMode === "prepaid" && (
                <div className="rounded-2xl border border-flame-200 bg-flame-50/60 p-4 space-y-3">
                  <p className="text-xs font-bold text-flame-800">
                    Mode Fast-Food : choisissez votre moyen de paiement maintenant
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      Object.keys(PAYMENT_METHOD_META) as PaymentMethod[]
                    ).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setPrepaidMethod(m);
                          if (m === "cash") setPrepaidCashTendered(cartTotal);
                        }}
                        className={cn(
                          "rounded-xl border px-3 py-2.5 text-xs font-bold text-left transition",
                          prepaidMethod === m
                            ? "border-brand-700 bg-brand-700 text-white"
                            : "border-[#E5E7E6] bg-white text-ink-900"
                        )}
                      >
                        {PAYMENT_METHOD_META[m].label}
                      </button>
                    ))}
                  </div>

                  {prepaidMethod === "cash" && (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs font-semibold text-ink-700">
                        Montant que vous donnez :
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {cashSuggestions.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setPrepaidCashTendered(amt)}
                            className={cn(
                              "rounded-full px-3 py-1.5 text-xs font-bold border",
                              prepaidCashTendered === amt
                                ? "bg-brand-700 text-white border-brand-700"
                                : "bg-white text-ink-900 border-[#E5E7E6]"
                            )}
                          >
                            {amt === cartTotal ? "Exact" : formatFCFA(amt)}
                          </button>
                        ))}
                      </div>
                      <p className="text-xs font-bold text-brand-800">
                        Monnaie à rendre :{" "}
                        {formatFCFA(
                          computeChangeDue(
                            cartTotal,
                            prepaidCashTendered || cartTotal
                          )
                        )}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-[#ECEEED] p-4 space-y-3 bg-white">
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-500 font-medium">Total commande</span>
                <span className="text-xl font-black text-ink-900 data-num">
                  {formatFCFA(cartTotal)}
                </span>
              </div>
              <button
                type="button"
                onClick={submitOrder}
                className="btn-flame w-full text-base shadow-flame-glow"
              >
                {db.restaurant.paymentMode === "prepaid"
                  ? `Commander & Payer · ${formatFCFA(cartTotal)}`
                  : tableState.activeBill
                    ? `Ajouter à l'addition · ${formatFCFA(cartTotal)}`
                    : `Envoyer la commande · ${formatFCFA(cartTotal)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
