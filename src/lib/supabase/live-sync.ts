import type { SupabaseClient } from "@supabase/supabase-js";
import type { LocalDatabaseState } from "../data/mock-seed";
import type {
  CartDraftItem,
  MenuItem,
  PaymentMode,
  StockUnit,
} from "../domain/types";
import { computeLineTotal } from "../domain/pricing";
import {
  mapAuditLog,
  mapBill,
  mapCategory,
  mapMenuItems,
  mapModifierGroups,
  mapOrders,
  mapPayment,
  mapRecipe,
  mapRestaurant,
  mapReview,
  mapStaffMember,
  mapStockItem,
  mapStockMovement,
  mapTable,
} from "./db-mapper";

/**
 * Charge l'intégralité de l'état opérationnel du restaurant de l'utilisateur connecté
 * (strictement filtré par RLS côté PostgreSQL).
 */
export async function fetchAuthenticatedRestaurantState(
  supabase: SupabaseClient
): Promise<{ state: LocalDatabaseState; currentStaffId: string } | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: myStaff } = await supabase
    .from("staff_members")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  if (!myStaff) return null;
  const restoId: string = myStaff.restaurant_id;

  const [
    { data: restoRow },
    { data: staffRows },
    { data: tableRows },
    { data: catRows },
    { data: groupRows },
    { data: optRows },
    { data: itemRows },
    { data: linkRows },
    { data: billRows },
    { data: orderRows },
    { data: orderItemRows },
    { data: orderModRows },
    { data: paymentRows },
    { data: reviewRows },
    { data: stockRows },
    { data: recipeRows },
    { data: movementRows },
    { data: auditRows },
  ] = await Promise.all([
    supabase.from("restaurants").select("*").eq("id", restoId).single(),
    supabase
      .from("staff_members")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("created_at"),
    supabase
      .from("restaurant_tables")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("table_number"),
    supabase
      .from("menu_categories")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("sort_order"),
    supabase
      .from("modifier_groups")
      .select("*")
      .eq("restaurant_id", restoId),
    supabase
      .from("modifier_options")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("sort_order"),
    supabase
      .from("menu_items")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("sort_order"),
    supabase
      .from("menu_item_modifier_groups")
      .select("*")
      .eq("restaurant_id", restoId),
    supabase
      .from("bills")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("opened_at", { ascending: false })
      .limit(120),
    supabase
      .from("orders")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("order_items")
      .select("*")
      .eq("restaurant_id", restoId)
      .limit(600),
    supabase
      .from("order_item_modifiers")
      .select("*")
      .eq("restaurant_id", restoId)
      .limit(1000),
    supabase
      .from("payments")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("declared_at", { ascending: false })
      .limit(150),
    supabase
      .from("customer_reviews")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("stock_items")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("name"),
    supabase
      .from("recipe_ingredients")
      .select("*")
      .eq("restaurant_id", restoId),
    supabase
      .from("stock_movements")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("created_at", { ascending: false })
      .limit(150),
    supabase
      .from("audit_logs")
      .select("*")
      .eq("restaurant_id", restoId)
      .order("created_at", { ascending: false })
      .limit(150),
  ]);

  if (!restoRow) return null;

  const tables = (tableRows || []).map(mapTable);
  const orders = mapOrders(
    orderRows || [],
    orderItemRows || [],
    orderModRows || []
  );

  const state: LocalDatabaseState = {
    version: 1,
    restaurant: mapRestaurant(restoRow),
    staff: (staffRows || []).map(mapStaffMember),
    activeStaffId: myStaff.id,
    tables,
    categories: (catRows || []).map(mapCategory),
    modifierGroups: mapModifierGroups(groupRows || [], optRows || []),
    menuItems: mapMenuItems(itemRows || [], linkRows || []),
    bills: (billRows || []).map(mapBill),
    orders,
    payments: (paymentRows || []).map(mapPayment),
    reviews: (reviewRows || []).map((r) => mapReview(r, tables)),
    stockItems: (stockRows || []).map(mapStockItem),
    recipes: (recipeRows || []).map(mapRecipe),
    stockMovements: (movementRows || []).map(mapStockMovement),
    auditLogs: (auditRows || []).map(mapAuditLog),
    nextOrderSeq: orders.length + 1,
  };

  return { state, currentStaffId: myStaff.id };
}

/**
 * Charge l'état live d'une table consommateur (non authentifié) via /api/consumer/session.
 */
export async function fetchConsumerSessionState(
  qrToken: string
): Promise<LocalDatabaseState | null> {
  const res = await fetch(
    `/api/consumer/session?qrToken=${encodeURIComponent(qrToken)}`,
    { cache: "no-store" }
  );
  if (!res.ok) return null;
  const data = await res.json();
  if (!data?.restaurant || !data?.table) return null;

  return {
    version: 1,
    restaurant: data.restaurant,
    staff: [],
    activeStaffId: "",
    tables: [data.table],
    categories: data.categories || [],
    modifierGroups: data.modifierGroups || [],
    menuItems: data.menuItems || [],
    bills: data.bills || [],
    orders: data.orders || [],
    payments: data.payments || [],
    reviews: data.reviews || [],
    stockItems: [],
    recipes: [],
    stockMovements: [],
    auditLogs: [],
    nextOrderSeq: (data.orders?.length || 0) + 1,
  };
}

/** Upload une photo de plat vers le bucket public Supabase Storage "menu-images" */
export async function uploadDishImageToSupabase(
  supabase: SupabaseClient,
  restaurantId: string,
  file: File
): Promise<{ url?: string; error?: string }> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext) ? ext : "jpg";
  const path = `${restaurantId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

  const { error } = await supabase.storage
    .from("menu-images")
    .upload(path, file, {
      cacheControl: "31536000",
      upsert: false,
      contentType: file.type || "image/jpeg",
    });

  if (error) {
    return { error: error.message || "Échec de l'envoi de l'image." };
  }

  const { data } = supabase.storage.from("menu-images").getPublicUrl(path);
  return { url: data.publicUrl };
}

/* ============================================================================
 * Helpers d'écriture directe vers Supabase PostgreSQL (protégés par RLS)
 * ==========================================================================*/

export async function sbPlaceWaiterProxyOrder(
  supabase: SupabaseClient,
  params: {
    restaurantId: string;
    tableId: string;
    waiterId: string;
    waiterFirstName: string;
    items: CartDraftItem[];
    consumerNote?: string;
    nextOrderSeq: number;
  }
) {
  const now = new Date().toISOString();
  const lines = params.items.map((draft) => ({
    draft,
    lineTotal: computeLineTotal(
      draft.menuItem.priceFcfa,
      draft.selectedModifiers,
      draft.quantity
    ),
  }));
  const subtotalFcfa = lines.reduce((s, l) => s + l.lineTotal, 0);

  // 1. Trouver ou ouvrir l'addition active de la table
  let { data: bill } = await supabase
    .from("bills")
    .select("*")
    .eq("table_id", params.tableId)
    .in("status", ["open", "payment_pending"])
    .maybeSingle();

  if (!bill) {
    const { data: created } = await supabase
      .from("bills")
      .insert({
        restaurant_id: params.restaurantId,
        table_id: params.tableId,
        status: "open",
        total_fcfa: subtotalFcfa,
      })
      .select("*")
      .single();
    bill = created;
  } else {
    await supabase
      .from("bills")
      .update({ total_fcfa: bill.total_fcfa + subtotalFcfa })
      .eq("id", bill.id);
  }
  if (!bill) return;

  // 2. Insérer en pending_validation puis passer en validated pour déclencher le trigger stock
  const orderNumber = `#${String(params.nextOrderSeq).padStart(3, "0")}`;
  const { data: order } = await supabase
    .from("orders")
    .insert({
      restaurant_id: params.restaurantId,
      bill_id: bill.id,
      table_id: params.tableId,
      order_number: orderNumber,
      source: "waiter_proxy",
      status: "pending_validation",
      subtotal_fcfa: subtotalFcfa,
      consumer_note: params.consumerNote?.trim() || null,
      created_by_staff_id: params.waiterId,
    })
    .select("id")
    .single();
  if (!order) return;

  for (const { draft, lineTotal } of lines) {
    const { data: oi } = await supabase
      .from("order_items")
      .insert({
        restaurant_id: params.restaurantId,
        order_id: order.id,
        menu_item_id: draft.menuItem.id,
        item_name_snapshot: draft.menuItem.name,
        unit_price_fcfa: draft.menuItem.priceFcfa,
        quantity: draft.quantity,
        line_total_fcfa: lineTotal,
        item_note: draft.note.trim() || null,
      })
      .select("id")
      .single();

    if (oi && draft.selectedModifiers.length > 0) {
      await supabase.from("order_item_modifiers").insert(
        draft.selectedModifiers.map((m) => ({
          restaurant_id: params.restaurantId,
          order_item_id: oi.id,
          modifier_option_id: m.id,
          modifier_name_snapshot: m.name,
          modifier_type_snapshot: "addition",
          price_delta_fcfa: m.priceDeltaFcfa,
        }))
      );
    }
  }

  // Passage en validated → déclenche fn_deduct_stock_on_order_validated côté PostgreSQL
  await supabase
    .from("orders")
    .update({
      status: "validated",
      validated_by: params.waiterId,
      validated_by_first_name: params.waiterFirstName,
      validated_at: now,
    })
    .eq("id", order.id);
}

export async function sbAddMenuItem(
  supabase: SupabaseClient,
  restaurantId: string,
  item: Omit<MenuItem, "id" | "restaurantId" | "isArchived" | "sortOrder">,
  sortOrder: number
) {
  const { data: created } = await supabase
    .from("menu_items")
    .insert({
      restaurant_id: restaurantId,
      category_id: item.categoryId,
      name: item.name,
      description: item.description,
      price_fcfa: item.priceFcfa,
      image_url: item.imageUrl,
      prep_minutes: item.prepMinutes,
      is_available: item.isAvailable,
      auto_disable_on_out_of_stock: item.autoDisableOnOutOfStock,
      sort_order: sortOrder,
    })
    .select("id")
    .single();

  if (created && item.modifierGroupIds.length > 0) {
    await supabase.from("menu_item_modifier_groups").insert(
      item.modifierGroupIds.map((gid) => ({
        restaurant_id: restaurantId,
        menu_item_id: created.id,
        modifier_group_id: gid,
      }))
    );
  }
}

export async function sbUpdateRestaurantSettings(
  supabase: SupabaseClient,
  restaurantId: string,
  patch: {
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
  }
) {
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) update.name = patch.name;
  if (patch.tagline !== undefined) update.tagline = patch.tagline;
  if (patch.address !== undefined) update.address = patch.address;
  if (patch.phone !== undefined) update.phone = patch.phone;
  if (patch.paymentMode !== undefined) update.payment_mode = patch.paymentMode;
  if (patch.autoReportEnabled !== undefined)
    update.auto_report_enabled = patch.autoReportEnabled;
  if (patch.autoReportWhatsappPhone !== undefined)
    update.auto_report_whatsapp_phone = patch.autoReportWhatsappPhone;
  if (patch.autoReportSendHour !== undefined)
    update.auto_report_send_hour = patch.autoReportSendHour;
  if (patch.autoReportWindowStart !== undefined)
    update.auto_report_window_start = patch.autoReportWindowStart;
  if (patch.autoReportWindowEnd !== undefined)
    update.auto_report_window_end = patch.autoReportWindowEnd;
  if (patch.lastAutoReportSentAt !== undefined)
    update.last_auto_report_sent_at = patch.lastAutoReportSentAt;

  await supabase.from("restaurants").update(update).eq("id", restaurantId);
}

export async function sbAddStockItem(
  supabase: SupabaseClient,
  restaurantId: string,
  params: {
    name: string;
    unit: StockUnit;
    currentQty: number;
    alertThreshold: number;
    unitCostFcfa: number;
  }
) {
  await supabase.from("stock_items").insert({
    restaurant_id: restaurantId,
    name: params.name.trim(),
    unit: params.unit,
    current_qty: params.currentQty,
    opening_qty: params.currentQty,
    alert_threshold: params.alertThreshold,
    unit_cost_fcfa: params.unitCostFcfa,
  });
}
