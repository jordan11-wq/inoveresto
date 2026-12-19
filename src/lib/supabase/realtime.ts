"use client";

import { useEffect } from "react";
import { createSupabaseBrowserClient } from "./client";
import { playAlert, type AlertTone } from "../utils/sound";

interface RealtimeSubscriptionOptions {
  restaurantId: string;
  enabled: boolean;
  onChange: () => void;
  soundEnabled?: boolean;
}

/**
 * S'abonne en temps réel aux changements PostgreSQL scopés à un seul restaurant_id
 * (commandes, paiements, disponibilités plats, stock) avec resynchronisation automatique
 * lors du retour de connexion 3G ou réveil du smartphone.
 */
export function useSupabaseRestaurantRealtime({
  restaurantId,
  enabled,
  onChange,
  soundEnabled = true,
}: RealtimeSubscriptionOptions) {
  useEffect(() => {
    if (!enabled || !restaurantId) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const trigger = (tone?: AlertTone) => {
      onChange();
      if (tone) playAlert(tone, soundEnabled);
    };

    const channel = supabase
      .channel(`restaurant-live:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        (payload) => {
          const newStatus = (payload.new as { status?: string } | null)?.status;
          if (payload.eventType === "INSERT") {
            trigger("new_order");
          } else if (newStatus === "ready") {
            trigger("ready");
          } else {
            trigger();
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payments",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        (payload) => {
          trigger(payload.eventType === "INSERT" ? "payment" : undefined);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "menu_items",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => trigger()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bills",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => trigger()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "customer_reviews",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => trigger("success")
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "restaurant_tables",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => trigger()
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "stock_items",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => trigger()
      )
      .subscribe();

    const handleReconnect = () => onChange();
    window.addEventListener("online", handleReconnect);
    document.addEventListener("visibilitychange", handleReconnect);

    return () => {
      window.removeEventListener("online", handleReconnect);
      document.removeEventListener("visibilitychange", handleReconnect);
      supabase.removeChannel(channel);
    };
  }, [restaurantId, enabled, onChange, soundEnabled]);
}
