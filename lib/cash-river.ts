import type { CashflowTransaction, Currency, Debt, RecurringExpense } from "./types";

export type RiverGroup = "spending" | "recurring" | "debts";
/** Where one branch ends: a spending category, a bill, a debt, or what was folded together. */
export type RiverLeaf = { key: string; group: RiverGroup; name: string | null; value: number; ids: string[] };
export type CashRiver = {
  income: number; spending: number; recurring: number; debts: number; left: number;
  /** Share of income already promised to bills and debts; null without income. */
  pressure: number | null;
  leaves: RiverLeaf[];
};

const shown: Record<RiverGroup, number> = { recurring: 3, debts: 3, spending: 6 };

export function lastMonths(month: string, count: number) {
  const [year, index] = month.split("-").map(Number);
  return Array.from({ length: count }, (_, offset) => {
    const date = new Date(year, index - count + offset, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  });
}

/** Income and spending come from the records; bills and debts are what is due each month at today's amounts. */
export function getCashRiver({ debts, months, recurringExpenses, toUsd, transactions }: {
  debts: Debt[]; months: string[]; recurringExpenses: RecurringExpense[]; toUsd: (amount: number, currency: Currency) => number; transactions: CashflowTransaction[];
}): CashRiver {
  const rows = transactions.filter((row) => months.includes(row.transaction_date.slice(0, 7)));
  // Months before the first record would add bills with no income beside them.
  const times = months.length === 1 ? 1 : new Set(rows.map((row) => row.transaction_date.slice(0, 7))).size;
  let income = 0;
  const categories = new Map<string, number>();
  for (const row of rows) {
    const value = toUsd(row.amount, row.currency);
    if (row.transaction_type === "income") income += value;
    else categories.set(row.category, (categories.get(row.category) ?? 0) + value);
  }
  const groups: Record<RiverGroup, RiverLeaf[]> = {
    recurring: recurringExpenses.filter((item) => item.is_active).map((item) => ({
      key: item.id, group: "recurring", name: item.name, ids: [item.id],
      value: toUsd(item.amount, item.currency) / (item.frequency === "yearly" ? 12 : 1) * times,
    })),
    debts: debts.filter((item) => item.is_active).map((item) => ({
      key: item.id, group: "debts", name: item.name, ids: [item.id], value: toUsd(item.minimum_payment, item.currency) * times,
    })),
    spending: [...categories].map(([id, value]) => ({ key: id, group: "spending", name: id, ids: [id], value })),
  };
  const total = (group: RiverGroup) => groups[group].reduce((sum, leaf) => sum + leaf.value, 0);
  const sums = { spending: total("spending"), recurring: total("recurring"), debts: total("debts") };
  const leaves = (["recurring", "debts", "spending"] as const).flatMap((group) => {
    const ranked = groups[group].filter((leaf) => leaf.value > 0).sort((a, b) => b.value - a.value);
    if (ranked.length <= shown[group]) return ranked;
    const rest = ranked.slice(shown[group] - 1);
    return [...ranked.slice(0, shown[group] - 1), {
      key: `rest-${group}`, group, name: null, ids: rest.flatMap((leaf) => leaf.ids), value: rest.reduce((sum, leaf) => sum + leaf.value, 0),
    }];
  });
  const fixed = sums.recurring + sums.debts;
  return { income, ...sums, left: income - sums.spending - fixed, pressure: income > 0 ? fixed / income * 100 : null, leaves };
}
