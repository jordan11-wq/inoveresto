"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Bill,
  CartDraftItem,
  CustomerReview,
  MenuCategory,
  MenuItem,
  ModifierGroup,
  Order,
  OrderItem,
  Payment,
  PaymentMethod,
  PaymentMode,
  RestaurantTable,
  StaffMember,
  StaffRole,
  StockItem,
  StockUnit,
} from "../domain/types";
import { computeChangeDue, computeLineTotal } from "../domain/pricing";
import { canTransitionOrder } from "../domain/state-machine";
import { formatFCFA, generateId } from "../utils/format";
import { playAlert, type AlertTone } from "../utils/sound";
import { createSupabaseBrowserClient } from "../supabase/client";
import { isSupabaseConfigured } from "../supabase/config";
import { isUuid } from "../supabase/db-mapper";
import { useSupabaseRestaurantRealtime } from "../supabase/realtime";
import {
  fetchAuthenticatedRestaurantState,
  fetchConsumerSessionState,
  sbAddMenuItem,
  sbAddStockItem,
  sbPlaceWaiterProxyOrder,
  sbUpdateRestaurantSettings,
  uploadDishImageToSupabase,
} from "../supabase/live-sync";
import { createInitialSeed, type LocalDatabaseState } from "./mock-seed";

const STORAGE_KEY = "inov_resto_local_db_v1";
const CHANNEL_NAME = "inov_resto_live_sync_v1";

function extractConsumerQrToken(pathname: string | null): string | null {
  if (!pathname) return null;
  const match = pathname.match(/^\/r\/[^/]+\/t\/([^/]+)/);
  return match?.[1] || null;
}

interface StoreContextValue {
  db: LocalDatabaseState;
  hydrated: boolean;
  dataSource: "supabase" | "demo";
  refreshLiveData: () => Promise<void>;
  signOut: () => Promise<void>;
  uploadDishImage: (file: File) => Promise<{ url?: string; error?: string }>;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  activeStaff: StaffMember;
  setActiveStaffByRole: (role: StaffRole) => void;
  setActiveStaffId: (staffId: string) => void;

  // Actions Consommateur
  placeConsumerOrder: (params: {
    tableId: string;
    items: CartDraftItem[];
    consumerNote?: string;
    prepaidPayment?: {
      method: PaymentMethod;
      amountTenderedFcfa?: number;
    };
  }) => { ok: boolean; orderId?: string; billId?: string; error?: string };
  markConsumerReceived: (orderId: string) => void;
  declarePayment: (params: {
    billId: string;
    method: PaymentMethod;
    amountTenderedFcfa?: number;
  }) => { ok: boolean; paymentId?: string; error?: string };
  submitReview: (params: {
    billId: string;
    tableId: string;
    waiterStaffId?: string;
    waiterName?: string;
    waiterRating?: number;
    waiterTags?: string[];
    restaurantRating: number;
    serviceSpeedRating?: number;
    ambianceRating?: number;
    restaurantTags?: string[];
    comment?: string;
  }) => { ok: boolean; reviewId?: string; error?: string };

  // Actions Serveur
  placeWaiterProxyOrder: (params: {
    tableId: string;
    items: CartDraftItem[];
    waiterId: string;
    consumerNote?: string;
  }) => { ok: boolean; orderId?: string; error?: string };
  validateOrder: (orderId: string, staffId?: string) => void;
  refuseOrder: (orderId: string, reason: string, staffId?: string) => void;
  markOrderOnTheWay: (orderId: string, staffId?: string) => void;
  markOrderServed: (orderId: string, staffId?: string) => void;

  // Actions Cuisine
  startPreparingOrder: (orderId: string, staffId?: string) => void;
  markOrderReady: (orderId: string, staffId?: string) => void;
  toggleMenuItemAvailability: (
    menuItemId: string,
    available: boolean,
    reason?: "manual_kitchen" | "auto_stock" | null
  ) => void;

  // Actions Caisse
  confirmPayment: (paymentId: string, staffId?: string) => void;
  markChangeHanded: (paymentId: string, staffId?: string) => void;
  rejectPayment: (paymentId: string, reason: string, staffId?: string) => void;
  collectBillManually: (params: {
    billId: string;
    method: PaymentMethod;
    amountTenderedFcfa?: number;
    staffId?: string;
  }) => void;
  markBillUnpaidClosed: (billId: string, note: string, staffId?: string) => void;

  // Actions Gérant / Propriétaire
  cancelOrder: (orderId: string, reason: string, staffId?: string) => void;
  updateRestaurantSettings: (patch: {
    name?: string;
    tagline?: string;
    address?: string;
    phone?: string;
    paymentMode?: PaymentMode;
    autoReportEnabled?: boolean;
    autoReportWhatsappPhone?: string;
    autoReportSendHour?: number;
    autoReportWindowStart?: string;
    autoReportWindowEnd?: string;
    lastAutoReportSentAt?: string;
  }) => void;
  addMenuItem: (item: Omit<MenuItem, "id" | "restaurantId" | "isArchived" | "sortOrder">) => void;
  updateMenuItem: (id: string, patch: Partial<MenuItem>) => void;
  addCategory: (name: string) => void;
  addModifierOption: (groupId: string, name: string, priceDeltaFcfa: number) => void;
  addTable: (params: { number: number; label: string; zone: string; capacity: number; assignedWaiterId?: string }) => void;
  updateTableWaiter: (tableId: string, waiterId?: string) => void;
  regenerateTableToken: (tableId: string) => void;
  addStaffMember: (
    member: Omit<StaffMember, "id" | "restaurantId" | "createdAt" | "isActive"> & {
      password?: string;
    }
  ) => void;
  toggleStaffActive: (staffId: string) => void;
  restockItem: (stockItemId: string, addQty: number, note?: string) => void;
  addStockItem: (params: { name: string; unit: StockUnit; currentQty: number; alertThreshold: number; unitCostFcfa: number }) => void;
  updateRecipe: (menuItemId: string, stockItemId: string, qtyRequired: number) => void;
  applyEveningInventory: (counts: Record<string, number>) => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function applyStockDeduction(
  state: LocalDatabaseState,
  order: Order,
  staffId?: string
): LocalDatabaseState {
  const nextStock = state.stockItems.map((s) => ({ ...s }));
  const nextMovements = [...state.stockMovements];
  const nextMenu = state.menuItems.map((m) => ({ ...m }));
  const nextAudit = [...state.auditLogs];

  for (const item of order.items) {
    const itemRecipes = state.recipes.filter((r) => r.menuItemId === item.menuItemId);
    for (const rec of itemRecipes) {
      const stock = nextStock.find((s) => s.id === rec.stockItemId);
      if (!stock) continue;
      const delta = -(rec.qtyRequired * item.quantity);
      stock.currentQty = Math.max(0, Number((stock.currentQty + delta).toFixed(3)));
      stock.updatedAt = new Date().toISOString();
      nextMovements.unshift({
        id: generateId("sm"),
        restaurantId: state.restaurant.id,
        stockItemId: stock.id,
        type: "sale_deduction",
        qtyDelta: delta,
        qtyAfter: stock.currentQty,
        orderId: order.id,
        note: `Déduction auto ${order.orderNumber} (${item.itemName} ×${item.quantity})`,
        createdByStaffId: staffId,
        createdAt: new Date().toISOString(),
      });
    }

    for (const mod of item.modifiers) {
      const modRecipes = state.recipes.filter(
        (r) => r.modifierOptionId === mod.modifierOptionId
      );
      for (const rec of modRecipes) {
        const stock = nextStock.find((s) => s.id === rec.stockItemId);
        if (!stock) continue;
        const delta = -(rec.qtyRequired * item.quantity);
        stock.currentQty = Math.max(0, Number((stock.currentQty + delta).toFixed(3)));
        stock.updatedAt = new Date().toISOString();
        nextMovements.unshift({
          id: generateId("sm"),
          restaurantId: state.restaurant.id,
          stockItemId: stock.id,
          type: "sale_deduction",
          qtyDelta: delta,
          qtyAfter: stock.currentQty,
          orderId: order.id,
          note: `Supplément ${mod.name} (${order.orderNumber})`,
          createdByStaffId: staffId,
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  // Rupture automatique : retire du menu consommateur tout plat dont un ingrédient est épuisé
  for (const dish of nextMenu) {
    if (!dish.autoDisableOnOutOfStock || !dish.isAvailable) continue;
    const dishRecipes = state.recipes.filter((r) => r.menuItemId === dish.id);
    const outOfStock = dishRecipes.some((rec) => {
      const st = nextStock.find((s) => s.id === rec.stockItemId);
      return st && st.currentQty < rec.qtyRequired;
    });
    if (outOfStock) {
      dish.isAvailable = false;
      dish.outOfStockReason = "auto_stock";
      nextAudit.unshift({
        id: generateId("aud"),
        restaurantId: state.restaurant.id,
        actorName: "Système Stock",
        actorRole: "system",
        entityType: "menu_item",
        entityId: dish.id,
        action: "auto_out_of_stock",
        summary: `${dish.name} retiré automatiquement du menu (rupture de stock)`,
        createdAt: new Date().toISOString(),
      });
    }
  }

  return {
    ...state,
    stockItems: nextStock,
    stockMovements: nextMovements,
    menuItems: nextMenu,
    auditLogs: nextAudit,
  };
}

function resolveBillWaiter(
  state: LocalDatabaseState,
  billId: string,
  tableId: string
): { waiterStaffId?: string; waiterName?: string } {
  const billOrders = state.orders.filter(
    (o) =>
      o.billId === billId &&
      o.status !== "refused" &&
      o.status !== "cancelled"
  );
  const servedOrd = billOrders.find((o) => o.servedByStaffId || o.servedByFirstName);
  if (servedOrd) {
    return {
      waiterStaffId: servedOrd.servedByStaffId,
      waiterName: servedOrd.servedByFirstName,
    };
  }
  const validatedOrd = billOrders.find(
    (o) => o.validatedByStaffId || o.validatedByFirstName
  );
  if (validatedOrd) {
    return {
      waiterStaffId: validatedOrd.validatedByStaffId,
      waiterName: validatedOrd.validatedByFirstName,
    };
  }
  const table = state.tables.find((t) => t.id === tableId);
  const assigned = state.staff.find((s) => s.id === table?.assignedWaiterId);
  if (assigned) {
    return { waiterStaffId: assigned.id, waiterName: assigned.firstName };
  }
  return {};
}

export function InovRestoProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [db, setDb] = useState<LocalDatabaseState>(() => createInitialSeed());
  const [hydrated, setHydrated] = useState(false);
  const [dataSource, setDataSource] = useState<"supabase" | "demo">("demo");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const dataSourceRef = useRef<"supabase" | "demo">("demo");
  dataSourceRef.current = dataSource;

  const qrTokenFromPath = extractConsumerQrToken(pathname);
  const isLiveConsumerQr =
    isSupabaseConfigured() && isUuid(qrTokenFromPath);
  const isDemoRoute =
    pathname?.startsWith("/demo") ||
    (Boolean(qrTokenFromPath) && !isUuid(qrTokenFromPath));

  const refreshLiveData = useCallback(async () => {
    if (!isSupabaseConfigured()) return;

    // Cas 1 : Consommateur QR sur une vraie table Supabase (UUID)
    if (isLiveConsumerQr && qrTokenFromPath) {
      const liveConsumer = await fetchConsumerSessionState(qrTokenFromPath);
      if (liveConsumer) {
        setDb(liveConsumer);
        setDataSource("supabase");
      }
      return;
    }

    // Cas 2 : Page démo explicite — ne pas écraser le bac à sable local
    if (isDemoRoute) {
      return;
    }

    // Cas 3 : Personnel / Gérant authentifié sur Supabase
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    const liveAuth = await fetchAuthenticatedRestaurantState(supabase);
    if (liveAuth) {
      setDb(liveAuth.state);
      setDataSource("supabase");
    } else {
      setDataSource("demo");
    }
  }, [isDemoRoute, isLiveConsumerQr, qrTokenFromPath]);

  const persistSupabase = useCallback(
    (task: (supabase: SupabaseClient) => Promise<void>) => {
      if (dataSourceRef.current !== "supabase" || !isSupabaseConfigured()) {
        return;
      }
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      task(supabase)
        .then(() => refreshLiveData())
        .catch((err) => {
          console.error("[InovResto Supabase Sync]", err);
        });
    },
    [refreshLiveData]
  );

  // Hydratation initiale : mode Démo local puis bascule automatique vers Supabase si connecté ou QR UUID
  useEffect(() => {
    let cancelled = false;

    const loadLocalDemo = () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as LocalDatabaseState;
          if (parsed && parsed.restaurant && Array.isArray(parsed.orders)) {
            const fallback = createInitialSeed();
            const migratedMenu = (parsed.menuItems || fallback.menuItems).map(
              (item) => {
                if (item.imageUrl?.startsWith("data:image/svg+xml")) {
                  const seedMatch = fallback.menuItems.find(
                    (f) => f.id === item.id
                  );
                  if (seedMatch) {
                    return { ...item, imageUrl: seedMatch.imageUrl };
                  }
                }
                return item;
              }
            );
            setDb({
              ...parsed,
              restaurant: {
                ...fallback.restaurant,
                ...parsed.restaurant,
              },
              menuItems: migratedMenu,
              reviews: Array.isArray(parsed.reviews)
                ? parsed.reviews
                : fallback.reviews,
            });
          }
        }
      } catch {
        // Fallback sur le seed initial
      }
    };

    const boot = async () => {
      if (isSupabaseConfigured() && !isDemoRoute) {
        if (isLiveConsumerQr && qrTokenFromPath) {
          const liveConsumer = await fetchConsumerSessionState(qrTokenFromPath);
          if (!cancelled && liveConsumer) {
            setDb(liveConsumer);
            setDataSource("supabase");
            setHydrated(true);
            return;
          }
        } else {
          const supabase = createSupabaseBrowserClient();
          if (supabase) {
            const liveAuth = await fetchAuthenticatedRestaurantState(supabase);
            if (!cancelled && liveAuth) {
              setDb(liveAuth.state);
              setDataSource("supabase");
              setHydrated(true);
              return;
            }
          }
        }
      }

      if (!cancelled) {
        loadLocalDemo();
        setDataSource("demo");
        setHydrated(true);
      }
    };

    boot();

    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      ch = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        if (
          dataSourceRef.current === "demo" &&
          event.data?.type === "SYNC_STATE" &&
          event.data?.payload
        ) {
          setDb(event.data.payload as LocalDatabaseState);
          if (event.data?.tone) {
            playAlert(event.data.tone as AlertTone, true);
          }
        }
      };
    }

    const supabase = isSupabaseConfigured()
      ? createSupabaseBrowserClient()
      : null;
    const authSub = supabase?.auth.onAuthStateChange((_event, session) => {
      if (session?.user && !isDemoRoute) {
        refreshLiveData();
      } else if (!session?.user && !isLiveConsumerQr) {
        setDataSource("demo");
      }
    });

    return () => {
      cancelled = true;
      ch?.close();
      authSub?.data.subscription.unsubscribe();
    };
  }, [isDemoRoute, isLiveConsumerQr, qrTokenFromPath, refreshLiveData]);

  // Synchronisation temps réel PostgreSQL (Serveur, Cuisine, Caisse, Gérant)
  useSupabaseRestaurantRealtime({
    restaurantId: db.restaurant.id,
    enabled: dataSource === "supabase" && !isLiveConsumerQr && isUuid(db.restaurant.id),
    onChange: () => {
      void refreshLiveData();
    },
    soundEnabled,
  });

  // Rafraîchissement temps réel léger pour le consommateur QR non authentifié (toutes les 4s)
  useEffect(() => {
    if (!isLiveConsumerQr || !qrTokenFromPath) return;
    const interval = setInterval(() => {
      void refreshLiveData();
    }, 4000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshLiveData();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isLiveConsumerQr, qrTokenFromPath, refreshLiveData]);

  const signOut = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => null);
    }
    await fetch("/auth/signout", {
      method: "POST",
      headers: { Accept: "application/json" },
    }).catch(() => null);
    setDataSource("demo");
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  }, []);

  const uploadDishImage = useCallback(
    async (file: File): Promise<{ url?: string; error?: string }> => {
      if (dataSourceRef.current === "supabase" && isSupabaseConfigured()) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          return uploadDishImageToSupabase(supabase, db.restaurant.id, file);
        }
      }
      // Mode démo local : aperçu instantané via Data URL compressée
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve({ url: typeof reader.result === "string" ? reader.result : undefined });
        reader.onerror = () => resolve({ error: "Impossible de lire l'image." });
        reader.readAsDataURL(file);
      });
    },
    [db.restaurant.id]
  );

  const commit = useCallback(
    (
      updater: (prev: LocalDatabaseState) => LocalDatabaseState,
      broadcastTone?: AlertTone
    ) => {
      setDb((prev) => {
        const next = updater(prev);
        if (dataSourceRef.current === "demo") {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          } catch {
            // Ignore quota errors
          }
          try {
            channelRef.current?.postMessage({
              type: "SYNC_STATE",
              payload: next,
              tone: broadcastTone,
            });
          } catch {
            // Ignore broadcast errors
          }
        }
        return next;
      });
      if (broadcastTone) {
        playAlert(broadcastTone, soundEnabled);
      }
    },
    [soundEnabled]
  );

  const activeStaff = useMemo(() => {
    return (
      db.staff.find((s) => s.id === db.activeStaffId) ||
      db.staff[0] || {
        id: "",
        restaurantId: db.restaurant.id,
        firstName: "Équipe",
        lastName: "",
        email: "",
        phone: "",
        role: "owner" as StaffRole,
        isActive: true,
        createdAt: "",
      }
    );
  }, [db.staff, db.activeStaffId, db.restaurant.id]);

  const setActiveStaffId = useCallback(
    (staffId: string) => {
      commit((prev) => ({ ...prev, activeStaffId: staffId }));
    },
    [commit]
  );

  const setActiveStaffByRole = useCallback(
    (role: StaffRole) => {
      commit((prev) => {
        const found = prev.staff.find((s) => s.role === role && s.isActive);
        return found ? { ...prev, activeStaffId: found.id } : prev;
      });
    },
    [commit]
  );

  const placeConsumerOrder: StoreContextValue["placeConsumerOrder"] = useCallback(
    ({ tableId, items, consumerNote, prepaidPayment }) => {
      if (items.length === 0) {
        return { ok: false, error: "Votre panier est vide." };
      }

      // Vérifie que tous les plats sont encore disponibles
      for (const draft of items) {
        const liveDish = db.menuItems.find((m) => m.id === draft.menuItem.id);
        if (!liveDish || !liveDish.isAvailable) {
          return {
            ok: false,
            error: `« ${draft.menuItem.name} » vient d'être marqué épuisé.`,
          };
        }
      }

      const orderId = generateId("ord");
      let createdBillId = "";

      commit((prev) => {
        const now = new Date().toISOString();
        const isPrepaid = prev.restaurant.paymentMode === "prepaid";
        const table = prev.tables.find((t) => t.id === tableId);

        const orderItems: OrderItem[] = items.map((draft) => {
          const liveDish =
            prev.menuItems.find((m) => m.id === draft.menuItem.id) ||
            draft.menuItem;
          const lineTotal = computeLineTotal(
            liveDish.priceFcfa,
            draft.selectedModifiers,
            draft.quantity
          );
          return {
            id: generateId("oi"),
            menuItemId: liveDish.id,
            itemName: liveDish.name,
            unitPriceFcfa: liveDish.priceFcfa,
            quantity: draft.quantity,
            lineTotalFcfa: lineTotal,
            itemNote: draft.note.trim() || undefined,
            modifiers: draft.selectedModifiers.map((m) => {
              const group = prev.modifierGroups.find((g) => g.id === m.groupId);
              return {
                id: generateId("oim"),
                modifierOptionId: m.id,
                name: m.name,
                type: group?.type || "addition",
                priceDeltaFcfa: m.priceDeltaFcfa,
              };
            }),
          };
        });

        const subtotalFcfa = orderItems.reduce(
          (sum, it) => sum + it.lineTotalFcfa,
          0
        );

        let bills = [...prev.bills];
        let existingBill = bills.find(
          (b) =>
            b.tableId === tableId &&
            (b.status === "open" || b.status === "payment_pending")
        );

        if (!existingBill) {
          existingBill = {
            id: generateId("bill"),
            restaurantId: prev.restaurant.id,
            tableId,
            sessionToken: generateId("sess"),
            status: isPrepaid && prepaidPayment ? "payment_pending" : "open",
            totalFcfa: subtotalFcfa,
            paidFcfa: 0,
            openedAt: now,
          };
          bills = [existingBill, ...bills];
        } else {
          existingBill = {
            ...existingBill,
            totalFcfa: existingBill.totalFcfa + subtotalFcfa,
            status:
              isPrepaid && prepaidPayment
                ? "payment_pending"
                : existingBill.status,
          };
          bills = bills.map((b) =>
            b.id === existingBill!.id ? existingBill! : b
          );
        }
        createdBillId = existingBill.id;

        const orderNumber = `#${String(prev.nextOrderSeq).padStart(3, "0")}`;
        // TOUJOURS passer par la validation du serveur en premier (traçabilité + anti-faux QR)
        const waiterInfo = resolveBillWaiter(prev, existingBill.id, tableId);

        const newOrder: Order = {
          id: orderId,
          restaurantId: prev.restaurant.id,
          billId: existingBill.id,
          tableId,
          orderNumber,
          source: "qr_consumer",
          status: "pending_validation",
          subtotalFcfa,
          consumerNote: consumerNote?.trim() || undefined,
          items: orderItems,
          createdAt: now,
        };

        let payments = [...prev.payments];
        if (isPrepaid && prepaidPayment) {
          const tendered =
            prepaidPayment.method === "cash"
              ? prepaidPayment.amountTenderedFcfa || subtotalFcfa
              : undefined;
          const changeDue = tendered
            ? computeChangeDue(subtotalFcfa, tendered)
            : 0;
          payments = [
            {
              id: generateId("pay"),
              restaurantId: prev.restaurant.id,
              billId: existingBill.id,
              tableId,
              method: prepaidPayment.method,
              status: "confirmed",
              amountDueFcfa: subtotalFcfa,
              amountTenderedFcfa: tendered,
              changeDueFcfa: changeDue,
              declaredAt: now,
              confirmedAt: now,
              confirmedByName: "Paiement client",
              waiterStaffId: waiterInfo.waiterStaffId,
              waiterName: waiterInfo.waiterName,
              changePending: prepaidPayment.method === "cash" && changeDue > 0,
            },
            ...payments,
          ];
          bills = bills.map((b) =>
            b.id === existingBill!.id
              ? {
                  ...b,
                  paidFcfa: b.paidFcfa + subtotalFcfa,
                  status:
                    b.paidFcfa + subtotalFcfa >= b.totalFcfa ? "paid" : "open",
                  closedAt:
                    b.paidFcfa + subtotalFcfa >= b.totalFcfa ? now : b.closedAt,
                }
              : b
          );
        }

        return {
          ...prev,
          bills,
          orders: [newOrder, ...prev.orders],
          payments,
          nextOrderSeq: prev.nextOrderSeq + 1,
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorName: table?.label || "Table",
              actorRole: "consumer",
              entityType: "order",
              entityId: orderId,
              action: "order_created_qr",
              summary: `${table?.label || "Table"} : nouvelle commande ${orderNumber} (${formatFCFA(subtotalFcfa)})`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      }, "new_order");

      if (isLiveConsumerQr && qrTokenFromPath) {
        fetch("/api/consumer/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            qrToken: qrTokenFromPath,
            consumerNote,
            items: items.map((d) => ({
              menuItemId: d.menuItem.id,
              quantity: d.quantity,
              modifierOptionIds: d.selectedModifiers.map((m) => m.id),
              itemNote: d.note.trim() || undefined,
            })),
            prepaidPayment,
          }),
        })
          .then(() => refreshLiveData())
          .catch((e) => console.error("[Consumer Order API]", e));
      }

      return { ok: true, orderId, billId: createdBillId };
    },
    [commit, db.menuItems, isLiveConsumerQr, qrTokenFromPath, refreshLiveData]
  );

  const placeWaiterProxyOrder: StoreContextValue["placeWaiterProxyOrder"] =
    useCallback(
      ({ tableId, items, waiterId, consumerNote }) => {
        if (items.length === 0) {
          return { ok: false, error: "Ajoutez au moins un plat." };
        }
        const orderId = generateId("ord");
        commit((prev) => {
          const now = new Date().toISOString();
          const waiter =
            prev.staff.find((s) => s.id === waiterId) || prev.staff[0];
          const table = prev.tables.find((t) => t.id === tableId);

          const orderItems: OrderItem[] = items.map((draft) => {
            const liveDish =
              prev.menuItems.find((m) => m.id === draft.menuItem.id) ||
              draft.menuItem;
            return {
              id: generateId("oi"),
              menuItemId: liveDish.id,
              itemName: liveDish.name,
              unitPriceFcfa: liveDish.priceFcfa,
              quantity: draft.quantity,
              lineTotalFcfa: computeLineTotal(
                liveDish.priceFcfa,
                draft.selectedModifiers,
                draft.quantity
              ),
              itemNote: draft.note.trim() || undefined,
              modifiers: draft.selectedModifiers.map((m) => {
                const group = prev.modifierGroups.find((g) => g.id === m.groupId);
                return {
                  id: generateId("oim"),
                  modifierOptionId: m.id,
                  name: m.name,
                  type: group?.type || "addition",
                  priceDeltaFcfa: m.priceDeltaFcfa,
                };
              }),
            };
          });

          const subtotalFcfa = orderItems.reduce(
            (sum, it) => sum + it.lineTotalFcfa,
            0
          );

          let bills = [...prev.bills];
          let existingBill = bills.find(
            (b) =>
              b.tableId === tableId &&
              (b.status === "open" || b.status === "payment_pending")
          );
          if (!existingBill) {
            existingBill = {
              id: generateId("bill"),
              restaurantId: prev.restaurant.id,
              tableId,
              sessionToken: generateId("sess"),
              status: "open",
              totalFcfa: subtotalFcfa,
              paidFcfa: 0,
              openedAt: now,
            };
            bills = [existingBill, ...bills];
          } else {
            existingBill = {
              ...existingBill,
              totalFcfa: existingBill.totalFcfa + subtotalFcfa,
            };
            bills = bills.map((b) =>
              b.id === existingBill!.id ? existingBill! : b
            );
          }

          const orderNumber = `#${String(prev.nextOrderSeq).padStart(3, "0")}`;
          const newOrder: Order = {
            id: orderId,
            restaurantId: prev.restaurant.id,
            billId: existingBill.id,
            tableId,
            orderNumber,
            source: "waiter_proxy",
            status: "validated",
            subtotalFcfa,
            consumerNote: consumerNote?.trim() || undefined,
            items: orderItems,
            createdAt: now,
            createdByStaffId: waiter.id,
            validatedByStaffId: waiter.id,
            validatedByFirstName: waiter.firstName,
            validatedAt: now,
          };

          const stateWithOrder: LocalDatabaseState = {
            ...prev,
            bills,
            orders: [newOrder, ...prev.orders],
            nextOrderSeq: prev.nextOrderSeq + 1,
            auditLogs: [
              {
                id: generateId("aud"),
                restaurantId: prev.restaurant.id,
                actorStaffId: waiter.id,
                actorName: waiter.firstName,
                actorRole: waiter.role,
                entityType: "order",
                entityId: orderId,
                action: "order_created_proxy",
                summary: `${waiter.firstName} a pris la commande ${orderNumber} pour ${table?.label || "Table"} (${formatFCFA(subtotalFcfa)})`,
                createdAt: now,
              },
              ...prev.auditLogs,
            ],
          };

          return applyStockDeduction(stateWithOrder, newOrder, waiter.id);
        }, "new_order");
        const waiter =
          db.staff.find((s) => s.id === waiterId) || activeStaff;
        persistSupabase((sb) =>
          sbPlaceWaiterProxyOrder(sb, {
            restaurantId: db.restaurant.id,
            tableId,
            waiterId: waiter.id,
            waiterFirstName: waiter.firstName,
            items,
            consumerNote,
            nextOrderSeq: db.nextOrderSeq,
          })
        );
        return { ok: true, orderId };
      },
      [activeStaff, commit, db.nextOrderSeq, db.restaurant.id, db.staff, persistSupabase]
    );

  const validateOrder = useCallback(
    (orderId: string, staffId?: string) => {
      commit((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order || !canTransitionOrder(order.status, "validated")) return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff.find((s) => s.role === "waiter") ||
          prev.staff[0];
        const table = prev.tables.find((t) => t.id === order.tableId);
        const now = new Date().toISOString();

        const updatedOrder: Order = {
          ...order,
          status: "validated",
          validatedByStaffId: staff.id,
          validatedByFirstName: staff.firstName,
          validatedAt: now,
        };

        const nextState: LocalDatabaseState = {
          ...prev,
          orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "order",
              entityId: orderId,
              action: "order_validated",
              summary: `${staff.firstName} a validé ${order.orderNumber} (${table?.label || "Table"}) → Cuisine`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };

        return applyStockDeduction(nextState, updatedOrder, staff.id);
      }, "new_order");

      const staff =
        db.staff.find((s) => s.id === (staffId || db.activeStaffId)) ||
        activeStaff;
      persistSupabase(async (sb) => {
        await sb
          .from("orders")
          .update({
            status: "validated",
            validated_by: staff.id,
            validated_by_first_name: staff.firstName,
            validated_at: new Date().toISOString(),
          })
          .eq("id", orderId);
      });
    },
    [activeStaff, commit, db.activeStaffId, db.staff, persistSupabase]
  );

  const refuseOrder = useCallback(
    (orderId: string, reason: string, staffId?: string) => {
      commit((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order || !canTransitionOrder(order.status, "refused")) return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff[0];
        const now = new Date().toISOString();
        const table = prev.tables.find((t) => t.id === order.tableId);

        const nextOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "refused" as const,
                cancelledByStaffId: staff.id,
                cancelledByName: staff.firstName,
                cancelledAt: now,
                cancelReason: reason,
              }
            : o
        );

        // Recalcule le total de l'addition (si plus aucune commande active, passe la bill en cancelled)
        const remainingBillOrders = nextOrders.filter(
          (o) =>
            o.billId === order.billId &&
            o.status !== "refused" &&
            o.status !== "cancelled"
        );
        const newTotal = remainingBillOrders.reduce(
          (sum, o) => sum + o.subtotalFcfa,
          0
        );

        const nextBills = prev.bills.map((b) => {
          if (b.id !== order.billId) return b;
          if (remainingBillOrders.length === 0) {
            return {
              ...b,
              totalFcfa: 0,
              status: "cancelled" as const,
              closedAt: now,
              closedByStaffId: staff.id,
              closeNote: reason,
            };
          }
          return { ...b, totalFcfa: newTotal };
        });

        return {
          ...prev,
          orders: nextOrders,
          bills: nextBills,
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "order",
              entityId: orderId,
              action: "order_refused",
              summary: `${staff.firstName} a refusé ${order.orderNumber} (${table?.label || "Table"}) — Motif : ${reason}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      });

      const targetOrder = db.orders.find((o) => o.id === orderId);
      const staff =
        db.staff.find((s) => s.id === (staffId || db.activeStaffId)) ||
        activeStaff;
      persistSupabase(async (sb) => {
        const now = new Date().toISOString();
        await sb
          .from("orders")
          .update({
            status: "refused",
            cancelled_by: staff.id,
            cancelled_by_name: staff.firstName,
            cancelled_at: now,
            cancel_reason: reason,
          })
          .eq("id", orderId);
        if (targetOrder) {
          const remaining = db.orders.filter(
            (o) =>
              o.billId === targetOrder.billId &&
              o.id !== orderId &&
              o.status !== "refused" &&
              o.status !== "cancelled"
          );
          if (remaining.length === 0) {
            await sb
              .from("bills")
              .update({
                total_fcfa: 0,
                status: "cancelled",
                closed_at: now,
                closed_by: staff.id,
                close_note: reason,
              })
              .eq("id", targetOrder.billId);
          } else {
            const newTotal = remaining.reduce((s, o) => s + o.subtotalFcfa, 0);
            await sb
              .from("bills")
              .update({ total_fcfa: newTotal })
              .eq("id", targetOrder.billId);
          }
        }
      });
    },
    [activeStaff, commit, db.activeStaffId, db.orders, db.staff, persistSupabase]
  );

  const cancelOrder = useCallback(
    (orderId: string, reason: string, staffId?: string) => {
      commit((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order || !canTransitionOrder(order.status, "cancelled")) return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff[0];
        const now = new Date().toISOString();
        const table = prev.tables.find((t) => t.id === order.tableId);

        const nextOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "cancelled" as const,
                cancelledByStaffId: staff.id,
                cancelledByName: staff.firstName,
                cancelledAt: now,
                cancelReason: reason,
              }
            : o
        );

        const remainingBillOrders = nextOrders.filter(
          (o) =>
            o.billId === order.billId &&
            o.status !== "refused" &&
            o.status !== "cancelled"
        );
        const newTotal = remainingBillOrders.reduce(
          (sum, o) => sum + o.subtotalFcfa,
          0
        );

        const nextBills = prev.bills.map((b) => {
          if (b.id !== order.billId) return b;
          if (remainingBillOrders.length === 0) {
            return {
              ...b,
              totalFcfa: 0,
              status: "cancelled" as const,
              closedAt: now,
              closedByStaffId: staff.id,
              closeNote: reason,
            };
          }
          return { ...b, totalFcfa: newTotal };
        });

        // Si la commande avait été validée (et donc déduite du stock) avant d'être servie, on restaure le stock
        const nextStock = prev.stockItems.map((s) => ({ ...s }));
        const nextMovements = [...prev.stockMovements];
        if (order.validatedAt && order.status !== "served") {
          for (const item of order.items) {
            const itemRecipes = prev.recipes.filter(
              (r) => r.menuItemId === item.menuItemId
            );
            for (const rec of itemRecipes) {
              const st = nextStock.find((s) => s.id === rec.stockItemId);
              if (!st) continue;
              const restoreQty = Number((rec.qtyRequired * item.quantity).toFixed(3));
              st.currentQty = Number((st.currentQty + restoreQty).toFixed(3));
              st.updatedAt = now;
              nextMovements.unshift({
                id: generateId("sm"),
                restaurantId: prev.restaurant.id,
                stockItemId: st.id,
                type: "cancel_restore",
                qtyDelta: restoreQty,
                qtyAfter: st.currentQty,
                orderId: order.id,
                note: `Restauration suite annulation ${order.orderNumber}`,
                createdByStaffId: staff.id,
                createdAt: now,
              });
            }
          }
        }

        return {
          ...prev,
          orders: nextOrders,
          bills: nextBills,
          stockItems: nextStock,
          stockMovements: nextMovements,
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "order",
              entityId: orderId,
              action: "order_cancelled",
              summary: `ANNULATION ${order.orderNumber} (${table?.label || "Table"}, ${formatFCFA(order.subtotalFcfa)}) par ${staff.firstName} — Motif : ${reason}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      });

      const staff =
        db.staff.find((s) => s.id === (staffId || db.activeStaffId)) ||
        activeStaff;
      persistSupabase(async (sb) => {
        await sb
          .from("orders")
          .update({
            status: "cancelled",
            cancelled_by: staff.id,
            cancelled_by_name: staff.firstName,
            cancelled_at: new Date().toISOString(),
            cancel_reason: reason,
          })
          .eq("id", orderId);
      });
    },
    [activeStaff, commit, db.activeStaffId, db.staff, persistSupabase]
  );

  const startPreparingOrder = useCallback(
    (orderId: string, staffId?: string) => {
      commit((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order || !canTransitionOrder(order.status, "in_preparation"))
          return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff.find((s) => s.role === "kitchen") ||
          prev.staff[0];
        const now = new Date().toISOString();
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: "in_preparation",
                  preparedByStaffId: staff.id,
                  prepStartedAt: now,
                }
              : o
          ),
        };
      });

      const staff =
        db.staff.find((s) => s.id === (staffId || db.activeStaffId)) ||
        activeStaff;
      persistSupabase(async (sb) => {
        await sb
          .from("orders")
          .update({
            status: "in_preparation",
            prepared_by: staff.id,
            prep_started_at: new Date().toISOString(),
          })
          .eq("id", orderId);
      });
    },
    [activeStaff, commit, db.activeStaffId, db.staff, persistSupabase]
  );

  const markOrderReady = useCallback(
    (orderId: string, staffId?: string) => {
      commit((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order || !canTransitionOrder(order.status, "ready")) return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff.find((s) => s.role === "kitchen") ||
          prev.staff[0];
        const table = prev.tables.find((t) => t.id === order.tableId);
        const now = new Date().toISOString();
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: "ready",
                  preparedByStaffId: o.preparedByStaffId || staff.id,
                  readyAt: now,
                }
              : o
          ),
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "order",
              entityId: orderId,
              action: "order_ready",
              summary: `Cuisine : ${order.orderNumber} (${table?.label || "Table"}) est prêt à servir`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      }, "ready");

      const staff =
        db.staff.find((s) => s.id === (staffId || db.activeStaffId)) ||
        activeStaff;
      persistSupabase(async (sb) => {
        await sb
          .from("orders")
          .update({
            status: "ready",
            prepared_by: staff.id,
            ready_at: new Date().toISOString(),
          })
          .eq("id", orderId);
      });
    },
    [activeStaff, commit, db.activeStaffId, db.staff, persistSupabase]
  );

  const markOrderOnTheWay = useCallback(
    (orderId: string, staffId?: string) => {
      commit((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order || !canTransitionOrder(order.status, "on_the_way"))
          return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff.find((s) => s.role === "waiter") ||
          prev.staff[0];
        const now = new Date().toISOString();
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: "on_the_way",
                  servedByStaffId: staff.id,
                  servedByFirstName: staff.firstName,
                  onTheWayAt: now,
                }
              : o
          ),
        };
      });

      const staff =
        db.staff.find((s) => s.id === (staffId || db.activeStaffId)) ||
        activeStaff;
      persistSupabase(async (sb) => {
        await sb
          .from("orders")
          .update({
            status: "on_the_way",
            served_by: staff.id,
            served_by_first_name: staff.firstName,
            on_the_way_at: new Date().toISOString(),
          })
          .eq("id", orderId);
      });
    },
    [activeStaff, commit, db.activeStaffId, db.staff, persistSupabase]
  );

  const markOrderServed = useCallback(
    (orderId: string, staffId?: string) => {
      commit((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order || !canTransitionOrder(order.status, "served")) return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff.find((s) => s.role === "waiter") ||
          prev.staff[0];
        const table = prev.tables.find((t) => t.id === order.tableId);
        const now = new Date().toISOString();
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: "served",
                  servedByStaffId: staff.id,
                  servedByFirstName: staff.firstName,
                  servedAt: now,
                }
              : o
          ),
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "order",
              entityId: orderId,
              action: "order_served",
              summary: `${staff.firstName} a servi ${order.orderNumber} (${table?.label || "Table"})`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      }, "success");

      const staff =
        db.staff.find((s) => s.id === (staffId || db.activeStaffId)) ||
        activeStaff;
      persistSupabase(async (sb) => {
        await sb
          .from("orders")
          .update({
            status: "served",
            served_by: staff.id,
            served_by_first_name: staff.firstName,
            served_at: new Date().toISOString(),
          })
          .eq("id", orderId);
      });
    },
    [activeStaff, commit, db.activeStaffId, db.staff, persistSupabase]
  );

  const markConsumerReceived = useCallback(
    (orderId: string) => {
      commit((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? { ...o, consumerReceivedAt: new Date().toISOString() }
            : o
        ),
      }));

      if (isLiveConsumerQr && qrTokenFromPath) {
        fetch("/api/consumer/orders/received", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ qrToken: qrTokenFromPath, orderId }),
        })
          .then(() => refreshLiveData())
          .catch((e) => console.error("[Consumer Received API]", e));
      }
    },
    [commit, isLiveConsumerQr, qrTokenFromPath, refreshLiveData]
  );

  const declarePayment: StoreContextValue["declarePayment"] = useCallback(
    ({ billId, method, amountTenderedFcfa }) => {
      const bill = db.bills.find((b) => b.id === billId);
      if (!bill) return { ok: false, error: "Addition introuvable." };
      const remaining = Math.max(0, bill.totalFcfa - bill.paidFcfa);
      if (remaining <= 0) return { ok: false, error: "Addition déjà soldée." };

      if (
        method === "cash" &&
        amountTenderedFcfa !== undefined &&
        amountTenderedFcfa < remaining
      ) {
        return {
          ok: false,
          error: `Le montant donné doit être au moins de ${formatFCFA(remaining)}.`,
        };
      }

      const paymentId = generateId("pay");
      commit((prev) => {
        const liveBill = prev.bills.find((b) => b.id === billId);
        if (!liveBill) return prev;
        const due = Math.max(0, liveBill.totalFcfa - liveBill.paidFcfa);
        const tendered =
          method === "cash" ? amountTenderedFcfa || due : undefined;
        const changeDue = tendered ? computeChangeDue(due, tendered) : 0;
        const now = new Date().toISOString();
        const table = prev.tables.find((t) => t.id === liveBill.tableId);
        const waiterInfo = resolveBillWaiter(prev, billId, liveBill.tableId);
        const isCash = method === "cash";

        // Dès que le client valide son paiement (Wave, OM, MTN, Moov ou Espèces),
        // la paie est enregistrée directement sans bloquer sur une validation caisse !
        // En espèces avec monnaie > 0, `changePending = true` alerte la caisse de préparer la monnaie pour le serveur.
        const newPayment: Payment = {
          id: paymentId,
          restaurantId: prev.restaurant.id,
          billId,
          tableId: liveBill.tableId,
          method,
          status: "confirmed",
          amountDueFcfa: due,
          amountTenderedFcfa: tendered,
          changeDueFcfa: changeDue,
          declaredAt: now,
          confirmedAt: now,
          confirmedByName: isCash ? "Espèces (via serveur)" : "Paiement instantané",
          waiterStaffId: waiterInfo.waiterStaffId,
          waiterName: waiterInfo.waiterName,
          changePending: isCash && changeDue > 0,
        };

        const waiterSuffix = waiterInfo.waiterName
          ? ` · Servi par ${waiterInfo.waiterName}`
          : "";

        return {
          ...prev,
          bills: prev.bills.map((b) => {
            if (b.id !== billId) return b;
            const paidFcfa = b.paidFcfa + due;
            const fullyPaid = paidFcfa >= b.totalFcfa;
            return {
              ...b,
              paidFcfa,
              status: fullyPaid ? "paid" : "open",
              closedAt: fullyPaid ? now : b.closedAt,
            };
          }),
          payments: [newPayment, ...prev.payments],
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorName: table?.label || "Table",
              actorRole: "consumer",
              entityType: "payment",
              entityId: paymentId,
              action: "payment_confirmed",
              summary: isCash
                ? `${table?.label}${waiterSuffix} : ${formatFCFA(due)} en espèces (donné ${formatFCFA(tendered || due)}, monnaie à remettre : ${formatFCFA(changeDue)})`
                : `${table?.label}${waiterSuffix} : ${formatFCFA(due)} payés par ${method}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      }, "payment");

      if (isLiveConsumerQr && bill.sessionToken) {
        fetch("/api/consumer/payment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionToken: bill.sessionToken,
            method,
            amountTenderedFcfa:
              method === "cash" ? amountTenderedFcfa : undefined,
          }),
        })
          .then(() => refreshLiveData())
          .catch((e) => console.error("[Consumer Payment API]", e));
      }

      return { ok: true, paymentId };
    },
    [commit, db.bills, isLiveConsumerQr, refreshLiveData]
  );

  const submitReview: StoreContextValue["submitReview"] = useCallback(
    ({
      billId,
      tableId,
      waiterStaffId,
      waiterName,
      waiterRating,
      waiterTags = [],
      restaurantRating,
      serviceSpeedRating,
      ambianceRating,
      restaurantTags = [],
      comment,
    }) => {
      const bill = db.bills.find((b) => b.id === billId);
      if (!bill || bill.status !== "paid") {
        return {
          ok: false,
          error: "La notation est disponible uniquement après règlement de l'addition.",
        };
      }
      if (restaurantRating < 1 || restaurantRating > 5) {
        return {
          ok: false,
          error: "Veuillez sélectionner entre 1 et 5 étoiles pour le restaurant.",
        };
      }
      if (
        waiterRating !== undefined &&
        (waiterRating < 1 || waiterRating > 5)
      ) {
        return {
          ok: false,
          error: "Veuillez sélectionner entre 1 et 5 étoiles pour le serveur.",
        };
      }

      const existing = (db.reviews || []).find((r) => r.billId === billId);
      if (existing) {
        return {
          ok: false,
          error: "Vous avez déjà envoyé votre avis pour cette addition.",
        };
      }

      const reviewId = generateId("rev");
      commit((prev) => {
        const now = new Date().toISOString();
        const table = prev.tables.find((t) => t.id === tableId);
        const resolvedWaiter = resolveBillWaiter(prev, billId, tableId);
        const finalWaiterId = waiterStaffId || resolvedWaiter.waiterStaffId;
        const finalWaiterName = waiterName || resolvedWaiter.waiterName;

        const newReview: CustomerReview = {
          id: reviewId,
          restaurantId: prev.restaurant.id,
          billId,
          tableId,
          tableLabel: table?.label || "Table",
          waiterStaffId: finalWaiterId,
          waiterName: finalWaiterName,
          waiterRating,
          waiterTags,
          restaurantRating,
          serviceSpeedRating,
          ambianceRating,
          restaurantTags,
          comment: comment?.trim() || undefined,
          createdAt: now,
        };

        const waiterPart =
          finalWaiterName && waiterRating
            ? ` · Serveur ${finalWaiterName} : ${waiterRating}/5★`
            : "";

        return {
          ...prev,
          reviews: [newReview, ...(prev.reviews || [])],
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorName: table?.label || "Table",
              actorRole: "consumer",
              entityType: "review",
              entityId: reviewId,
              action: "review_submitted",
              summary: `${table?.label || "Table"} : avis client — Resto ${restaurantRating}/5★${waiterPart}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      }, "success");

      if (isLiveConsumerQr && bill.sessionToken) {
        fetch("/api/consumer/reviews", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionToken: bill.sessionToken,
            restaurantRating,
            waiterRating,
            serviceSpeedRating,
            ambianceRating,
            waiterTags,
            restaurantTags,
            comment,
          }),
        })
          .then(() => refreshLiveData())
          .catch((e) => console.error("[Consumer Review API]", e));
      }

      return { ok: true, reviewId };
    },
    [commit, db.bills, db.reviews, isLiveConsumerQr, refreshLiveData]
  );

  const confirmPayment = useCallback(
    (paymentId: string, staffId?: string) => {
      commit((prev) => {
        const payment = prev.payments.find((p) => p.id === paymentId);
        if (!payment || payment.status !== "declared") return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff.find((s) => s.role === "cashier") ||
          prev.staff[0];
        const table = prev.tables.find((t) => t.id === payment.tableId);
        const now = new Date().toISOString();

        const nextPayments = prev.payments.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                status: "confirmed" as const,
                confirmedByStaffId: staff.id,
                confirmedByName: staff.firstName,
                confirmedAt: now,
              }
            : p
        );

        let nextState: LocalDatabaseState = {
          ...prev,
          payments: nextPayments,
          bills: prev.bills.map((b) => {
            if (b.id !== payment.billId) return b;
            const paidFcfa = b.paidFcfa + payment.amountDueFcfa;
            const fullyPaid = paidFcfa >= b.totalFcfa;
            return {
              ...b,
              paidFcfa,
              status: fullyPaid ? "paid" : "open",
              closedAt: fullyPaid ? now : b.closedAt,
              closedByStaffId: fullyPaid ? staff.id : b.closedByStaffId,
            };
          }),
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "payment",
              entityId: paymentId,
              action: "payment_confirmed",
              summary: `${staff.firstName} a encaissé ${formatFCFA(payment.amountDueFcfa)} (${payment.method}) pour ${table?.label || "Table"}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };

        // En mode prepaid (fast-food), la confirmation caisse envoie les commandes en cuisine !
        const awaitingOrders = nextState.orders.filter(
          (o) => o.billId === payment.billId && o.status === "awaiting_payment"
        );
        for (const ord of awaitingOrders) {
          const validatedOrd: Order = {
            ...ord,
            status: "validated",
            validatedByStaffId: staff.id,
            validatedByFirstName: staff.firstName,
            validatedAt: now,
          };
          nextState = {
            ...nextState,
            orders: nextState.orders.map((o) =>
              o.id === ord.id ? validatedOrd : o
            ),
          };
          nextState = applyStockDeduction(nextState, validatedOrd, staff.id);
        }

        return nextState;
      }, "success");
    },
    [commit]
  );

  const markChangeHanded = useCallback(
    (paymentId: string, staffId?: string) => {
      commit((prev) => {
        const payment = prev.payments.find((p) => p.id === paymentId);
        if (!payment) return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff.find((s) => s.role === "cashier") ||
          prev.staff[0];
        const now = new Date().toISOString();
        const table = prev.tables.find((t) => t.id === payment.tableId);

        return {
          ...prev,
          payments: prev.payments.map((p) =>
            p.id === paymentId
              ? {
                  ...p,
                  status: "confirmed" as const,
                  changePending: false,
                  confirmedByStaffId: staff.id,
                  confirmedByName: staff.firstName,
                  confirmedAt: p.confirmedAt || now,
                }
              : p
          ),
          bills: prev.bills.map((b) =>
            b.id === payment.billId && b.status !== "paid"
              ? {
                  ...b,
                  paidFcfa: b.totalFcfa,
                  status: "paid" as const,
                  closedAt: b.closedAt || now,
                  closedByStaffId: staff.id,
                }
              : b
          ),
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "payment",
              entityId: paymentId,
              action: "change_handed",
              summary: `${staff.firstName} a remis la monnaie (${formatFCFA(payment.changeDueFcfa)}) pour ${table?.label || "Table"}${payment.waiterName ? ` à ${payment.waiterName}` : ""}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      }, "success");

      const staff =
        db.staff.find((s) => s.id === (staffId || db.activeStaffId)) ||
        activeStaff;
      persistSupabase(async (sb) => {
        await sb
          .from("payments")
          .update({
            status: "confirmed",
            change_pending: false,
            confirmed_by: staff.id,
            confirmed_by_name: staff.firstName,
            confirmed_at: new Date().toISOString(),
          })
          .eq("id", paymentId);
      });
    },
    [activeStaff, commit, db.activeStaffId, db.staff, persistSupabase]
  );

  const rejectPayment = useCallback(
    (paymentId: string, reason: string, staffId?: string) => {
      commit((prev) => {
        const payment = prev.payments.find((p) => p.id === paymentId);
        if (!payment || payment.status !== "declared") return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff.find((s) => s.role === "cashier") ||
          prev.staff[0];
        const table = prev.tables.find((t) => t.id === payment.tableId);
        const now = new Date().toISOString();

        return {
          ...prev,
          payments: prev.payments.map((p) =>
            p.id === paymentId
              ? {
                  ...p,
                  status: "rejected",
                  rejectionReason: reason,
                  confirmedByStaffId: staff.id,
                  confirmedByName: staff.firstName,
                  confirmedAt: now,
                }
              : p
          ),
          bills: prev.bills.map((b) =>
            b.id === payment.billId ? { ...b, status: "open" } : b
          ),
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "payment",
              entityId: paymentId,
              action: "payment_rejected",
              summary: `${staff.firstName} a rejeté le paiement ${table?.label || "Table"} (${formatFCFA(payment.amountDueFcfa)}) — ${reason}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      });
    },
    [commit]
  );

  const collectBillManually: StoreContextValue["collectBillManually"] =
    useCallback(
      ({ billId, method, amountTenderedFcfa, staffId }) => {
        commit((prev) => {
          const bill = prev.bills.find((b) => b.id === billId);
          if (!bill) return prev;
          const due = Math.max(0, bill.totalFcfa - bill.paidFcfa);
          if (due <= 0) return prev;
          const staff =
            prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
            prev.staff.find((s) => s.role === "cashier") ||
            prev.staff[0];
          const table = prev.tables.find((t) => t.id === bill.tableId);
          const now = new Date().toISOString();
          const waiterInfo = resolveBillWaiter(prev, billId, bill.tableId);
          const tendered =
            method === "cash" ? amountTenderedFcfa || due : undefined;
          const paymentId = generateId("pay");

          const newPayment: Payment = {
            id: paymentId,
            restaurantId: prev.restaurant.id,
            billId,
            tableId: bill.tableId,
            method,
            status: "confirmed",
            amountDueFcfa: due,
            amountTenderedFcfa: tendered,
            changeDueFcfa: tendered ? computeChangeDue(due, tendered) : 0,
            declaredAt: now,
            confirmedByStaffId: staff.id,
            confirmedByName: staff.firstName,
            confirmedAt: now,
            waiterStaffId: waiterInfo.waiterStaffId,
            waiterName: waiterInfo.waiterName,
          };

          return {
            ...prev,
            payments: [newPayment, ...prev.payments],
            bills: prev.bills.map((b) =>
              b.id === billId
                ? {
                    ...b,
                    paidFcfa: b.totalFcfa,
                    status: "paid",
                    closedAt: now,
                    closedByStaffId: staff.id,
                  }
                : b
            ),
            auditLogs: [
              {
                id: generateId("aud"),
                restaurantId: prev.restaurant.id,
                actorStaffId: staff.id,
                actorName: staff.firstName,
                actorRole: staff.role,
                entityType: "payment",
                entityId: paymentId,
                action: "payment_manual",
                summary: `${staff.firstName} a encaissé au comptoir ${formatFCFA(due)} (${method}) pour ${table?.label || "Table"}`,
                createdAt: now,
              },
              ...prev.auditLogs,
            ],
          };
        }, "success");
      },
      [commit]
    );

  const markBillUnpaidClosed = useCallback(
    (billId: string, note: string, staffId?: string) => {
      commit((prev) => {
        const bill = prev.bills.find((b) => b.id === billId);
        if (!bill) return prev;
        const staff =
          prev.staff.find((s) => s.id === (staffId || prev.activeStaffId)) ||
          prev.staff[0];
        const table = prev.tables.find((t) => t.id === bill.tableId);
        const now = new Date().toISOString();

        return {
          ...prev,
          bills: prev.bills.map((b) =>
            b.id === billId
              ? {
                  ...b,
                  status: "unpaid_closed",
                  closedAt: now,
                  closedByStaffId: staff.id,
                  closeNote: note,
                }
              : b
          ),
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "bill",
              entityId: billId,
              action: "bill_unpaid_closed",
              summary: `IMPAYÉ signalé sur ${table?.label || "Table"} (${formatFCFA(bill.totalFcfa - bill.paidFcfa)}) par ${staff.firstName} — ${note}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      });

      const staff =
        db.staff.find((s) => s.id === (staffId || db.activeStaffId)) ||
        activeStaff;
      persistSupabase(async (sb) => {
        await sb
          .from("bills")
          .update({
            status: "unpaid_closed",
            closed_at: new Date().toISOString(),
            closed_by: staff.id,
            close_note: note,
          })
          .eq("id", billId);
      });
    },
    [activeStaff, commit, db.activeStaffId, db.staff, persistSupabase]
  );

  const toggleMenuItemAvailability = useCallback(
    (
      menuItemId: string,
      available: boolean,
      reason: "manual_kitchen" | "auto_stock" | null = "manual_kitchen"
    ) => {
      commit((prev) => {
        const dish = prev.menuItems.find((m) => m.id === menuItemId);
        if (!dish) return prev;
        const staff =
          prev.staff.find((s) => s.id === prev.activeStaffId) || prev.staff[0];
        const now = new Date().toISOString();
        return {
          ...prev,
          menuItems: prev.menuItems.map((m) =>
            m.id === menuItemId
              ? {
                  ...m,
                  isAvailable: available,
                  outOfStockReason: available ? null : reason,
                }
              : m
          ),
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "menu_item",
              entityId: menuItemId,
              action: available ? "dish_available" : "dish_out_of_stock",
              summary: `${dish.name} marqué ${available ? "DISPONIBLE" : "ÉPUISÉ"} par ${staff.firstName}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      });

      persistSupabase(async (sb) => {
        await sb
          .from("menu_items")
          .update({
            is_available: available,
            out_of_stock_reason: available ? null : reason,
            updated_at: new Date().toISOString(),
          })
          .eq("id", menuItemId);
      });
    },
    [commit, persistSupabase]
  );

  const updateRestaurantSettings: StoreContextValue["updateRestaurantSettings"] =
    useCallback(
      (patch) => {
        commit((prev) => ({
          ...prev,
          restaurant: { ...prev.restaurant, ...patch },
        }));
        persistSupabase((sb) =>
          sbUpdateRestaurantSettings(sb, db.restaurant.id, patch)
        );
      },
      [commit, db.restaurant.id, persistSupabase]
    );

  const addMenuItem: StoreContextValue["addMenuItem"] = useCallback(
    (item) => {
      const nextSort = db.menuItems.length + 1;
      commit((prev) => ({
        ...prev,
        menuItems: [
          ...prev.menuItems,
          {
            ...item,
            id: generateId("item"),
            restaurantId: prev.restaurant.id,
            sortOrder: prev.menuItems.length + 1,
            isArchived: false,
          },
        ],
      }));
      persistSupabase((sb) =>
        sbAddMenuItem(sb, db.restaurant.id, item, nextSort)
      );
    },
    [commit, db.menuItems.length, db.restaurant.id, persistSupabase]
  );

  const updateMenuItem: StoreContextValue["updateMenuItem"] = useCallback(
    (id, patch) => {
      commit((prev) => ({
        ...prev,
        menuItems: prev.menuItems.map((m) =>
          m.id === id ? { ...m, ...patch } : m
        ),
      }));
      persistSupabase(async (sb) => {
        const update: Record<string, unknown> = {
          updated_at: new Date().toISOString(),
        };
        if (patch.name !== undefined) update.name = patch.name;
        if (patch.description !== undefined)
          update.description = patch.description;
        if (patch.priceFcfa !== undefined) update.price_fcfa = patch.priceFcfa;
        if (patch.imageUrl !== undefined) update.image_url = patch.imageUrl;
        if (patch.isAvailable !== undefined)
          update.is_available = patch.isAvailable;
        await sb.from("menu_items").update(update).eq("id", id);
      });
    },
    [commit, persistSupabase]
  );

  const addCategory = useCallback(
    (name: string) => {
      const nextSort = db.categories.length + 1;
      commit((prev) => ({
        ...prev,
        categories: [
          ...prev.categories,
          {
            id: generateId("cat"),
            restaurantId: prev.restaurant.id,
            name: name.trim(),
            sortOrder: prev.categories.length + 1,
            isActive: true,
          },
        ],
      }));
      persistSupabase(async (sb) => {
        await sb.from("menu_categories").insert({
          restaurant_id: db.restaurant.id,
          name: name.trim(),
          sort_order: nextSort,
        });
      });
    },
    [commit, db.categories.length, db.restaurant.id, persistSupabase]
  );

  const addModifierOption = useCallback(
    (groupId: string, name: string, priceDeltaFcfa: number) => {
      commit((prev) => ({
        ...prev,
        modifierGroups: prev.modifierGroups.map((g) =>
          g.id === groupId
            ? {
                ...g,
                options: [
                  ...g.options,
                  {
                    id: generateId("mo"),
                    restaurantId: prev.restaurant.id,
                    groupId,
                    name: name.trim(),
                    priceDeltaFcfa: Math.max(0, Math.round(priceDeltaFcfa)),
                    isAvailable: true,
                    sortOrder: g.options.length + 1,
                  },
                ],
              }
            : g
        ),
      }));
      persistSupabase(async (sb) => {
        await sb.from("modifier_options").insert({
          restaurant_id: db.restaurant.id,
          group_id: groupId,
          name: name.trim(),
          price_delta_fcfa: Math.max(0, Math.round(priceDeltaFcfa)),
        });
      });
    },
    [commit, db.restaurant.id, persistSupabase]
  );

  const addTable: StoreContextValue["addTable"] = useCallback(
    ({ number, label, zone, capacity, assignedWaiterId }) => {
      commit((prev) => ({
        ...prev,
        tables: [
          ...prev.tables,
          {
            id: generateId("tbl"),
            restaurantId: prev.restaurant.id,
            number,
            label: label.trim() || `Table ${number}`,
            zone: zone.trim() || "Salle",
            capacity: Math.max(1, capacity),
            qrToken: `table-${number}-${generateId("qr").slice(-6)}`,
            assignedWaiterId,
            isActive: true,
          },
        ],
      }));
      persistSupabase(async (sb) => {
        await sb.from("restaurant_tables").insert({
          restaurant_id: db.restaurant.id,
          table_number: number,
          label: label.trim() || `Table ${number}`,
          zone: zone.trim() || "Salle",
          capacity: Math.max(1, capacity),
          assigned_waiter_id: assignedWaiterId || null,
        });
      });
    },
    [commit, db.restaurant.id, persistSupabase]
  );

  const updateTableWaiter = useCallback(
    (tableId: string, waiterId?: string) => {
      commit((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId ? { ...t, assignedWaiterId: waiterId } : t
        ),
      }));
      persistSupabase(async (sb) => {
        await sb
          .from("restaurant_tables")
          .update({ assigned_waiter_id: waiterId || null })
          .eq("id", tableId);
      });
    },
    [commit, persistSupabase]
  );

  const regenerateTableToken = useCallback(
    (tableId: string) => {
      const newUuid =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `table-${generateId("qr")}`;
      commit((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId
            ? {
                ...t,
                qrToken:
                  dataSourceRef.current === "supabase"
                    ? newUuid
                    : `table-${t.number}-${generateId("qr").slice(-6)}`,
              }
            : t
        ),
      }));
      persistSupabase(async (sb) => {
        await sb
          .from("restaurant_tables")
          .update({ qr_token: newUuid })
          .eq("id", tableId);
      });
    },
    [commit, persistSupabase]
  );

  const addStaffMember: StoreContextValue["addStaffMember"] = useCallback(
    (member) => {
      commit((prev) => ({
        ...prev,
        staff: [
          ...prev.staff,
          {
            firstName: member.firstName,
            lastName: member.lastName,
            email: member.email,
            phone: member.phone,
            role: member.role,
            id: generateId("staff"),
            restaurantId: prev.restaurant.id,
            isActive: true,
            createdAt: new Date().toISOString(),
          },
        ],
      }));

      if (dataSourceRef.current === "supabase" && member.role !== "owner") {
        fetch("/api/staff/invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: member.firstName,
            lastName: member.lastName,
            email: member.email,
            phone: member.phone,
            role: member.role,
            password: member.password || "InovResto2026!",
          }),
        })
          .then(() => refreshLiveData())
          .catch((e) => console.error("[Staff Invite API]", e));
      }
    },
    [commit, refreshLiveData]
  );

  const toggleStaffActive = useCallback(
    (staffId: string) => {
      const target = db.staff.find((s) => s.id === staffId);
      commit((prev) => ({
        ...prev,
        staff: prev.staff.map((s) =>
          s.id === staffId ? { ...s, isActive: !s.isActive } : s
        ),
      }));
      if (target) {
        persistSupabase(async (sb) => {
          await sb
            .from("staff_members")
            .update({ is_active: !target.isActive })
            .eq("id", staffId);
        });
      }
    },
    [commit, db.staff, persistSupabase]
  );

  const restockItem = useCallback(
    (stockItemId: string, addQty: number, note?: string) => {
      const existingStock = db.stockItems.find((s) => s.id === stockItemId);
      commit((prev) => {
        const now = new Date().toISOString();
        const staff =
          prev.staff.find((s) => s.id === prev.activeStaffId) || prev.staff[0];
        let nextQty = 0;
        const stockItems = prev.stockItems.map((s) => {
          if (s.id !== stockItemId) return s;
          nextQty = Number((s.currentQty + addQty).toFixed(3));
          return { ...s, currentQty: nextQty, updatedAt: now };
        });

        // Réactive automatiquement les plats qui étaient en rupture auto_stock
        const menuItems = prev.menuItems.map((dish) => {
          if (dish.isAvailable || dish.outOfStockReason !== "auto_stock")
            return dish;
          const dishRecipes = prev.recipes.filter((r) => r.menuItemId === dish.id);
          const allOk = dishRecipes.every((rec) => {
            const st = stockItems.find((s) => s.id === rec.stockItemId);
            return !st || st.currentQty >= rec.qtyRequired;
          });
          return allOk
            ? { ...dish, isAvailable: true, outOfStockReason: null }
            : dish;
        });

        return {
          ...prev,
          stockItems,
          menuItems,
          stockMovements: [
            {
              id: generateId("sm"),
              restaurantId: prev.restaurant.id,
              stockItemId,
              type: "restock",
              qtyDelta: addQty,
              qtyAfter: nextQty,
              note: note || "Réapprovisionnement",
              createdByStaffId: staff.id,
              createdAt: now,
            },
            ...prev.stockMovements,
          ],
        };
      });

      if (existingStock) {
        const nextQty = Number((existingStock.currentQty + addQty).toFixed(3));
        persistSupabase(async (sb) => {
          await sb
            .from("stock_items")
            .update({ current_qty: nextQty, updated_at: new Date().toISOString() })
            .eq("id", stockItemId);
          await sb.from("stock_movements").insert({
            restaurant_id: db.restaurant.id,
            stock_item_id: stockItemId,
            type: "restock",
            qty_delta: addQty,
            qty_after: nextQty,
            note: note || "Réapprovisionnement",
            created_by: activeStaff.id || null,
          });
        });
      }
    },
    [activeStaff.id, commit, db.restaurant.id, db.stockItems, persistSupabase]
  );

  const addStockItem: StoreContextValue["addStockItem"] = useCallback(
    ({ name, unit, currentQty, alertThreshold, unitCostFcfa }) => {
      commit((prev) => ({
        ...prev,
        stockItems: [
          ...prev.stockItems,
          {
            id: generateId("stk"),
            restaurantId: prev.restaurant.id,
            name: name.trim(),
            unit,
            currentQty,
            openingQty: currentQty,
            alertThreshold,
            unitCostFcfa,
            updatedAt: new Date().toISOString(),
          },
        ],
      }));
      persistSupabase((sb) =>
        sbAddStockItem(sb, db.restaurant.id, {
          name,
          unit,
          currentQty,
          alertThreshold,
          unitCostFcfa,
        })
      );
    },
    [commit, db.restaurant.id, persistSupabase]
  );

  const updateRecipe = useCallback(
    (menuItemId: string, stockItemId: string, qtyRequired: number) => {
      commit((prev) => {
        const filtered = prev.recipes.filter(
          (r) => !(r.menuItemId === menuItemId && r.stockItemId === stockItemId)
        );
        if (qtyRequired <= 0) {
          return { ...prev, recipes: filtered };
        }
        return {
          ...prev,
          recipes: [
            ...filtered,
            {
              id: generateId("rec"),
              restaurantId: prev.restaurant.id,
              menuItemId,
              stockItemId,
              qtyRequired,
            },
          ],
        };
      });

      persistSupabase(async (sb) => {
        await sb
          .from("recipe_ingredients")
          .delete()
          .eq("menu_item_id", menuItemId)
          .eq("stock_item_id", stockItemId);
        if (qtyRequired > 0) {
          await sb.from("recipe_ingredients").insert({
            restaurant_id: db.restaurant.id,
            menu_item_id: menuItemId,
            stock_item_id: stockItemId,
            qty_required: qtyRequired,
          });
        }
      });
    },
    [commit, db.restaurant.id, persistSupabase]
  );

  const applyEveningInventory = useCallback(
    (counts: Record<string, number>) => {
      const snapshotStock = db.stockItems;
      commit((prev) => {
        const now = new Date().toISOString();
        const staff =
          prev.staff.find((s) => s.id === prev.activeStaffId) || prev.staff[0];
        const nextMovements = [...prev.stockMovements];
        const nextStock = prev.stockItems.map((s) => {
          if (counts[s.id] === undefined) return s;
          const actual = Math.max(0, counts[s.id]);
          const variance = Number((actual - s.currentQty).toFixed(3));
          if (variance !== 0) {
            nextMovements.unshift({
              id: generateId("sm"),
              restaurantId: prev.restaurant.id,
              stockItemId: s.id,
              type: "inventory_adjustment",
              qtyDelta: variance,
              qtyAfter: actual,
              note: `Inventaire du soir (écart : ${variance > 0 ? "+" : ""}${variance})`,
              createdByStaffId: staff.id,
              createdAt: now,
            });
          }
          return { ...s, currentQty: actual, updatedAt: now };
        });

        return {
          ...prev,
          stockItems: nextStock,
          stockMovements: nextMovements,
          auditLogs: [
            {
              id: generateId("aud"),
              restaurantId: prev.restaurant.id,
              actorStaffId: staff.id,
              actorName: staff.firstName,
              actorRole: staff.role,
              entityType: "stock",
              entityId: "evening_inventory",
              action: "inventory_closed",
              summary: `Inventaire du soir enregistré par ${staff.firstName}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      }, "success");

      persistSupabase(async (sb) => {
        const now = new Date().toISOString();
        for (const s of snapshotStock) {
          if (counts[s.id] === undefined) continue;
          const actual = Math.max(0, counts[s.id]);
          const variance = Number((actual - s.currentQty).toFixed(3));
          await sb
            .from("stock_items")
            .update({ current_qty: actual, updated_at: now })
            .eq("id", s.id);
          if (variance !== 0) {
            await sb.from("stock_movements").insert({
              restaurant_id: db.restaurant.id,
              stock_item_id: s.id,
              type: "inventory_adjustment",
              qty_delta: variance,
              qty_after: actual,
              note: `Inventaire du soir (écart : ${variance > 0 ? "+" : ""}${variance})`,
              created_by: activeStaff.id || null,
            });
          }
        }
      });
    },
    [activeStaff.id, commit, db.restaurant.id, db.stockItems, persistSupabase]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeed();
    setDb(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      channelRef.current?.postMessage({ type: "SYNC_STATE", payload: fresh });
    } catch {
      // Ignore
    }
  }, []);

  const value: StoreContextValue = useMemo(
    () => ({
      db,
      hydrated,
      dataSource,
      refreshLiveData,
      signOut,
      uploadDishImage,
      soundEnabled,
      setSoundEnabled,
      activeStaff,
      setActiveStaffByRole,
      setActiveStaffId,
      placeConsumerOrder,
      markConsumerReceived,
      declarePayment,
      submitReview,
      placeWaiterProxyOrder,
      validateOrder,
      refuseOrder,
      markOrderOnTheWay,
      markOrderServed,
      startPreparingOrder,
      markOrderReady,
      toggleMenuItemAvailability,
      confirmPayment,
      markChangeHanded,
      rejectPayment,
      collectBillManually,
      markBillUnpaidClosed,
      cancelOrder,
      updateRestaurantSettings,
      addMenuItem,
      updateMenuItem,
      addCategory,
      addModifierOption,
      addTable,
      updateTableWaiter,
      regenerateTableToken,
      addStaffMember,
      toggleStaffActive,
      restockItem,
      addStockItem,
      updateRecipe,
      applyEveningInventory,
      resetDemoData,
    }),
    [
      db,
      hydrated,
      dataSource,
      refreshLiveData,
      signOut,
      uploadDishImage,
      soundEnabled,
      activeStaff,
      setActiveStaffByRole,
      setActiveStaffId,
      placeConsumerOrder,
      markConsumerReceived,
      declarePayment,
      submitReview,
      placeWaiterProxyOrder,
      validateOrder,
      refuseOrder,
      markOrderOnTheWay,
      markOrderServed,
      startPreparingOrder,
      markOrderReady,
      toggleMenuItemAvailability,
      confirmPayment,
      markChangeHanded,
      rejectPayment,
      collectBillManually,
      markBillUnpaidClosed,
      cancelOrder,
      updateRestaurantSettings,
      addMenuItem,
      updateMenuItem,
      addCategory,
      addModifierOption,
      addTable,
      updateTableWaiter,
      regenerateTableToken,
      addStaffMember,
      toggleStaffActive,
      restockItem,
      addStockItem,
      updateRecipe,
      applyEveningInventory,
      resetDemoData,
    ]
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useInovResto() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useInovResto doit être utilisé dans InovRestoProvider");
  }
  return ctx;
}
