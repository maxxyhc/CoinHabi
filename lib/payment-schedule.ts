import type { Debt, RecurringExpense } from "./types";

export type DueItems = { debts: Debt[]; recurring: RecurringExpense[] };

export function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const parseLocalDate = (value: string) => new Date(`${value}T00:00:00`);

function adjustedDueDay(day: number, target: Date) {
  return Math.min(day, new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate());
}

function isMonthlyDueOn(referenceDate: string, target: Date) {
  return target.getDate() === adjustedDueDay(parseLocalDate(referenceDate).getDate(), target);
}

export function isRecurringDueOn(expense: RecurringExpense, target: Date) {
  return isMonthlyDueOn(expense.next_due_date, target)
    && (expense.frequency !== "yearly" || target.getMonth() === parseLocalDate(expense.next_due_date).getMonth());
}

export function buildPaymentSchedule(days: Date[], recurringExpenses: RecurringExpense[], debts: Debt[]) {
  const schedule = new Map<string, DueItems>();
  for (const day of days) {
    const recurring = recurringExpenses.filter((expense) => expense.is_active && isRecurringDueOn(expense, day));
    const due = debts.filter((debt) => debt.is_active && isMonthlyDueOn(debt.next_payment_date, day));
    if (recurring.length || due.length) schedule.set(localDateKey(day), { debts: due, recurring });
  }
  return schedule;
}

/** The first payment on or after a date, looking a year ahead so yearly bills are found too. */
export function nextPayment(from: string, recurringExpenses: RecurringExpense[], debts: Debt[]) {
  const start = parseLocalDate(from);
  for (let offset = 0; offset <= 366; offset += 1) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    const due = buildPaymentSchedule([day], recurringExpenses, debts).get(localDateKey(day));
    if (due) return { date: localDateKey(day), item: due.recurring[0] ?? due.debts[0] };
  }
  return null;
}
