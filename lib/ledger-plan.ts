import type { CashflowTransactionInput, Debt, DebtInput, DebtType, RecurringExpense, RecurringExpenseInput, SubscriptionUsageStatus } from "./types";

export type PlanKind = "once" | "monthly" | "yearly" | "debt";

/** What the ledger form needs beyond a one-off record: a bill that repeats, or money owed. */
export type Plan = {
  kind: PlanKind;
  source: RecurringExpense | Debt | null;
  /** The due date the form opened with. */
  shownDate: string;
  category: string;
  usage: SubscriptionUsageStatus;
  active: boolean;
  debtType: DebtType;
  remaining: string;
  original: string;
  rate: string;
  lender: string;
};

export const recurringKinds = ["subscription", "rent", "mortgage", "insurance", "utilities", "phone", "loan_payment", "membership", "other_recurring"] as const;
export const debtKinds: DebtType[] = ["credit_card", "mortgage", "car_loan", "student_loan", "personal_loan", "other"];

export const emptyPlan: Plan = { kind: "once", source: null, shownDate: "", category: "subscription", usage: "active", active: true, debtType: "credit_card", remaining: "", original: "", rate: "", lender: "" };

export const isDebt = (source: RecurringExpense | Debt): source is Debt => "debt_type" in source;

export function planFrom(source: RecurringExpense | Debt, shownDate: string): Plan {
  const base = { ...emptyPlan, source, shownDate, active: source.is_active };
  // A zero was never filled in, so it opens as an empty box.
  const text = (value: number) => value ? String(value) : "";
  return isDebt(source)
    ? { ...base, kind: "debt", debtType: source.debt_type, remaining: text(source.remaining_principal), original: text(source.original_principal), rate: text(source.interest_rate), lender: source.lender ?? "" }
    : { ...base, kind: source.frequency, category: source.category, usage: source.usage_status ?? "active" };
}

export function missingFrom(form: CashflowTransactionInput, kind: PlanKind) {
  if (kind !== "once" && !form.description.trim()) return "name";
  // A credit card can be kept for its due day alone.
  return kind !== "debt" && !(Number(form.amount) > 0) ? "amount" : null;
}

/** An untouched date keeps the stored one: a bill due on the 31st shows as the 28th in February. */
const dueDate = (form: CashflowTransactionInput, plan: Plan, stored?: string) => stored && form.transaction_date === plan.shownDate ? stored : form.transaction_date;

export function toRecurringInput(form: CashflowTransactionInput, plan: Plan): RecurringExpenseInput {
  const source = plan.source && !isDebt(plan.source) ? plan.source : null;
  return {
    name: form.description,
    amount: form.amount,
    currency: form.currency,
    category: plan.category,
    frequency: plan.kind === "yearly" ? "yearly" : "monthly",
    next_due_date: dueDate(form, plan, source?.next_due_date),
    payment_method: source?.payment_method ?? "",
    is_active: plan.active,
    is_subscription: plan.category === "subscription" || Boolean(source?.is_subscription && source.category === plan.category),
    usage_status: plan.usage,
    reminder_days: String(source?.reminder_days ?? 3),
    notes: form.notes,
  };
}

export function toDebtInput(form: CashflowTransactionInput, plan: Plan): DebtInput {
  return {
    name: form.description,
    debt_type: plan.debtType,
    original_principal: plan.original || plan.remaining,
    remaining_principal: plan.remaining,
    currency: form.currency,
    interest_rate: plan.rate,
    minimum_payment: form.amount,
    next_payment_date: dueDate(form, plan, plan.source && isDebt(plan.source) ? plan.source.next_payment_date : undefined),
    lender: plan.lender,
    is_active: plan.active,
    notes: form.notes,
  };
}
