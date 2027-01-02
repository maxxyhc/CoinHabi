import { sameCharge } from "./subscriptions";
import type { CashflowTransaction, Currency, Debt, RecurringExpense } from "./types";

/** Bills that are not logged expenses get their own groups, next to the ledger's categories. */
export const billGroups = ["bill:debt", "bill:subscription", "bill:fixed"] as const;

export type FinanceMonth = {
  /** "2027-01" */
  key: string;
  income: number;
  spent: Record<string, number>;
  out: number;
  saved: number;
  /** Logged spending that is not one of the saved bills. */
  everyday: number;
  /** The part of `everyday` that could be cut back. */
  flexible: number;
  /** False when nothing was logged: bills alone would make the month look cheap. */
  recorded: boolean;
};

type Ledger = {
  debts: Debt[];
  recurring: RecurringExpense[];
  transactions: CashflowTransaction[];
  today: Date;
  toUsd: (amount: number, currency: Currency) => number;
};

const flexibleCategories = ["food", "transport", "shopping", "entertainment"];
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
const average = (values: number[]) => values.length ? total(values) / values.length : 0;

function billGroup(expense: RecurringExpense) {
  if (expense.is_subscription) return "bill:subscription";
  return expense.category === "rent" || expense.category === "mortgage" ? "housing" : "bill:fixed";
}

/** The last twelve months, oldest first, ending with the current one. Amounts are in USD. */
export function buildFinanceYear({ debts, recurring, transactions, today, toUsd }: Ledger): FinanceMonth[] {
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - 11 + index, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const rows = transactions.filter((row) => row.transaction_date.startsWith(key));
    const expenses = rows.filter((row) => row.transaction_type === "expense" && row.category !== "investment");
    const spent: Record<string, number> = {};
    const add = (group: string, amount: number) => { spent[group] = (spent[group] ?? 0) + amount; };
    for (const row of expenses) add(row.category, toUsd(row.amount, row.currency));

    // A bill the user also logged is already counted above, under the category they chose.
    const matched = new Set<string>();
    const addBill = (name: string, createdAt: string, group: string, amount: number) => {
      // Nothing says when an older bill began, so months before it was entered stay as they were.
      if (key < createdAt.slice(0, 7)) return;
      const logged = expenses.find((row) => !matched.has(row.id) && sameCharge(row.description, name));
      if (logged) matched.add(logged.id);
      else add(group, amount);
    };
    for (const bill of recurring) {
      if (!bill.is_active || (bill.frequency === "yearly" && bill.next_due_date.slice(5, 7) !== key.slice(5))) continue;
      addBill(bill.name, bill.created_at, billGroup(bill), toUsd(bill.amount, bill.currency));
    }
    for (const debt of debts) {
      if (debt.is_active) addBill(debt.name, debt.created_at, "bill:debt", toUsd(debt.minimum_payment, debt.currency));
    }

    const everydayRows = expenses.filter((row) => !matched.has(row.id));
    const income = total(rows.filter((row) => row.transaction_type === "income").map((row) => toUsd(row.amount, row.currency)));
    const out = total(Object.values(spent));
    return {
      key,
      income,
      spent,
      out,
      saved: income - out,
      everyday: total(everydayRows.map((row) => toUsd(row.amount, row.currency))),
      flexible: total(everydayRows.filter((row) => flexibleCategories.includes(row.category)).map((row) => toUsd(row.amount, row.currency))),
      recorded: rows.length > 0,
    };
  });
}

/** What a category normally costs, from the other finished months since it first appeared. Null without any. */
export function usualSpending(months: FinanceMonth[], category: string, exceptKey: string) {
  const first = months.findIndex((month) => category in month.spent);
  const others = months.slice(0, -1).filter((month, index) => index >= first && month.recorded && month.key !== exceptKey);
  return first >= 0 && others.length ? average(others.map((month) => month.spent[category] ?? 0)) : null;
}

/** Monthly cost of living: everyday spending from finished months plus today's bills. */
export function monthlyNeed(months: FinanceMonth[], { debts, recurring, today, toUsd }: Omit<Ledger, "transactions">) {
  const finished = months.slice(0, -1).filter((month) => month.recorded);
  const current = months[months.length - 1];
  // With only the current month on record, stretch it to a full one.
  const stretch = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() / today.getDate();
  const bills = total(recurring.filter((bill) => bill.is_active).map((bill) => toUsd(bill.amount, bill.currency) / (bill.frequency === "yearly" ? 12 : 1)))
    + total(debts.filter((debt) => debt.is_active).map((debt) => toUsd(debt.minimum_payment, debt.currency)));
  const everyday = finished.length ? average(finished.map((month) => month.everyday)) : current.everyday * stretch;
  const flexible = finished.length ? average(finished.map((month) => month.flexible)) : current.flexible * stretch;
  return { need: everyday + bills, flexible, finishedMonths: finished.length };
}

export const runwayEvents = ["stocks", "crypto", "emergency", "essentials"] as const;
export type RunwayEvent = (typeof runwayEvents)[number];
export type RunwayAssets = { tw: number; us: number; crypto: number };

/** How many months the investments last if they are sold bit by bit to live on. */
export function runway(assets: RunwayAssets, cost: { need: number; flexible: number }, emergency: number, events: ReadonlySet<RunwayEvent>) {
  const stocks = events.has("stocks") ? 0.7 : 1;
  const dropped = { tw: assets.tw * stocks, us: assets.us * stocks, crypto: assets.crypto * (events.has("crypto") ? 0.5 : 1) };
  const value = dropped.tw + dropped.us + dropped.crypto;
  const kept = value > 0 && events.has("emergency") ? Math.max(0, 1 - emergency / value) : 1;
  const need = cost.need - (events.has("essentials") ? cost.flexible * 0.4 : 0);
  return {
    assets: { tw: dropped.tw * kept, us: dropped.us * kept, crypto: dropped.crypto * kept },
    need,
    months: need > 0 ? (value * kept) / need : null,
  };
}
