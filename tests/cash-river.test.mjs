import assert from "node:assert/strict";
import test from "node:test";
import { getCashRiver, lastMonths } from "../lib/cash-river.ts";

const row = (transaction_date, transaction_type, amount, category) => ({ transaction_date, transaction_type, amount, category, currency: "USD" });
const bill = (id, amount, frequency = "monthly", is_active = true) => ({ id, name: id, amount, frequency, is_active, currency: "USD" });
const base = { toUsd: (amount) => amount, debts: [{ id: "car", name: "Car", minimum_payment: 400, is_active: true, currency: "USD" }], recurringExpenses: [bill("rent", 1000), bill("insurance", 1200, "yearly"), bill("old", 999, "monthly", false)] };

test("the branches add up to the income", () => {
  const river = getCashRiver({ ...base, months: ["2027-01"], transactions: [row("2027-01-02", "income", 5000, "salary"), row("2027-01-03", "expense", 300, "food"), row("2026-12-03", "expense", 900, "food")] });
  assert.equal(river.recurring, 1100);
  assert.equal(river.left, 3200);
  assert.equal(river.pressure, 30);
  assert.equal(river.leaves.reduce((sum, leaf) => sum + leaf.value, 0) + river.left, 5000);
});

test("a year only counts bills for months that have records", () => {
  const river = getCashRiver({ ...base, months: lastMonths("2027-01", 12), transactions: [row("2026-12-02", "income", 5000, "salary"), row("2027-01-02", "income", 5000, "salary")] });
  assert.equal(river.debts, 800);
  assert.equal(lastMonths("2027-01", 12)[0], "2026-02");
});

test("small bills are folded, and no income gives no share", () => {
  const river = getCashRiver({ ...base, debts: [], months: ["2027-01"], transactions: [], recurringExpenses: ["a", "b", "c", "d"].map((id, index) => bill(id, 10 * (index + 1))) });
  assert.deepEqual(river.leaves.map((leaf) => [leaf.key, leaf.value]), [["d", 40], ["c", 30], ["rest-recurring", 30]]);
  assert.equal(river.pressure, null);
  assert.equal(river.left, -100);
});
