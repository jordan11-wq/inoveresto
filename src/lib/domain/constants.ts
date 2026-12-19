import type {
  OrderStatus,
  PaymentMethod,
  StaffRole,
  TableComputedStatus,
} from "./types";

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    shortLabel: string;
    consumerLabel: string;
    bg: string;
    text: string;
    dot: string;
  }
> = {
  pending_validation: {
    label: "À valider",
    shortLabel: "À valider",
    consumerLabel: "En attente de validation du serveur",
    bg: "bg-[#FEF6E6]",
    text: "text-[#B45309]",
    dot: "bg-[#D97706]",
  },
  awaiting_payment: {
    label: "Attente paiement",
    shortLabel: "À payer",
    consumerLabel: "En attente de confirmation du paiement",
    bg: "bg-[#F3EEFE]",
    text: "text-[#6D28D9]",
    dot: "bg-[#7C3AED]",
  },
  validated: {
    label: "Validée",
    shortLabel: "Validée",
    consumerLabel: "Commande reçue par le serveur",
    bg: "bg-[#EBF3FE]",
    text: "text-[#1D4ED8]",
    dot: "bg-[#2563EB]",
  },
  in_preparation: {
    label: "En préparation",
    shortLabel: "Cuisine",
    consumerLabel: "En cours de préparation en cuisine",
    bg: "bg-[#EBF3FE]",
    text: "text-[#1D4ED8]",
    dot: "bg-[#2563EB]",
  },
  ready: {
    label: "Prête",
    shortLabel: "Prête",
    consumerLabel: "Votre plat est prêt !",
    bg: "bg-[#E6F6EC]",
    text: "text-[#15803D]",
    dot: "bg-[#16A34A]",
  },
  on_the_way: {
    label: "En route",
    shortLabel: "En route",
    consumerLabel: "En route vers votre table",
    bg: "bg-[#E6F6EC]",
    text: "text-[#15803D]",
    dot: "bg-[#16A34A]",
  },
  served: {
    label: "Servie",
    shortLabel: "Servie",
    consumerLabel: "Plat servi — bon appétit !",
    bg: "bg-[#E8F3EF]",
    text: "text-[#154D3E]",
    dot: "bg-[#154D3E]",
  },
  refused: {
    label: "Refusée",
    shortLabel: "Refusée",
    consumerLabel: "Commande refusée",
    bg: "bg-[#FEECEB]",
    text: "text-[#DC2626]",
    dot: "bg-[#EF4444]",
  },
  cancelled: {
    label: "Annulée",
    shortLabel: "Annulée",
    consumerLabel: "Commande annulée",
    bg: "bg-[#FEECEB]",
    text: "text-[#DC2626]",
    dot: "bg-[#EF4444]",
  },
};

export const TABLE_STATUS_META: Record<
  TableComputedStatus,
  {
    label: string;
    bg: string;
    border: string;
    text: string;
    dot: string;
    priority: number;
  }
> = {
  ready_to_serve: {
    label: "À servir",
    bg: "bg-[#E6F6EC]",
    border: "border-[#86EFAC]",
    text: "text-[#15803D]",
    dot: "bg-[#16A34A]",
    priority: 1,
  },
  pending_validation: {
    label: "En attente",
    bg: "bg-[#FEF6E6]",
    border: "border-[#FCD34D]",
    text: "text-[#B45309]",
    dot: "bg-[#D97706]",
    priority: 2,
  },
  awaiting_payment: {
    label: "À encaisser",
    bg: "bg-[#F3EEFE]",
    border: "border-[#C4B5FD]",
    text: "text-[#6D28D9]",
    dot: "bg-[#7C3AED]",
    priority: 3,
  },
  in_kitchen: {
    label: "En cuisine",
    bg: "bg-[#EBF3FE]",
    border: "border-[#93C5FD]",
    text: "text-[#1D4ED8]",
    dot: "bg-[#2563EB]",
    priority: 4,
  },
  free: {
    label: "Libre",
    bg: "bg-[#F4F5F4]",
    border: "border-[#E5E7E6]",
    text: "text-[#6B7270]",
    dot: "bg-[#9CA3A1]",
    priority: 5,
  },
};

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  {
    label: string;
    shortLabel: string;
    accentBg: string;
    accentText: string;
    badgeBg: string;
    description: string;
  }
> = {
  wave: {
    label: "Wave",
    shortLabel: "Wave",
    accentBg: "bg-[#1DC4FF]",
    accentText: "text-white",
    badgeBg: "bg-[#E6F8FF] text-[#0369A1]",
    description: "Paiement mobile Wave CI",
  },
  orange_money: {
    label: "Orange Money",
    shortLabel: "Orange Money",
    accentBg: "bg-[#FF7900]",
    accentText: "text-white",
    badgeBg: "bg-[#FFF1E6] text-[#C2410C]",
    description: "Paiement mobile Orange CI",
  },
  mtn_momo: {
    label: "MTN MoMo",
    shortLabel: "MTN MoMo",
    accentBg: "bg-[#FFCB05]",
    accentText: "text-[#111817]",
    badgeBg: "bg-[#FEF9E1] text-[#A16207]",
    description: "MTN Mobile Money CI",
  },
  moov_money: {
    label: "Moov Money",
    shortLabel: "Moov Money",
    accentBg: "bg-[#0066B3]",
    accentText: "text-white",
    badgeBg: "bg-[#E8F2FC] text-[#005291]",
    description: "Moov Africa Flooz CI",
  },
  cash: {
    label: "Espèces",
    shortLabel: "Espèces",
    accentBg: "bg-brand-700",
    accentText: "text-white",
    badgeBg: "bg-[#E8F3EF] text-brand-800",
    description: "Billets FCFA avec calcul de monnaie",
  },
};

export const ROLE_META: Record<
  StaffRole,
  { label: string; route: string; badge: string }
> = {
  owner: {
    label: "Propriétaire",
    route: "/gerant",
    badge: "bg-brand-50 text-brand-800",
  },
  manager: {
    label: "Gérant",
    route: "/gerant",
    badge: "bg-brand-50 text-brand-700",
  },
  waiter: {
    label: "Serveur",
    route: "/serveur",
    badge: "bg-[#EBF3FE] text-[#1D4ED8]",
  },
  kitchen: {
    label: "Cuisine",
    route: "/cuisine",
    badge: "bg-[#FEF6E6] text-[#B45309]",
  },
  cashier: {
    label: "Caisse",
    route: "/caisse",
    badge: "bg-[#F3EEFE] text-[#6D28D9]",
  },
};

export const REFUSAL_REASONS = [
  "Fausse commande / table vide (photo QR)",
  "Plat épuisé en cuisine",
  "Erreur de commande du client",
  "Client parti avant service",
  "Autre motif",
] as const;

export const FCFA_QUICK_BILLS = [1000, 2000, 5000, 10000, 15000, 20000, 25000, 50000];

export const WAITER_REVIEW_TAGS = [
  "Poli & courtois",
  "Souriant",
  "Attentif",
  "Service rapide",
  "Bon conseil",
] as const;

export const RESTAURANT_REVIEW_TAGS = [
  "Service rapide",
  "Cadre agréable",
  "Plats délicieux",
  "Propreté impeccable",
  "Ambiance conviviale",
] as const;

export const STAR_RATING_LABELS: Record<number, string> = {
  1: "À améliorer",
  2: "Passable",
  3: "Correct",
  4: "Très bien",
  5: "Excellent !",
};
