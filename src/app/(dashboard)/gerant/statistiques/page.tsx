"use client";

import {
  Award,
  Banknote,
  Clock,
  Flame,
  MessageSquareHeart,
  ShoppingBag,
  Sparkles,
  Star,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { formatFCFA, formatTime } from "@/lib/utils/format";

export default function ManagerStatsPage() {
  const { db } = useInovResto();

  const validOrders = db.orders.filter(
    (o) => o.status !== "refused" && o.status !== "cancelled"
  );
  const totalRevenue = validOrders.reduce((s, o) => s + o.subtotalFcfa, 0);
  const avgBasket =
    validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;

  // Temps moyen de service (validation -> servi)
  const servedOrders = validOrders.filter((o) => o.validatedAt && o.servedAt);
  const avgServiceMins =
    servedOrders.length > 0
      ? Math.round(
          servedOrders.reduce(
            (s, o) =>
              s +
              (new Date(o.servedAt!).getTime() -
                new Date(o.validatedAt!).getTime()) /
                60000,
            0
          ) / servedOrders.length
        )
      : 0;

  // Plats les plus vendus
  const dishStats = new Map<
    string,
    { name: string; qty: number; revenue: number }
  >();
  const modStats = new Map<string, { name: string; count: number }>();

  for (const ord of validOrders) {
    for (const item of ord.items) {
      const cur = dishStats.get(item.menuItemId) || {
        name: item.itemName,
        qty: 0,
        revenue: 0,
      };
      cur.qty += item.quantity;
      cur.revenue += item.lineTotalFcfa;
      dishStats.set(item.menuItemId, cur);

      for (const m of item.modifiers) {
        const mc = modStats.get(m.modifierOptionId) || {
          name: m.name,
          count: 0,
        };
        mc.count += item.quantity;
        modStats.set(m.modifierOptionId, mc);
      }
    }
  }

  const topDishes = Array.from(dishStats.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 6);
  const topMods = Array.from(modStats.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Avis clients (Restaurant & Serveurs)
  const reviews = db.reviews || [];
  const avgRestaurantRating =
    reviews.length > 0
      ? Number(
          (
            reviews.reduce((s, r) => s + r.restaurantRating, 0) / reviews.length
          ).toFixed(1)
        )
      : 0;
  const speedRated = reviews.filter((r) => typeof r.serviceSpeedRating === "number");
  const avgSpeedRating =
    speedRated.length > 0
      ? Number(
          (
            speedRated.reduce((s, r) => s + (r.serviceSpeedRating || 0), 0) /
            speedRated.length
          ).toFixed(1)
        )
      : 0;
  const ambianceRated = reviews.filter((r) => typeof r.ambianceRating === "number");
  const avgAmbianceRating =
    ambianceRated.length > 0
      ? Number(
          (
            ambianceRated.reduce((s, r) => s + (r.ambianceRating || 0), 0) /
            ambianceRated.length
          ).toFixed(1)
        )
      : 0;

  // Performances & notes par serveur
  const waiterPerf = db.staff
    .filter((s) => s.role === "waiter")
    .map((w) => {
      const handled = validOrders.filter(
        (o) => o.validatedByStaffId === w.id || o.servedByStaffId === w.id
      );
      const ca = handled.reduce((s, o) => s + o.subtotalFcfa, 0);
      const waiterReviews = reviews.filter(
        (r) =>
          (r.waiterStaffId === w.id || r.waiterName === w.firstName) &&
          typeof r.waiterRating === "number"
      );
      const avgRating =
        waiterReviews.length > 0
          ? Number(
              (
                waiterReviews.reduce((s, r) => s + (r.waiterRating || 0), 0) /
                waiterReviews.length
              ).toFixed(1)
            )
          : null;
      const topTag = waiterReviews.flatMap((r) => r.waiterTags)[0];
      return {
        waiter: w,
        ordersCount: handled.length,
        ca,
        avgRating,
        reviewsCount: waiterReviews.length,
        topTag,
      };
    })
    .sort((a, b) => b.ca - a.ca);

  // Heures de pointe (distribution horaire)
  const peakHours = [
    { hour: "12h", pct: 45 },
    { hour: "13h", pct: 82 },
    { hour: "14h", pct: 68 },
    { hour: "18h", pct: 40 },
    { hour: "19h", pct: 76 },
    { hour: "20h", pct: 95 },
    { hour: "21h", pct: 88 },
    { hour: "22h", pct: 55 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900">
          Statistiques & Performances
        </h1>
        <p className="text-xs text-ink-500">
          Analyse des ventes, ajouts les plus demandés, heures de pointe et performances d&apos;équipe.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-interactive p-5 flex items-center gap-3.5 animate-fade-up stagger-1">
          <div className="h-11 w-11 rounded-full bg-flame-50 text-flame-600 flex items-center justify-center shrink-0">
            <Banknote className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-500 truncate">
              CA du jour
            </p>
            <p className="text-xl font-black text-ink-900 mt-0.5 truncate">
              <AnimatedCounter value={totalRevenue} isCurrency />
            </p>
          </div>
        </div>
        <div className="card-interactive p-5 flex items-center gap-3.5 animate-fade-up stagger-2">
          <div className="h-11 w-11 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-500 truncate">
              Panier moyen
            </p>
            <p className="text-xl font-black text-brand-800 mt-0.5 truncate">
              <AnimatedCounter value={avgBasket} isCurrency />
            </p>
          </div>
        </div>
        <div className="card-interactive p-5 flex items-center gap-3.5 animate-fade-up stagger-3">
          <div className="h-11 w-11 rounded-full bg-flame-50 text-flame-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-500 truncate">
              Commandes validées
            </p>
            <p className="text-xl font-black text-ink-900 mt-0.5">
              <AnimatedCounter value={validOrders.length} />
            </p>
          </div>
        </div>
        <div className="card-interactive p-5 flex items-center gap-3.5 animate-fade-up stagger-4">
          <div className="h-11 w-11 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-500 truncate">
              Temps moyen service
            </p>
            <p className="text-xl font-black text-ink-900 mt-0.5">
              <AnimatedCounter value={avgServiceMins} suffix=" min" />
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top plats */}
        <div className="card-surface p-6 space-y-4 animate-fade-up stagger-1">
          <h2 className="font-extrabold text-ink-900 flex items-center gap-2">
            <span className="h-8 w-8 rounded-xl bg-flame-50 text-flame-600 flex items-center justify-center">
              <Flame className="h-4 w-4" />
            </span>
            Plats & boissons les plus vendus
          </h2>
          <div className="space-y-3">
            {topDishes.map((d, idx) => (
              <div
                key={d.name}
                className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAFBFB] hover:bg-white hover:border-flame-200 border border-[#ECEEED] p-3.5 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={
                      idx === 0
                        ? "h-7 w-7 rounded-full bg-gradient-to-br from-flame-600 to-flame-500 text-white font-extrabold text-xs data-num flex items-center justify-center shadow-sm"
                        : "h-7 w-7 rounded-full bg-brand-50 text-brand-800 font-extrabold text-xs data-num flex items-center justify-center"
                    }
                  >
                    #{idx + 1}
                  </span>
                  <div>
                    <p className="font-bold text-sm text-ink-900">{d.name}</p>
                    <p className="text-xs text-ink-500">
                      <span className="data-num">{d.qty}</span> vendu
                      {d.qty > 1 ? "s" : ""}
                    </p>
                  </div>
                </div>
                <span className="font-extrabold text-sm text-brand-800 data-num">
                  {formatFCFA(d.revenue)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Ajouts & Personnalisations les plus demandés */}
        <div className="card-surface p-6 space-y-4 animate-fade-up stagger-2">
          <h2 className="font-extrabold text-ink-900 flex items-center gap-2">
            <span className="h-8 w-8 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </span>
            Ajouts & préférences les plus demandés
          </h2>
          <div className="space-y-3">
            {topMods.map((m) => (
              <div key={m.name} className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-ink-900">{m.name}</span>
                  <span className="text-flame-700 data-num">{m.count}×</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#ECEEED] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-flame-600 to-flame-400 transition-all duration-500"
                    style={{
                      width: `${Math.min(100, (m.count / Math.max(1, topMods[0]?.count || 1)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Heures de pointe */}
        <div className="card-surface p-6 space-y-4 animate-fade-up stagger-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-ink-900">Heures de pointe</h2>
            <span className="rounded-full bg-flame-50 text-flame-700 px-3 py-1 text-[11px] font-bold">
              Pic à 20h (95%)
            </span>
          </div>
          <div className="grid grid-cols-8 gap-2.5 items-end h-44 pt-4">
            {peakHours.map((slot) => (
              <div
                key={slot.hour}
                className="group flex flex-col items-center gap-2 h-full justify-end"
              >
                <span className="text-[10px] font-bold text-ink-400 data-num opacity-0 group-hover:opacity-100 transition-opacity">
                  {slot.pct}%
                </span>
                <div
                  className={
                    slot.pct >= 80
                      ? "w-full rounded-t-xl bg-gradient-to-t from-flame-600 to-flame-400 shadow-sm transition-all duration-300 group-hover:brightness-110"
                      : "w-full rounded-t-xl bg-brand-700/85 hover:bg-brand-700 transition-all duration-300"
                  }
                  style={{ height: `${slot.pct}%` }}
                />
                <span className="text-[11px] font-bold text-ink-500 data-num">
                  {slot.hour}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Performances serveurs */}
        <div className="card-surface p-6 space-y-4 animate-fade-up stagger-4">
          <h2 className="font-extrabold text-ink-900 flex items-center gap-2">
            <span className="h-8 w-8 rounded-xl bg-flame-50 text-flame-600 flex items-center justify-center">
              <Award className="h-4 w-4" />
            </span>
            Performances par serveur
          </h2>
          <div className="space-y-3">
            {waiterPerf.map((row, idx) => (
              <div
                key={row.waiter.id}
                className="rounded-2xl bg-[#FAFBFB] hover:bg-white hover:border-flame-200 border border-[#ECEEED] p-4 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={
                      idx === 0
                        ? "h-9 w-9 rounded-full bg-gradient-to-br from-flame-600 to-flame-500 text-white font-extrabold text-xs flex items-center justify-center shadow-sm"
                        : "h-9 w-9 rounded-full bg-brand-700 text-white font-extrabold text-xs flex items-center justify-center"
                    }
                  >
                    {row.waiter.firstName[0]}
                    {row.waiter.lastName[0]}
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-sm text-ink-900">
                        {row.waiter.firstName} {row.waiter.lastName}
                      </p>
                      {row.avgRating !== null && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-extrabold text-amber-700 data-num">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          {row.avgRating} ({row.reviewsCount})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-500">
                      <span className="data-num">{row.ordersCount}</span>{" "}
                      commande{row.ordersCount > 1 ? "s" : ""} gérée
                      {row.ordersCount > 1 ? "s" : ""}
                      {row.topTag ? ` · ${row.topTag}` : ""}
                    </p>
                  </div>
                </div>
                <span className="font-extrabold text-brand-800 data-num">
                  {formatFCFA(row.ca)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Satisfaction & Avis clients (Serveurs & Restaurant) */}
      <section id="avis" className="space-y-4">
        <div className="card-insight p-6 grid grid-cols-1 md:grid-cols-3 gap-5 items-center animate-fade-up">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-flame-200 flex items-center gap-1.5">
              <MessageSquareHeart className="h-4 w-4" />
              Satisfaction clients
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black data-num">
                {reviews.length > 0 ? avgRestaurantRating.toFixed(1) : "—"}
              </span>
              <span className="text-sm font-bold text-white/70">/ 5</span>
              <div className="flex items-center gap-0.5 ml-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={
                      n <= Math.round(avgRestaurantRating)
                        ? "h-4 w-4 fill-amber-400 text-amber-400"
                        : "h-4 w-4 text-white/25"
                    }
                  />
                ))}
              </div>
            </div>
            <p className="text-xs text-white/75">
              Basé sur <strong className="data-num">{reviews.length}</strong>{" "}
              avis vérifié{reviews.length > 1 ? "s" : ""} après paiement
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-white/15 text-flame-300 flex items-center justify-center">
                <Zap className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-white/75">Rapidité du service</p>
                <p className="text-lg font-extrabold data-num">
                  {avgSpeedRating > 0 ? `${avgSpeedRating} / 5` : "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-white/15 text-emerald-300 flex items-center justify-center">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-white/75">Cadre & accueil agréable</p>
                <p className="text-lg font-extrabold data-num">
                  {avgAmbianceRating > 0 ? `${avgAmbianceRating} / 5` : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="card-surface p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-extrabold text-ink-900">
                Avis clients récents ({reviews.length})
              </h2>
              <p className="text-xs text-ink-500">
                Notes attribuées après règlement sur la politesse des serveurs, la rapidité et le cadre.
              </p>
            </div>
          </div>

          {reviews.length === 0 ? (
            <p className="text-sm text-ink-500 py-4 text-center">
              Aucun avis client enregistré pour le moment. Les notes apparaîtront ici dès qu&apos;un client évaluera son repas après paiement.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-flame-200 p-4 space-y-3 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-sm text-ink-900">
                        {rev.tableLabel}
                        {rev.waiterName ? (
                          <span className="text-ink-500 font-semibold">
                            {" "}
                            · Servi par {rev.waiterName}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[11px] text-ink-400 data-num">
                        {formatTime(rev.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-extrabold text-amber-800 data-num shrink-0">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                      Resto {rev.restaurantRating}/5
                    </div>
                  </div>

                  {rev.waiterRating ? (
                    <div className="flex items-center flex-wrap gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-flame-50 border border-flame-200 px-2.5 py-0.5 font-extrabold text-flame-700 data-num">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        Serveur {rev.waiterRating}/5
                      </span>
                      {rev.waiterTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-white border border-[#E2E7E5] px-2.5 py-0.5 text-[11px] font-semibold text-ink-700"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {rev.restaurantTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {rev.restaurantTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-brand-50 text-brand-800 px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {rev.comment && (
                    <p className="text-xs text-ink-700 italic bg-white rounded-xl border border-[#EEF1EF] px-3 py-2">
                      « {rev.comment} »
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
