import type {
  Bill,
  Order,
  OrderStatus,
  Payment,
  StaffRole,
  TableComputedStatus,
} from "./types";

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_validation: ["validated", "refused"],
  awaiting_payment: ["validated", "refused", "cancelled"],
  validated: ["in_preparation", "cancelled"],
  in_preparation: ["ready", "cancelled"],
  ready: ["on_the_way", "served", "cancelled"],
  on_the_way: ["served", "cancelled"],
  served: ["cancelled"],
  refused: [],
  cancelled: [],
};

export function canTransitionOrder(
  from: OrderStatus,
  to: OrderStatus
): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canRolePerformTransition(
  role: StaffRole,
  to: OrderStatus
): boolean {
  if (role === "owner" || role === "manager") return true;
  switch (to) {
    case "validated":
      return role === "waiter" || role === "cashier";
    case "refused":
      return role === "waiter" || role === "cashier";
    case "in_preparation":
    case "ready":
      return role === "kitchen";
    case "on_the_way":
    case "served":
      return role === "waiter";
    case "cancelled":
      return role === "waiter";
    default:
      return false;
  }
}

const UNSERVED_KITCHEN_STATUSES: OrderStatus[] = [
  "pending_validation",
  "awaiting_payment",
  "validated",
  "in_preparation",
  "ready",
  "on_the_way",
];

export function computeTableStatus(
  tableId: string,
  bills: Bill[],
  orders: Order[],
  payments: Payment[]
): {
  status: TableComputedStatus;
  activeBill?: Bill;
  activeOrders: Order[];
  pendingPayments: Payment[];
  remainingFcfa: number;
} {
  // 1. Cherche une addition ouverte ou en attente de paiement
  let activeBill = bills.find(
    (b) =>
      b.tableId === tableId &&
      (b.status === "open" || b.status === "payment_pending")
  );

  // 2. Mode prepaid (fast-food) : une addition déjà payée reste active tant que ses plats ne sont pas encore servis !
  if (!activeBill) {
    activeBill = bills.find(
      (b) =>
        b.tableId === tableId &&
        b.status === "paid" &&
        orders.some(
          (o) =>
            o.billId === b.id && UNSERVED_KITCHEN_STATUSES.includes(o.status)
        )
    );
  }

  if (!activeBill) {
    return {
      status: "free",
      activeOrders: [],
      pendingPayments: [],
      remainingFcfa: 0,
    };
  }

  const activeOrders = orders.filter(
    (o) =>
      o.billId === activeBill!.id &&
      o.status !== "refused" &&
      o.status !== "cancelled"
  );

  const pendingPayments = payments.filter(
    (p) => p.billId === activeBill!.id && p.status === "declared"
  );

  const remainingFcfa = Math.max(0, activeBill.totalFcfa - activeBill.paidFcfa);

  if (activeOrders.some((o) => o.status === "ready")) {
    return {
      status: "ready_to_serve",
      activeBill,
      activeOrders,
      pendingPayments,
      remainingFcfa,
    };
  }

  if (
    activeOrders.some(
      (o) =>
        o.status === "pending_validation" || o.status === "awaiting_payment"
    )
  ) {
    return {
      status: "pending_validation",
      activeBill,
      activeOrders,
      pendingPayments,
      remainingFcfa,
    };
  }

  if (
    activeOrders.some(
      (o) =>
        o.status === "validated" ||
        o.status === "in_preparation" ||
        o.status === "on_the_way"
    )
  ) {
    return {
      status: "in_kitchen",
      activeBill,
      activeOrders,
      pendingPayments,
      remainingFcfa,
    };
  }

  if (remainingFcfa > 0 || pendingPayments.length > 0) {
    return {
      status: "awaiting_payment",
      activeBill,
      activeOrders,
      pendingPayments,
      remainingFcfa,
    };
  }

  return {
    status: "free",
    activeBill,
    activeOrders,
    pendingPayments,
    remainingFcfa,
  };
}
