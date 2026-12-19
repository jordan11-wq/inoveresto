"use client";

import { useEffect, useState } from "react";
import { Plus, SlidersHorizontal, Upload, UtensilsCrossed } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatFCFA } from "@/lib/utils/format";

export default function ManagerMenuPage() {
  const {
    db,
    uploadDishImage,
    addMenuItem,
    updateMenuItem,
    toggleMenuItemAvailability,
    addCategory,
    addModifierOption,
  } = useInovResto();

  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceVal, setEditingPriceVal] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [tab, setTab] = useState<"dishes" | "modifiers">("dishes");
  const [dishName, setDishName] = useState("");
  const [dishDesc, setDishDesc] = useState("");
  const [dishPrice, setDishPrice] = useState("4500");
  const [dishCat, setDishCat] = useState(db.categories[0]?.id || "");
  const [dishPhoto, setDishPhoto] = useState("/images/menu/poulet-braise.jpg");
  const [newCatName, setNewCatName] = useState("");

  useEffect(() => {
    if (!dishCat && db.categories[0]?.id) {
      setDishCat(db.categories[0].id);
    }
  }, [db.categories, dishCat]);

  const DISH_PHOTO_PRESETS = [
    { label: "Poulet braisé", url: "/images/menu/poulet-braise.jpg" },
    { label: "Carpe braisée", url: "/images/menu/carpe-braisee.jpg" },
    { label: "Choukouya", url: "/images/menu/choukouya.jpg" },
    { label: "Kedjenou", url: "/images/menu/kedjenou.jpg" },
    { label: "Garba", url: "/images/menu/garba.jpg" },
    { label: "Alloco", url: "/images/menu/alloco-oeuf.jpg" },
    { label: "Attiéké", url: "/images/menu/attieke.jpg" },
    { label: "Bissap", url: "/images/menu/bissap.jpg" },
  ];

  const [modGroupId, setModGroupId] = useState(
    db.modifierGroups[2]?.id || db.modifierGroups[0]?.id || ""
  );
  const [modName, setModName] = useState("");
  const [modPrice, setModPrice] = useState("500");

  useEffect(() => {
    if (!modGroupId && db.modifierGroups[0]?.id) {
      setModGroupId(
        db.modifierGroups[2]?.id || db.modifierGroups[0].id
      );
    }
  }, [db.modifierGroups, modGroupId]);

  const handlePhotoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadingPhoto(true);
    const res = await uploadDishImage(file);
    setUploadingPhoto(false);
    if (res.error) {
      setUploadError(res.error);
    } else if (res.url) {
      setDishPhoto(res.url);
    }
  };

  const handleAddDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dishName.trim()) return;
    const targetCat = dishCat || db.categories[0]?.id;
    if (!targetCat) return;
    addMenuItem({
      categoryId: targetCat,
      name: dishName.trim(),
      description:
        dishDesc.trim() || "Spécialité préparée à la commande par notre cuisine.",
      priceFcfa: Math.max(0, Number(dishPrice) || 0),
      imageUrl: dishPhoto,
      prepMinutes: 15,
      isAvailable: true,
      autoDisableOnOutOfStock: true,
      modifierGroupIds: db.modifierGroups.map((g) => g.id),
    });
    setDishName("");
    setDishDesc("");
    setDishPrice("4500");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">
            Gestion du Menu & Personnalisations
          </h1>
          <p className="text-xs text-ink-500">
            Ajoutez vos plats, prix en FCFA, catégories, ajouts payants et retraits.
          </p>
        </div>

        <div className="pill-nav p-1">
          <button
            type="button"
            onClick={() => setTab("dishes")}
            className={
              tab === "dishes"
                ? "rounded-full bg-gradient-to-r from-flame-600 to-flame-500 text-white px-4 py-1.5 text-xs font-bold shadow-sm transition-all"
                : "rounded-full px-4 py-1.5 text-xs font-semibold text-ink-600 hover:text-flame-700 transition-all"
            }
          >
            Plats ({db.menuItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("modifiers")}
            className={
              tab === "modifiers"
                ? "rounded-full bg-gradient-to-r from-flame-600 to-flame-500 text-white px-4 py-1.5 text-xs font-bold shadow-sm transition-all"
                : "rounded-full px-4 py-1.5 text-xs font-semibold text-ink-600 hover:text-flame-700 transition-all"
            }
          >
            Ajouts & Retraits
          </button>
        </div>
      </div>

      {tab === "dishes" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Formulaire ajout plat & catégorie */}
          <div className="space-y-4">
            <form
              onSubmit={handleAddDish}
              className="card-surface p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <span className="h-8 w-8 rounded-xl bg-flame-50 text-flame-600 flex items-center justify-center">
                  <UtensilsCrossed className="h-4 w-4" />
                </span>
                <h2 className="font-extrabold text-ink-900">Nouveau plat</h2>
              </div>
              <input
                type="text"
                required
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                placeholder="Nom du plat (ex: Placali Sauce Graine)"
                className="input-field"
              />
              <textarea
                rows={2}
                value={dishDesc}
                onChange={(e) => setDishDesc(e.target.value)}
                placeholder="Description courte..."
                className="input-field resize-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  required
                  min={0}
                  step={100}
                  value={dishPrice}
                  onChange={(e) => setDishPrice(e.target.value)}
                  placeholder="Prix FCFA"
                  className="input-field"
                />
                <select
                  value={dishCat}
                  onChange={(e) => setDishCat(e.target.value)}
                  className="input-field"
                >
                  {db.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-ink-500">
                    Photo du plat
                  </p>
                  <label className="inline-flex items-center gap-1 rounded-full bg-brand-50 border border-brand-200 px-2.5 py-1 text-[11px] font-bold text-brand-800 hover:bg-brand-100 cursor-pointer transition">
                    <Upload className="h-3 w-3" />
                    {uploadingPhoto ? "Envoi..." : "Importer photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
                {uploadError && (
                  <p className="text-[11px] font-bold text-[#DC2626]">
                    {uploadError}
                  </p>
                )}
                <div className="grid grid-cols-4 gap-1.5">
                  {DISH_PHOTO_PRESETS.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => setDishPhoto(p.url)}
                      title={p.label}
                      className={
                        dishPhoto === p.url
                          ? "relative h-12 rounded-xl overflow-hidden ring-2 ring-flame-500 ring-offset-1 transition"
                          : "relative h-12 rounded-xl overflow-hidden opacity-75 hover:opacity-100 transition"
                      }
                    >
                      <img
                        src={p.url}
                        alt={p.label}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
              <button type="submit" className="btn-flame w-full text-sm shadow-flame-glow">
                <Plus className="h-4 w-4" />
                Ajouter au menu
              </button>
            </form>

            <div className="card-surface p-5 space-y-3">
              <h3 className="font-bold text-sm text-ink-900">
                Ajouter une catégorie
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Ex : Desserts, Cocktails..."
                  className="input-field"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCatName.trim()) return;
                    addCategory(newCatName);
                    setNewCatName("");
                  }}
                  className="btn-primary shrink-0 px-4"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Liste des plats */}
          <div className="lg:col-span-2 card-surface p-5 space-y-4">
            <h2 className="font-bold text-ink-900">
              Carte active ({db.menuItems.filter((m) => m.isAvailable).length}{" "}
              disponibles / {db.menuItems.length})
            </h2>
            <div className="space-y-2.5">
              {db.menuItems.map((dish) => {
                const cat = db.categories.find((c) => c.id === dish.categoryId);
                return (
                  <div
                    key={dish.id}
                    className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-flame-200 hover:shadow-sm p-3.5 flex items-center justify-between gap-3 transition-all duration-150"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={dish.imageUrl}
                        alt={dish.name}
                        width={56}
                        height={56}
                        loading="lazy"
                        decoding="async"
                        className="h-14 w-14 rounded-2xl object-cover shrink-0 bg-brand-900"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-ink-900 truncate">
                          {dish.name}
                        </p>
                        <p className="text-xs text-ink-500 flex items-center gap-1.5 flex-wrap">
                          <span>{cat?.name} ·</span>
                          {editingPriceId === dish.id ? (
                            <span className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                step={100}
                                value={editingPriceVal}
                                onChange={(e) =>
                                  setEditingPriceVal(e.target.value)
                                }
                                className="w-24 rounded-lg border border-brand-600 bg-white px-2 py-0.5 text-xs font-bold text-ink-900"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  updateMenuItem(dish.id, {
                                    priceFcfa: Math.max(
                                      0,
                                      Number(editingPriceVal) || 0
                                    ),
                                  });
                                  setEditingPriceId(null);
                                }}
                                className="rounded-lg bg-brand-700 text-white px-2 py-0.5 text-[11px] font-bold"
                              >
                                OK
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPriceId(dish.id);
                                setEditingPriceVal(String(dish.priceFcfa));
                              }}
                              className="font-extrabold text-flame-700 data-num hover:underline"
                              title="Cliquer pour modifier le prix"
                            >
                              {formatFCFA(dish.priceFcfa)} ✎
                            </button>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge
                        label={dish.isAvailable ? "Disponible" : "Épuisé"}
                        bg={
                          dish.isAvailable ? "bg-[#E6F6EC]" : "bg-[#FEECEB]"
                        }
                        text={
                          dish.isAvailable
                            ? "text-[#15803D]"
                            : "text-[#DC2626]"
                        }
                        dot={
                          dish.isAvailable ? "bg-[#16A34A]" : "bg-[#EF4444]"
                        }
                      />
                      <button
                        type="button"
                        onClick={() =>
                          toggleMenuItemAvailability(dish.id, !dish.isAvailable)
                        }
                        className="btn-secondary py-1.5 px-3 text-xs min-h-[36px]"
                      >
                        {dish.isAvailable ? "Masquer" : "Réactiver"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <div className="card-surface p-5 space-y-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-brand-700" />
              <h2 className="font-bold text-ink-900">
                Nouvelle option d&apos;ajout / retrait
              </h2>
            </div>
            <select
              value={modGroupId}
              onChange={(e) => setModGroupId(e.target.value)}
              className="input-field"
            >
              {db.modifierGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={modName}
              onChange={(e) => setModName(e.target.value)}
              placeholder="Ex : Avocat frais, Sans ail..."
              className="input-field"
            />
            <input
              type="number"
              min={0}
              step={100}
              value={modPrice}
              onChange={(e) => setModPrice(e.target.value)}
              placeholder="Supplément FCFA (0 si gratuit)"
              className="input-field"
            />
            <button
              type="button"
              onClick={() => {
                if (!modName.trim()) return;
                addModifierOption(modGroupId, modName, Number(modPrice) || 0);
                setModName("");
              }}
              className="btn-flame w-full text-sm shadow-flame-glow"
            >
              <Plus className="h-4 w-4" />
              Ajouter l&apos;option
            </button>
          </div>

          <div className="lg:col-span-2 space-y-4">
            {db.modifierGroups.map((group) => (
              <div key={group.id} className="card-surface p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-ink-900">{group.name}</h3>
                  <span className="text-xs font-semibold text-ink-500">
                    {group.options.length} options
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.options.map((opt) => (
                    <span
                      key={opt.id}
                      className="rounded-full border border-[#ECEEED] bg-[#FAFBFB] px-3.5 py-1.5 text-xs font-semibold text-ink-900"
                    >
                      {opt.name}
                      {opt.priceDeltaFcfa > 0 && (
                        <strong className="ml-1.5 text-brand-700">
                          +{formatFCFA(opt.priceDeltaFcfa)}
                        </strong>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
