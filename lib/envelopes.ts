import type { CashflowTransaction, Currency, MonthlyBudget, totalBudgetCategory } from "./types";

const totalKey: typeof totalBudgetCategory = "total";

export type Envelope = { category: string; amount: number; spent: number; left: number };
export type BudgetItem = { category: string; amount: number; currency: Currency; notes: string | null };

/** Every amount is in USD. A category budgeted in two currencies is one envelope. */
export function getEnvelopes(budgets: MonthlyBudget[], transactions: CashflowTransaction[], month: string, toUsd: (amount: number, currency: Currency) => number) {
  const spentBy = new Map<string, number>();
  for (const row of transactions) {
    if (row.transaction_type !== "expense" || row.transaction_date.slice(0, 7) !== month) continue;
    spentBy.set(row.category, (spentBy.get(row.category) ?? 0) + toUsd(row.amount, row.currency));
  }
  const amounts = new Map<string, number>();
  const rows = budgets.filter((budget) => budget.month.slice(0, 7) === month).sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const row of rows) amounts.set(row.category, (amounts.get(row.category) ?? 0) + toUsd(row.amount, row.currency));
  const total = amounts.get(totalKey) ?? null;
  amounts.delete(totalKey);
  const envelopes: Envelope[] = [...amounts].map(([category, amount]) => {
    const spent = spentBy.get(category) ?? 0;
    return { category, amount, spent, left: amount - spent };
  });
  const spent = [...spentBy.values()].reduce((sum, value) => sum + value, 0);
  const assigned = envelopes.reduce((sum, item) => sum + item.amount, 0);
  return {
    envelopes,
    total,
    left: total === null ? envelopes.reduce((sum, item) => sum + item.left, 0) : total - spent,
    unassigned: total === null ? null : total - assigned,
    /** Spending in categories that have no envelope. */
    loose: new Map([...spentBy].filter(([category]) => !amounts.has(category))),
  };
}
