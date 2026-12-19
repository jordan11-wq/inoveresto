export type PaymentMode = "postpaid" | "prepaid";

export type StaffRole = "owner" | "manager" | "waiter" | "kitchen" | "cashier";

export type SubscriptionPlan = "starter" | "pro" | "hotel";
export type SubscriptionStatus = "trial" | "active" | "past_due" | "suspended";

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  logoUrl?: string;
  address: string;
  phone: string;
  paymentMode: PaymentMode;
  subscriptionPlan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  subscriptionPriceFcfa: number;
  subscriptionEndsAt: string;
  isActive: boolean;
  // Configuration du rapport automatique du soir (WhatsApp + PDF)
  autoReportEnabled: boolean;
  autoReportWhatsappPhone: string;
  autoReportSendHour: number; // 0..23 (Africa/Abidjan)
  autoReportWindowStart: string; // ex: "06:00" ou "00:00"
  autoReportWindowEnd: string; // ex: "23:00" ou "00:00"
  lastAutoReportSentAt?: string;
}

export interface StaffMember {
  id: string;
  restaurantId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: StaffRole;
  isActive: boolean;
  createdAt: string;
}

export interface RestaurantTable {
  id: string;
  restaurantId: string;
  number: number;
  label: string;
  zone: string;
  capacity: number;
  qrToken: string;
  assignedWaiterId?: string;
  isActive: boolean;
}

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export type ModifierType = "addition" | "removal" | "choice";

export interface ModifierOption {
  id: string;
  restaurantId: string;
  groupId: string;
  name: string;
  priceDeltaFcfa: number;
  isAvailable: boolean;
  sortOrder: number;
}

export interface ModifierGroup {
  id: string;
  restaurantId: string;
  name: string;
  type: ModifierType;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  options: ModifierOption[];
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string;
  priceFcfa: number;
  imageUrl: string;
  prepMinutes: number;
  isAvailable: boolean;
  outOfStockReason?: "manual_kitchen" | "auto_stock" | null;
  autoDisableOnOutOfStock: boolean;
  modifierGroupIds: string[];
  sortOrder: number;
  isArchived: boolean;
}

export type BillStatus =
  | "open"
  | "payment_pending"
  | "paid"
  | "cancelled"
  | "unpaid_closed";

export interface Bill {
  id: string;
  restaurantId: string;
  tableId: string;
  sessionToken: string;
  status: BillStatus;
  totalFcfa: number;
  paidFcfa: number;
  openedAt: string;
  closedAt?: string;
  closedByStaffId?: string;
  closeNote?: string;
}

export type OrderStatus =
  | "pending_validation"
  | "awaiting_payment"
  | "validated"
  | "in_preparation"
  | "ready"
  | "on_the_way"
  | "served"
  | "refused"
  | "cancelled";

export type OrderSource = "qr_consumer" | "waiter_proxy";

export interface OrderItemModifier {
  id: string;
  modifierOptionId: string;
  name: string;
  type: ModifierType;
  priceDeltaFcfa: number;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  itemName: string;
  unitPriceFcfa: number;
  quantity: number;
  lineTotalFcfa: number;
  itemNote?: string;
  modifiers: OrderItemModifier[];
}

export interface Order {
  id: string;
  restaurantId: string;
  billId: string;
  tableId: string;
  orderNumber: string;
  source: OrderSource;
  status: OrderStatus;
  subtotalFcfa: number;
  consumerNote?: string;
  items: OrderItem[];
  createdAt: string;
  createdByStaffId?: string;
  validatedByStaffId?: string;
  validatedByFirstName?: string;
  validatedAt?: string;
  preparedByStaffId?: string;
  prepStartedAt?: string;
  readyAt?: string;
  onTheWayAt?: string;
  servedByStaffId?: string;
  servedByFirstName?: string;
  servedAt?: string;
  consumerReceivedAt?: string;
  cancelledByStaffId?: string;
  cancelledByName?: string;
  cancelledAt?: string;
  cancelReason?: string;
}

export type PaymentMethod =
  | "wave"
  | "orange_money"
  | "mtn_momo"
  | "moov_money"
  | "cash";

export type PaymentStatus = "declared" | "confirmed" | "rejected";

export interface Payment {
  id: string;
  restaurantId: string;
  billId: string;
  tableId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountDueFcfa: number;
  amountTenderedFcfa?: number;
  changeDueFcfa: number;
  declaredAt: string;
  confirmedByStaffId?: string;
  confirmedByName?: string;
  confirmedAt?: string;
  rejectionReason?: string;
  // Traçabilité du serveur qui a suivi/servi la table jusqu'à l'encaissement
  waiterStaffId?: string;
  waiterName?: string;
  // Vrai quand un paiement espèces nécessite de préparer la monnaie pour le serveur
  changePending?: boolean;
}

export type StockUnit = "unit" | "portion" | "kg" | "g" | "l" | "cl";

export interface StockItem {
  id: string;
  restaurantId: string;
  name: string;
  unit: StockUnit;
  currentQty: number;
  openingQty: number;
  alertThreshold: number;
  unitCostFcfa: number;
  updatedAt: string;
}

export interface RecipeIngredient {
  id: string;
  restaurantId: string;
  menuItemId?: string;
  modifierOptionId?: string;
  stockItemId: string;
  qtyRequired: number;
}

export type StockMovementType =
  | "sale_deduction"
  | "restock"
  | "waste"
  | "inventory_adjustment"
  | "cancel_restore";

export interface StockMovement {
  id: string;
  restaurantId: string;
  stockItemId: string;
  type: StockMovementType;
  qtyDelta: number;
  qtyAfter: number;
  orderId?: string;
  note?: string;
  createdByStaffId?: string;
  createdAt: string;
}

export interface InventoryCountLine {
  stockItemId: string;
  theoreticalQty: number;
  actualQty: number;
  varianceQty: number;
  varianceValueFcfa: number;
}

export interface AuditLog {
  id: string;
  restaurantId: string;
  actorStaffId?: string;
  actorName: string;
  actorRole: StaffRole | "consumer" | "system";
  entityType:
    | "order"
    | "bill"
    | "payment"
    | "menu_item"
    | "stock"
    | "settings"
    | "review";
  entityId: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface CustomerReview {
  id: string;
  restaurantId: string;
  billId: string;
  tableId: string;
  tableLabel: string;
  waiterStaffId?: string;
  waiterName?: string;
  /** Note du serveur (1 à 5 étoiles) */
  waiterRating?: number;
  /** Qualités du serveur sélectionnées par le client */
  waiterTags: string[];
  /** Note globale du restaurant (1 à 5 étoiles) */
  restaurantRating: number;
  /** Rapidité du service (1 à 5 étoiles) */
  serviceSpeedRating?: number;
  /** Cadre & accueil agréable (1 à 5 étoiles) */
  ambianceRating?: number;
  /** Qualités du restaurant sélectionnées par le client */
  restaurantTags: string[];
  /** Commentaire libre optionnel */
  comment?: string;
  createdAt: string;
}

export type TableComputedStatus =
  | "free"
  | "pending_validation"
  | "in_kitchen"
  | "ready_to_serve"
  | "awaiting_payment";

export interface CartDraftItem {
  draftId: string;
  menuItem: MenuItem;
  quantity: number;
  selectedModifiers: ModifierOption[];
  note: string;
}
