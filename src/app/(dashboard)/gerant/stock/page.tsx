"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Plus,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import type { StockUnit } from "@/lib/domain/types";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatFCFA } from "@/lib/utils/format";

export default function ManagerStockPage() {
  const {
    db,
    restockItem,
    addStockItem,
    updateRecipe,
    applyEveningInventory,
  } = useInovResto();

  const [tab, setTab] = useState<"levels" | "recipes" | "inventory">("levels");
  const [restockQty, setRestockQty] = useState<Record<string, string>>({});
  const [inventoryCounts, setInventoryCounts] = useState<
    Record<string, string>
  >({});
  const [inventorySaved, setInventorySaved] = useState(false);

  const [newName, setNewName] = useState("");
  const [newUnit, setNewUnit] = useState<StockUnit>("unit");
  const [newQty, setNewQty] = useState("20");
  const [newAlert, setNewAlert] = useState("5");
  const [newCost, setNewCost] = useState("1000");

  const [recDishId, setRecDishId] = useState(db.menuItems[0]?.id || "");
  const [recStockId, setRecStockId] = useState(db.stockItems[0]?.id || "");
  const [recQty, setRecQty] = useState("1");

  const handleAddStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addStockItem({
      name: newName,
      unit: newUnit,
      currentQty: Number(newQty) || 0,
      alertThreshold: Number(newAlert) || 0,
      unitCostFcfa: Number(newCost) || 0,
    });
    setNewName("");
  };

  const handleSaveInventory = () => {
    const parsed: Record<string, number> = {};
    for (const s of db.stockItems) {
      if (inventoryCounts[s.id] !== undefined && inventoryCounts[s.id] !== "") {
        parsed[s.id] = Number(inventoryCounts[s.id]);
      }
    }
    applyEveningInventory(parsed);
    setInventorySaved(true);
    setTimeout(() => setInventorySaved(false), 2500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">
            Stock, Recettes & Inventaire du soir
          </h1>
          <p className="text-xs text-ink-500">
            Déduction automatique à la validation · Retrait auto du menu à la rupture · Comparaison théorique / réel.
          </p>
        </div>

        <div className="pill-nav p-1">
          {[
            { id: "levels", label: "Niveaux & Réappro" },
            { id: "recipes", label: "Recettes auto" },
            { id: "inventory", label: "Inventaire du soir" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={
                tab === t.id
                  ? "rounded-full bg-gradient-to-r from-flame-600 to-flame-500 text-white px-4 py-1.5 text-xs font-bold shadow-sm transition-all"
                  : "rounded-full px-4 py-1.5 text-xs font-semibold text-ink-600 hover:text-flame-700 transition-all"
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "levels" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <form
            onSubmit={handleAddStock}
            className="card-surface p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <span className="h-8 w-8 rounded-xl bg-flame-50 text-flame-600 flex items-center justify-center">
                <Boxes className="h-4 w-4" />
              </span>
              <h2 className="font-extrabold text-ink-900">Nouvel article stock</h2>
            </div>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex : Canettes Coca-Cola 33cl"
              className="input-field"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value as StockUnit)}
                className="input-field"
              >
                <option value="unit">Unité</option>
                <option value="portion">Portion</option>
                <option value="kg">Kilogramme</option>
                <option value="l">Litre</option>
              </select>
              <input
                type="number"
                min={0}
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                placeholder="Quantité"
                className="input-field"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={newAlert}
                onChange={(e) => setNewAlert(e.target.value)}
                placeholder="Seuil alerte"
                className="input-field"
              />
              <input
                type="number"
                min={0}
                step={50}
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                placeholder="Coût unitaire F"
                className="input-field"
              />
            </div>
            <button type="submit" className="btn-flame w-full text-sm shadow-flame-glow">
              <Plus className="h-4 w-4" />
              Ajouter au stock
            </button>
          </form>

          <div className="lg:col-span-2 card-surface p-5 space-y-3">
            <h2 className="font-bold text-ink-900">État actuel du stock</h2>
            <div className="space-y-2.5">
              {db.stockItems.map((item) => {
                const isOut = item.currentQty <= 0;
                const isLow = item.currentQty <= item.alertThreshold;
                const addVal = restockQty[item.id] ?? "10";
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-flame-200 hover:shadow-sm p-4 flex flex-wrap items-center justify-between gap-3 transition-all duration-150"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-sm text-ink-900">
                          {item.name}
                        </p>
                        {isOut ? (
                          <StatusBadge
                            label="Rupture"
                            bg="bg-[#FEECEB]"
                            text="text-[#DC2626]"
                            dot="bg-[#EF4444]"
                          />
                        ) : isLow ? (
                          <StatusBadge
                            label="Seuil alerte"
                            bg="bg-[#FEF6E6]"
                            text="text-[#B45309]"
                            dot="bg-[#D97706]"
                          />
                        ) : (
                          <StatusBadge
                            label="OK"
                            bg="bg-[#E6F6EC]"
                            text="text-[#15803D]"
                            dot="bg-[#16A34A]"
                          />
                        )}
                      </div>
                      <p className="text-xs text-ink-500 mt-0.5">
                        En stock :{" "}
                        <strong className="text-ink-900 data-num">
                          {item.currentQty} {item.unit}
                        </strong>{" "}
                        · Seuil :{" "}
                        <span className="data-num">{item.alertThreshold}</span> ·
                        Coût :{" "}
                        <span className="data-num">
                          {formatFCFA(item.unitCostFcfa)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        value={addVal}
                        onChange={(e) =>
                          setRestockQty((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        className="input-field w-20 py-2 text-xs text-center bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const qty = Number(addVal);
                          if (qty > 0) restockItem(item.id, qty);
                        }}
                        className="btn-primary py-2 px-3.5 text-xs min-h-[38px]"
                      >
                        + Réappro
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === "recipes" && (
        <div className="card-surface p-5 space-y-5">
          <div>
            <h2 className="font-bold text-ink-900">
              Déduction automatique par recette
            </h2>
            <p className="text-xs text-ink-500">
              Chaque commande validée déduit ces quantités. Si le stock atteint 0, le plat disparaît automatiquement du menu client.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F5F7F6] border border-[#E2E7E5] p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div>
              <label className="text-[11px] font-bold text-ink-600 block mb-1">
                Plat du menu
              </label>
              <select
                value={recDishId}
                onChange={(e) => setRecDishId(e.target.value)}
                className="input-field bg-white py-2.5 text-xs"
              >
                {db.menuItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-ink-600 block mb-1">
                Ingrédient / Produit stock
              </label>
              <select
                value={recStockId}
                onChange={(e) => setRecStockId(e.target.value)}
                className="input-field bg-white py-2.5 text-xs"
              >
                {db.stockItems.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-ink-600 block mb-1">
                Quantité déduite / plat
              </label>
              <input
                type="number"
                min="0.1"
                step="0.1"
                value={recQty}
                onChange={(e) => setRecQty(e.target.value)}
                className="input-field bg-white py-2.5 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const qty = Number(recQty);
                if (recDishId && recStockId && qty > 0) {
                  updateRecipe(recDishId, recStockId, qty);
                }
              }}
              className="btn-primary py-2.5 text-xs min-h-[40px]"
            >
              <Plus className="h-4 w-4" />
              Lier à la recette
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {db.menuItems.map((dish) => {
              const dishRecs = db.recipes.filter(
                (r) => r.menuItemId === dish.id
              );
              return (
                <div
                  key={dish.id}
                  className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] p-4 space-y-2.5"
                >
                  <p className="font-bold text-sm text-ink-900">{dish.name}</p>
                  {dishRecs.length === 0 ? (
                    <p className="text-xs text-ink-400">
                      Aucun ingrédient lié (déduction désactivée).
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {dishRecs.map((rec) => {
                        const st = db.stockItems.find(
                          (s) => s.id === rec.stockItemId
                        );
                        if (!st) return null;
                        return (
                          <div
                            key={rec.id}
                            className="flex items-center justify-between text-xs bg-white rounded-xl px-3 py-2 border border-[#ECEEED]"
                          >
                            <span className="font-semibold text-ink-700">
                              {st.name}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-brand-800">
                                {rec.qtyRequired} {st.unit} / plat
                              </span>
                              <button
                                type="button"
                                onClick={() => updateRecipe(dish.id, st.id, 0)}
                                className="text-[#DC2626] font-bold"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "inventory" && (
        <div className="card-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-ink-900 flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-brand-700" />
                Inventaire du soir (Stock théorique vs Stock réel)
              </h2>
              <p className="text-xs text-ink-500">
                Saisissez le comptage physique réel en fin de service pour détecter immédiatement les écarts / coulage.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveInventory}
              className="btn-flame text-sm shadow-flame-glow"
            >
              Enregistrer l&apos;inventaire
            </button>
          </div>

          {inventorySaved && (
            <div className="rounded-2xl bg-[#E6F6EC] border border-[#86EFAC] p-3.5 text-xs font-bold text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Inventaire enregistré et écarts transmis au Rapport anti-fraude du soir.
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#ECEEED] text-xs text-ink-500">
                  <th className="py-2.5 pr-3">Produit</th>
                  <th className="py-2.5 px-3">Stock théorique</th>
                  <th className="py-2.5 px-3">Stock réel compté</th>
                  <th className="py-2.5 pl-3 text-right">Écart (quantité & FCFA)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2F1]">
                {db.stockItems.map((item) => {
                  const raw = inventoryCounts[item.id];
                  const actual =
                    raw !== undefined && raw !== ""
                      ? Number(raw)
                      : item.currentQty;
                  const variance = Number((actual - item.currentQty).toFixed(2));
                  const varianceFcfa = Math.round(variance * item.unitCostFcfa);

                  return (
                    <tr key={item.id} className="hover:bg-[#FAFBFB] transition-colors">
                      <td className="py-3 pr-3 font-bold text-ink-900">
                        {item.name}
                      </td>
                      <td className="py-3 px-3 font-semibold text-ink-700 data-num">
                        {item.currentQty} {item.unit}
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={raw ?? String(item.currentQty)}
                          onChange={(e) =>
                            setInventoryCounts((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          className="input-field w-28 py-2 text-sm bg-white data-num"
                        />
                      </td>
                      <td className="py-3 pl-3 text-right font-extrabold data-num">
                        {variance === 0 ? (
                          <span className="text-[#15803D]">0 (Conforme)</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#DC2626]">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {variance > 0 ? `+${variance}` : variance}{" "}
                            ({formatFCFA(varianceFcfa)})
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
