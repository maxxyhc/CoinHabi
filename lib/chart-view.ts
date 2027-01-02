import type { FinanceMonth } from "./finance-view";
import type { Currency, RecurringExpense } from "./types";

/**
 * Works back from today's net worth, month by month, starting at the first month with records.
 * Paying off debt moves money without changing what the user is worth.
 */
export function netWorthHistory(months: FinanceMonth[], current: number) {
  const values: Array<{ key: string; value: number }> = [];
  let value = current;
  for (const month of [...months].reverse()) {
    values.unshift({ key: month.key, value });
    if (month.recorded) value -= month.saved + (month.spent["bill:debt"] ?? 0);
  }
  const first = months.findIndex((month) => month.recorded);
  return first < 0 ? [] : values.slice(first);
}

/** What each active subscription costs over a year, dearest first; the smallest are folded together past `limit`. */
export function yearlySubscriptions(recurring: RecurringExpense[], toUsd: (amount: number, currency: Currency) => number, limit = 7) {
  const rows = recurring
    .filter((item) => item.is_active && item.is_subscription)
    .map((item) => ({ id: item.id, name: item.name as string | null, count: 1, value: toUsd(item.amount, item.currency) * (item.frequency === "monthly" ? 12 : 1) }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
  if (rows.length <= limit) return rows;
  const rest = rows.slice(limit - 1);
  return [...rows.slice(0, limit - 1), { id: "rest", name: null, count: rest.length, value: rest.reduce((sum, item) => sum + item.value, 0) }];
}
