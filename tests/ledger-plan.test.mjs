import assert from "node:assert/strict";
import test from "node:test";
import { emptyPlan, missingFrom, planFrom, toDebtInput, toRecurringInput } from "../lib/ledger-plan.ts";

const form = { transaction_type: "expense", amount: "500", currency: "TWD", category: "food", description: "Rent", transaction_date: "2027-02-28", payment_method: "", notes: "" };
const rent = { id: "r", name: "Rent", amount: 500, currency: "TWD", category: "rent", frequency: "monthly", next_due_date: "2026-12-31", payment_method: "Bank", is_active: true, is_subscription: false, usage_status: "active", reminder_days: 7, notes: null };

test("a bill due on the 31st keeps its day when only the amount changes", () => {
  const plan = planFrom(rent, "2027-02-28");
  assert.equal(toRecurringInput(form, plan).next_due_date, "2026-12-31");
  assert.equal(toRecurringInput({ ...form, transaction_date: "2027-02-10" }, plan).next_due_date, "2027-02-10");
});

test("editing a bill keeps the fields the form does not show", () => {
  const input = toRecurringInput(form, planFrom(rent, "2027-02-28"));
  assert.equal(input.payment_method, "Bank");
  assert.equal(input.reminder_days, "7");
  assert.equal(input.is_subscription, false);
  const member = { ...rent, category: "membership", is_subscription: true };
  assert.equal(toRecurringInput(form, planFrom(member, "")).is_subscription, true);
  assert.equal(toRecurringInput(form, { ...planFrom(member, ""), category: "rent" }).is_subscription, false);
});

test("a debt opens empty where nothing was filled in, and starts from what is still owed", () => {
  const card = { id: "d", name: "Card", debt_type: "credit_card", original_principal: 0, remaining_principal: 0, currency: "TWD", interest_rate: 0, minimum_payment: 0, next_payment_date: "2027-01-15", lender: null, is_active: true, notes: null };
  assert.equal(planFrom(card, "").remaining, "");
  const input = toDebtInput(form, { ...emptyPlan, kind: "debt", remaining: "9000" });
  assert.equal(input.original_principal, "9000");
  assert.equal(input.minimum_payment, "500");
  assert.equal(input.next_payment_date, "2027-02-28");
});

test("says what is still missing for each kind", () => {
  assert.equal(missingFrom({ ...form, amount: "" }, "once"), "amount");
  assert.equal(missingFrom({ ...form, description: "" }, "once"), null);
  assert.equal(missingFrom({ ...form, description: " " }, "monthly"), "name");
  assert.equal(missingFrom({ ...form, amount: "" }, "debt"), null);
});
