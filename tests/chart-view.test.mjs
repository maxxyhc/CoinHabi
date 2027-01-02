import assert from "node:assert/strict";
import test from "node:test";
import { netWorthHistory, yearlySubscriptions } from "../lib/chart-view.ts";

const month = (key, saved, debt = 0, recorded = true) => ({ key, saved, recorded, spent: { "bill:debt": debt } });

test("net worth works back from today, and paying debt does not lower it", () => {
  const history = netWorthHistory([month("2026-10", -50, 50, false), month("2026-11", 300), month("2026-12", -100, 40), month("2027-01", 200)], 1000);
  assert.deepEqual(history, [{ key: "2026-11", value: 860 }, { key: "2026-12", value: 800 }, { key: "2027-01", value: 1000 }]);
  assert.deepEqual(netWorthHistory([month("2027-01", 0, 0, false)], 10), []);
});

test("subscriptions are yearly, and only active ones count", () => {
  const sub = (id, amount, extra = {}) => ({ id, name: id, amount, currency: "USD", frequency: "monthly", is_active: true, is_subscription: true, ...extra });
  const rows = yearlySubscriptions([sub("a", 10), sub("b", 99, { frequency: "yearly" }), sub("c", 5), sub("off", 50, { is_active: false }), sub("rent", 900, { is_subscription: false })], (amount) => amount, 2);
  assert.deepEqual(rows.map((row) => [row.id, row.value, row.count]), [["a", 120, 1], ["rest", 159, 2]]);
});
