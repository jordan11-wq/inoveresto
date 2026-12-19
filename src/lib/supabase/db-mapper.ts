import type {
  AuditLog,
  Bill,
  CustomerReview,
  MenuCategory,
  MenuItem,
  ModifierGroup,
  ModifierOption,
  Order,
  OrderItem,
  OrderItemModifier,
  Payment,
  RecipeIngredient,
  Restaurant,
  RestaurantTable,
  StaffMember,
  StockItem,
  StockMovement,
} from "../domain/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export function mapRestaurant(r: Row): Restaurant {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    tagline: r.tagline || "",
    logoUrl: r.logo_url || undefined,
    address: r.address || "",
    phone: r.phone || "",
    paymentMode: r.payment_mode || "postpaid",
    subscriptionPlan: r.subscription_plan || "pro",
    subscriptionStatus: r.subscription_status || "trial",
    subscriptionPriceFcfa: Number(r.subscription_price_fcfa ?? 35000),
    subscriptionEndsAt: r.subscription_ends_at || new Date().toISOString(),
    isActive: Boolean(r.is_active ?? true),
    autoReportEnabled: Boolean(r.auto_report_enabled ?? true),
    autoReportWhatsappPhone: r.auto_report_whatsapp_phone || r.phone || "",
    autoReportSendHour: Number(r.auto_report_send_hour ?? 23),
    autoReportWindowStart: r.auto_report_window_start || "06:00",
    autoReportWindowEnd: r.auto_report_window_end || "23:00",
    lastAutoReportSentAt: r.last_auto_report_sent_at || undefined,
  };
}

export function mapStaffMember(s: Row): StaffMember {
  return {
    id: s.id,
    restaurantId: s.restaurant_id,
    firstName: s.first_name,
    lastName: s.last_name,
    email: s.email,
    phone: s.phone || "",
    role: s.role,
    isActive: Boolean(s.is_active ?? true),
    createdAt: s.created_at || new Date().toISOString(),
  };
}

export function mapTable(t: Row): RestaurantTable {
  return {
    id: t.id,
    restaurantId: t.restaurant_id,
    number: Number(t.table_number),
    label: t.label,
    zone: t.zone || "Salle",
    capacity: Number(t.capacity ?? 4),
    qrToken: t.qr_token,
    assignedWaiterId: t.assigned_waiter_id || undefined,
    isActive: Boolean(t.is_active ?? true),
  };
}

export function mapCategory(c: Row): MenuCategory {
  return {
    id: c.id,
    restaurantId: c.restaurant_id,
    name: c.name,
    sortOrder: Number(c.sort_order ?? 0),
    isActive: Boolean(c.is_active ?? true),
  };
}

export function mapModifierGroups(
  groups: Row[],
  options: Row[]
): ModifierGroup[] {
  return groups.map((g) => ({
    id: g.id,
    restaurantId: g.restaurant_id,
    name: g.name,
    type: g.type,
    isRequired: Boolean(g.is_required),
    minSelect: Number(g.min_select ?? 0),
    maxSelect: Number(g.max_select ?? 5),
    options: options
      .filter((o) => o.group_id === g.id)
      .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
      .map(
        (o): ModifierOption => ({
          id: o.id,
          restaurantId: o.restaurant_id,
          groupId: o.group_id,
          name: o.name,
          priceDeltaFcfa: Number(o.price_delta_fcfa ?? 0),
          isAvailable: Boolean(o.is_available ?? true),
          sortOrder: Number(o.sort_order ?? 0),
        })
      ),
  }));
}

export function mapMenuItems(items: Row[], links: Row[]): MenuItem[] {
  return items.map((m) => ({
    id: m.id,
    restaurantId: m.restaurant_id,
    categoryId: m.category_id,
    name: m.name,
    description: m.description || "",
    priceFcfa: Number(m.price_fcfa ?? 0),
    imageUrl: m.image_url || "/images/menu/poulet-braise.jpg",
    prepMinutes: Number(m.prep_minutes ?? 15),
    isAvailable: Boolean(m.is_available ?? true),
    outOfStockReason: m.out_of_stock_reason || null,
    autoDisableOnOutOfStock: Boolean(m.auto_disable_on_out_of_stock ?? true),
    modifierGroupIds: links
      .filter((l) => l.menu_item_id === m.id)
      .map((l) => l.modifier_group_id),
    sortOrder: Number(m.sort_order ?? 0),
    isArchived: Boolean(m.is_archived ?? false),
  }));
}

export function mapBill(b: Row): Bill {
  return {
    id: b.id,
    restaurantId: b.restaurant_id,
    tableId: b.table_id,
    sessionToken: b.session_token,
    status: b.status,
    totalFcfa: Number(b.total_fcfa ?? 0),
    paidFcfa: Number(b.paid_fcfa ?? 0),
    openedAt: b.opened_at,
    closedAt: b.closed_at || undefined,
    closedByStaffId: b.closed_by || undefined,
    closeNote: b.close_note || undefined,
  };
}

export function mapOrders(
  orders: Row[],
  items: Row[],
  modifiers: Row[]
): Order[] {
  const modsByItem = new Map<string, OrderItemModifier[]>();
  for (const m of modifiers) {
    const list = modsByItem.get(m.order_item_id) || [];
    list.push({
      id: m.id,
      modifierOptionId: m.modifier_option_id,
      name: m.modifier_name_snapshot,
      type: m.modifier_type_snapshot,
      priceDeltaFcfa: Number(m.price_delta_fcfa ?? 0),
    });
    modsByItem.set(m.order_item_id, list);
  }

  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const it of items) {
    const list = itemsByOrder.get(it.order_id) || [];
    list.push({
      id: it.id,
      menuItemId: it.menu_item_id,
      itemName: it.item_name_snapshot,
      unitPriceFcfa: Number(it.unit_price_fcfa ?? 0),
      quantity: Number(it.quantity ?? 1),
      lineTotalFcfa: Number(it.line_total_fcfa ?? 0),
      itemNote: it.item_note || undefined,
      modifiers: modsByItem.get(it.id) || [],
    });
    itemsByOrder.set(it.order_id, list);
  }

  return orders.map((o) => ({
    id: o.id,
    restaurantId: o.restaurant_id,
    billId: o.bill_id,
    tableId: o.table_id,
    orderNumber: o.order_number,
    source: o.source,
    status: o.status,
    subtotalFcfa: Number(o.subtotal_fcfa ?? 0),
    consumerNote: o.consumer_note || undefined,
    items: itemsByOrder.get(o.id) || [],
    createdAt: o.created_at,
    createdByStaffId: o.created_by_staff_id || undefined,
    validatedByStaffId: o.validated_by || undefined,
    validatedByFirstName: o.validated_by_first_name || undefined,
    validatedAt: o.validated_at || undefined,
    preparedByStaffId: o.prepared_by || undefined,
    prepStartedAt: o.prep_started_at || undefined,
    readyAt: o.ready_at || undefined,
    onTheWayAt: o.on_the_way_at || undefined,
    servedByStaffId: o.served_by || undefined,
    servedByFirstName: o.served_by_first_name || undefined,
    servedAt: o.served_at || undefined,
    consumerReceivedAt: o.consumer_received_at || undefined,
    cancelledByStaffId: o.cancelled_by || undefined,
    cancelledByName: o.cancelled_by_name || undefined,
    cancelledAt: o.cancelled_at || undefined,
    cancelReason: o.cancel_reason || undefined,
  }));
}

export function mapPayment(p: Row): Payment {
  return {
    id: p.id,
    restaurantId: p.restaurant_id,
    billId: p.bill_id,
    tableId: p.table_id,
    method: p.method,
    status: p.status,
    amountDueFcfa: Number(p.amount_due_fcfa ?? 0),
    amountTenderedFcfa:
      p.amount_tendered_fcfa !== null && p.amount_tendered_fcfa !== undefined
        ? Number(p.amount_tendered_fcfa)
        : undefined,
    changeDueFcfa: Number(p.change_due_fcfa ?? 0),
    declaredAt: p.declared_at,
    confirmedByStaffId: p.confirmed_by || undefined,
    confirmedByName: p.confirmed_by_name || undefined,
    confirmedAt: p.confirmed_at || undefined,
    rejectionReason: p.rejection_reason || undefined,
    waiterStaffId: p.waiter_staff_id || undefined,
    waiterName: p.waiter_name || undefined,
    changePending: Boolean(p.change_pending ?? false),
  };
}

export function mapReview(
  r: Row,
  tables: RestaurantTable[]
): CustomerReview {
  const table = tables.find((t) => t.id === r.table_id);
  return {
    id: r.id,
    restaurantId: r.restaurant_id,
    billId: r.bill_id,
    tableId: r.table_id,
    tableLabel: table?.label || "Table",
    waiterStaffId: r.waiter_staff_id || undefined,
    waiterName: r.waiter_name || undefined,
    waiterRating:
      r.waiter_rating !== null && r.waiter_rating !== undefined
        ? Number(r.waiter_rating)
        : undefined,
    waiterTags: Array.isArray(r.waiter_tags) ? r.waiter_tags : [],
    restaurantRating: Number(r.restaurant_rating ?? 5),
    serviceSpeedRating:
      r.service_speed_rating !== null && r.service_speed_rating !== undefined
        ? Number(r.service_speed_rating)
        : undefined,
    ambianceRating:
      r.ambiance_rating !== null && r.ambiance_rating !== undefined
        ? Number(r.ambiance_rating)
        : undefined,
    restaurantTags: Array.isArray(r.restaurant_tags) ? r.restaurant_tags : [],
    comment: r.comment || undefined,
    createdAt: r.created_at,
  };
}

export function mapStockItem(s: Row): StockItem {
  return {
    id: s.id,
    restaurantId: s.restaurant_id,
    name: s.name,
    unit: s.unit,
    currentQty: Number(s.current_qty ?? 0),
    openingQty: Number(s.opening_qty ?? 0),
    alertThreshold: Number(s.alert_threshold ?? 5),
    unitCostFcfa: Number(s.unit_cost_fcfa ?? 0),
    updatedAt: s.updated_at || new Date().toISOString(),
  };
}

export function mapRecipe(r: Row): RecipeIngredient {
  return {
    id: r.id,
    restaurantId: r.restaurant_id,
    menuItemId: r.menu_item_id || undefined,
    modifierOptionId: r.modifier_option_id || undefined,
    stockItemId: r.stock_item_id,
    qtyRequired: Number(r.qty_required ?? 1),
  };
}

export function mapStockMovement(m: Row): StockMovement {
  return {
    id: m.id,
    restaurantId: m.restaurant_id,
    stockItemId: m.stock_item_id,
    type: m.type,
    qtyDelta: Number(m.qty_delta ?? 0),
    qtyAfter: Number(m.qty_after ?? 0),
    orderId: m.order_id || undefined,
    note: m.note || undefined,
    createdByStaffId: m.created_by || undefined,
    createdAt: m.created_at,
  };
}

export function mapAuditLog(a: Row): AuditLog {
  return {
    id: a.id,
    restaurantId: a.restaurant_id,
    actorStaffId: a.actor_staff_id || undefined,
    actorName: a.actor_name,
    actorRole: a.actor_role,
    entityType: a.entity_type,
    entityId: a.entity_id,
    action: a.action,
    summary: a.summary,
    createdAt: a.created_at,
  };
}

export function isUuid(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}
