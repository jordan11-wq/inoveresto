import type { CartDraftItem, ModifierOption } from "./types";

export function computeItemUnitTotal(
  basePriceFcfa: number,
  modifiers: Array<Pick<ModifierOption, "priceDeltaFcfa">>
): number {
  const modsTotal = modifiers.reduce((sum, m) => sum + (m.priceDeltaFcfa || 0), 0);
  return Math.max(0, Math.round(basePriceFcfa + modsTotal));
}

export function computeLineTotal(
  basePriceFcfa: number,
  modifiers: Array<Pick<ModifierOption, "priceDeltaFcfa">>,
  quantity: number
): number {
  return computeItemUnitTotal(basePriceFcfa, modifiers) * Math.max(1, quantity);
}

export function computeCartTotal(items: CartDraftItem[]): number {
  return items.reduce(
    (sum, item) =>
      sum +
      computeLineTotal(
        item.menuItem.priceFcfa,
        item.selectedModifiers,
        item.quantity
      ),
    0
  );
}

export function computeChangeDue(
  amountDueFcfa: number,
  amountTenderedFcfa: number
): number {
  return Math.max(0, Math.round(amountTenderedFcfa - amountDueFcfa));
}

/**
 * Suggère des montants de billets FCFA pertinents pour un montant dû donné.
 * Ex: 15 000 F -> [15000, 20000, 25000, 30000]
 * Ex: 6 500 F  -> [6500, 7000, 10000, 15000, 20000]
 */
export function getSmartCashSuggestions(amountDueFcfa: number): number[] {
  if (amountDueFcfa <= 0) return [1000, 2000, 5000, 10000];
  const candidates = new Set<number>();
  candidates.add(amountDueFcfa);

  const nextThousand = Math.ceil(amountDueFcfa / 1000) * 1000;
  if (nextThousand > amountDueFcfa) candidates.add(nextThousand);

  const nextFiveThousand = Math.ceil(amountDueFcfa / 5000) * 5000;
  if (nextFiveThousand > amountDueFcfa) candidates.add(nextFiveThousand);

  const standardBills = [2000, 5000, 10000, 15000, 20000, 25000, 30000, 40000, 50000];
  for (const bill of standardBills) {
    if (bill > amountDueFcfa && candidates.size < 5) {
      candidates.add(bill);
    }
  }

  return Array.from(candidates)
    .sort((a, b) => a - b)
    .slice(0, 5);
}
