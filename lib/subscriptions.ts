import type { CashflowTransaction, RecurringExpense } from "./types";

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Logged as "YouTube" and saved as "YouTube Premium" are the same charge; very short names match too much. */
export function sameCharge(description: string, name: string) {
  const [a, b] = [plain(description), plain(name)];
  return Math.min(a.length, b.length) >= 3 ? a.includes(b) || b.includes(a) : a === b;
}

/**
 * Subscriptions billed in a month ("2027-01"): those still to list, and the ids of
 * expenses the user already logged for one, so a charge never appears twice.
 */
export function getMonthSubscriptions(recurring: RecurringExpense[], transactions: CashflowTransaction[], month: string) {
  const logged = new Set<string>();
  const unlogged: Array<{ expense: RecurringExpense; date: string }> = [];
  const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  for (const expense of recurring) {
    if (!expense.is_subscription || !expense.is_active) continue;
    // Nothing says when an older subscription began, so months before it was entered stay as they were.
    if (month < expense.created_at.slice(0, 7)) continue;
    if (expense.frequency === "yearly" && expense.next_due_date.slice(5, 7) !== month.slice(5)) continue;
    const match = transactions.find((row) => row.transaction_type === "expense" && row.transaction_date.startsWith(month)
      && !logged.has(row.id) && sameCharge(row.description, expense.name));
    if (match) logged.add(match.id);
    else unlogged.push({ expense, date: `${month}-${String(Math.min(Number(expense.next_due_date.slice(8, 10)), lastDay)).padStart(2, "0")}` });
  }
  return { logged, unlogged: unlogged.sort((a, b) => a.date.localeCompare(b.date)) };
}
