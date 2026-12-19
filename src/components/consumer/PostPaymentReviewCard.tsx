"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Heart,
  Send,
  Sparkles,
  Star,
  Store,
  UserCheck,
  Zap,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import {
  RESTAURANT_REVIEW_TAGS,
  STAR_RATING_LABELS,
  WAITER_REVIEW_TAGS,
} from "@/lib/domain/constants";
import { cn } from "@/lib/utils/cn";

interface PostPaymentReviewCardProps {
  billId: string;
  tableId: string;
  waiterStaffId?: string;
  waiterName?: string;
  restaurantName: string;
}

function StarPicker({
  value,
  onChange,
  size = "lg",
  labelPrefix,
}: {
  value: number;
  onChange: (n: number) => void;
  size?: "sm" | "lg";
  labelPrefix: string;
}) {
  const [hovered, setHovered] = useState(0);
  const activeVal = hovered || value;

  return (
    <div className="flex items-center gap-1.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= activeVal;
        return (
          <button
            key={star}
            type="button"
            aria-label={`${labelPrefix} : ${star} étoile${star > 1 ? "s" : ""}`}
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            onClick={() => onChange(star)}
            className={cn(
              "rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame-400 active:scale-90",
              size === "lg" ? "p-1.5 hover:scale-110" : "p-0.5 hover:scale-110"
            )}
          >
            <Star
              className={cn(
                "transition-colors duration-150",
                size === "lg" ? "h-8 w-8" : "h-5 w-5",
                filled
                  ? "fill-amber-400 text-amber-500 drop-shadow-sm"
                  : "fill-transparent text-[#D1D8D5] hover:text-amber-300"
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

export function PostPaymentReviewCard({
  billId,
  tableId,
  waiterStaffId,
  waiterName,
  restaurantName,
}: PostPaymentReviewCardProps) {
  const { db, submitReview } = useInovResto();

  const existingReview = (db.reviews || []).find((r) => r.billId === billId);

  const [waiterRating, setWaiterRating] = useState<number>(0);
  const [waiterTags, setWaiterTags] = useState<string[]>([]);
  const [restaurantRating, setRestaurantRating] = useState<number>(0);
  const [serviceSpeedRating, setServiceSpeedRating] = useState<number>(0);
  const [ambianceRating, setAmbianceRating] = useState<number>(0);
  const [restaurantTags, setRestaurantTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleTag = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    tag: string
  ) => {
    setter(list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (restaurantRating < 1) {
      setErrorMsg("Choisissez au moins une note en étoiles pour le restaurant.");
      return;
    }

    const res = submitReview({
      billId,
      tableId,
      waiterStaffId,
      waiterName,
      waiterRating: waiterRating > 0 ? waiterRating : undefined,
      waiterTags,
      restaurantRating,
      serviceSpeedRating:
        serviceSpeedRating > 0 ? serviceSpeedRating : undefined,
      ambianceRating: ambianceRating > 0 ? ambianceRating : undefined,
      restaurantTags,
      comment,
    });

    if (!res.ok) {
      setErrorMsg(res.error || "Impossible d'envoyer votre avis.");
    }
  };

  // État 1 : Avis déjà envoyé — Carte de remerciement chaleureuse
  if (existingReview) {
    return (
      <div className="card-insight p-6 text-left space-y-4 animate-scale-in">
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 rounded-2xl bg-white/15 text-amber-300 flex items-center justify-center shrink-0">
            <Heart className="h-6 w-6 fill-amber-300" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-flame-200">
              Avis enregistré · Merci !
            </p>
            <h3 className="text-lg font-extrabold leading-tight">
              {existingReview.waiterName
                ? `${existingReview.waiterName} et ${restaurantName} vous remercient`
                : `L'équipe de ${restaurantName} vous remercie`}
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {existingReview.waiterRating ? (
            <div className="rounded-2xl bg-white/10 p-3.5 space-y-1">
              <p className="text-[11px] font-semibold text-white/75">
                Serveur · {existingReview.waiterName || "Équipe"}
              </p>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={cn(
                      "h-4 w-4",
                      n <= (existingReview.waiterRating || 0)
                        ? "fill-amber-400 text-amber-400"
                        : "text-white/25"
                    )}
                  />
                ))}
                <span className="ml-1 text-xs font-extrabold data-num">
                  {existingReview.waiterRating}/5
                </span>
              </div>
              {existingReview.waiterTags.length > 0 && (
                <p className="text-[11px] text-emerald-200 pt-0.5">
                  {existingReview.waiterTags.join(" · ")}
                </p>
              )}
            </div>
          ) : null}

          <div className="rounded-2xl bg-white/10 p-3.5 space-y-1">
            <p className="text-[11px] font-semibold text-white/75">
              Restaurant · {restaurantName}
            </p>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={cn(
                    "h-4 w-4",
                    n <= existingReview.restaurantRating
                      ? "fill-amber-400 text-amber-400"
                      : "text-white/25"
                  )}
                />
              ))}
              <span className="ml-1 text-xs font-extrabold data-num">
                {existingReview.restaurantRating}/5
              </span>
            </div>
            {existingReview.restaurantTags.length > 0 && (
              <p className="text-[11px] text-flame-200 pt-0.5">
                {existingReview.restaurantTags.join(" · ")}
              </p>
            )}
          </div>
        </div>

        {existingReview.comment && (
          <p className="rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs italic text-white/90">
            « {existingReview.comment} »
          </p>
        )}

        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Transmis en direct au gérant pour améliorer votre prochain passage
        </div>
      </div>
    );
  }

  // État 2 : Formulaire de notation rapide après paiement
  return (
    <form
      onSubmit={handleSubmit}
      className="card-surface p-5 sm:p-6 text-left space-y-5 animate-fade-up stagger-1"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-flame-50 border border-flame-200 px-3 py-1 text-[11px] font-extrabold text-flame-700">
            <Sparkles className="h-3 w-3" />
            Votre avis compte (10 sec)
          </span>
          <h3 className="text-lg font-extrabold text-ink-900 mt-2">
            Comment s&apos;est passé votre service ?
          </h3>
          <p className="text-xs text-ink-500">
            Notez la politesse de votre serveur et votre expérience au restaurant.
          </p>
        </div>
      </div>

      {/* Bloc 1 : Notation du serveur */}
      {waiterName && (
        <div className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-full bg-gradient-to-br from-flame-600 to-flame-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-sm">
                <UserCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="font-extrabold text-sm text-ink-900">
                  Votre serveur : {waiterName}
                </p>
                <p className="text-[11px] text-ink-500">
                  Politesse, sourire et qualité de l&apos;accueil
                </p>
              </div>
            </div>
            {waiterRating > 0 && (
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-700">
                {STAR_RATING_LABELS[waiterRating]}
              </span>
            )}
          </div>

          <StarPicker
            value={waiterRating}
            onChange={setWaiterRating}
            labelPrefix={`Note du serveur ${waiterName}`}
          />

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {WAITER_REVIEW_TAGS.map((tag) => {
              const selected = waiterTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(waiterTags, setWaiterTags, tag)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-bold border transition-all duration-150 active:scale-95",
                    selected
                      ? "bg-gradient-to-r from-flame-600 to-flame-500 text-white border-flame-600 shadow-sm"
                      : "bg-white text-ink-700 border-[#E2E7E5] hover:border-flame-200 hover:text-flame-700"
                  )}
                >
                  {selected ? `✓ ${tag}` : `+ ${tag}`}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bloc 2 : Notation du restaurant */}
      <div className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-full bg-brand-700 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Store className="h-4 w-4" />
            </span>
            <div>
              <p className="font-extrabold text-sm text-ink-900">
                Le restaurant · {restaurantName}
              </p>
              <p className="text-[11px] text-ink-500">
                Service, rapidité et ambiance globale
              </p>
            </div>
          </div>
          {restaurantRating > 0 && (
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-700">
              {STAR_RATING_LABELS[restaurantRating]}
            </span>
          )}
        </div>

        <StarPicker
          value={restaurantRating}
          onChange={setRestaurantRating}
          labelPrefix={`Note du restaurant ${restaurantName}`}
        />

        {/* Sous-critères rapides : Rapidité & Cadre agréable */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-xl bg-white border border-[#ECEEED] px-3 py-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-ink-700 flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-flame-500" />
              Rapidité
            </span>
            <StarPicker
              value={serviceSpeedRating}
              onChange={setServiceSpeedRating}
              size="sm"
              labelPrefix="Rapidité du service"
            />
          </div>
          <div className="rounded-xl bg-white border border-[#ECEEED] px-3 py-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-ink-700 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-brand-600" />
              Agréable
            </span>
            <StarPicker
              value={ambianceRating}
              onChange={setAmbianceRating}
              size="sm"
              labelPrefix="Cadre agréable"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {RESTAURANT_REVIEW_TAGS.map((tag) => {
            const selected = restaurantTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  toggleTag(restaurantTags, setRestaurantTags, tag)
                }
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-bold border transition-all duration-150 active:scale-95",
                  selected
                    ? "bg-brand-700 text-white border-brand-700 shadow-sm"
                    : "bg-white text-ink-700 border-[#E2E7E5] hover:border-brand-200 hover:text-brand-800"
                )}
              >
                {selected ? `✓ ${tag}` : `+ ${tag}`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Commentaire optionnel */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-ink-700 block">
          Un commentaire ? <span className="font-normal text-ink-400">(optionnel)</span>
        </label>
        <textarea
          rows={2}
          maxLength={400}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Ex : Serveur très poli, plats servis chauds et rapidement..."
          className="input-field resize-none bg-white"
        />
      </div>

      {errorMsg && (
        <p className="text-xs font-bold text-[#DC2626]">{errorMsg}</p>
      )}

      <button
        type="submit"
        className="btn-flame w-full text-sm shadow-flame-glow"
      >
        <Send className="h-4 w-4" />
        Envoyer mon avis
      </button>
    </form>
  );
}
