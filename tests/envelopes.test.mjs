import assert from "node:assert/strict";
import test from "node:test";
import { getEnvelopes } from "../lib/envelopes.ts";

const usd = (amount, currency) => currency === "TWD" ? amount / 32 : amount;
const budget = (category, amount, currency = "USD", month = "2027-01-01") => ({ category, amount, currency, month, created_at: "2027-01-01" });
const spend = (category, amount, currency = "USD", date = "2027-01-09") => ({ category, amount, currency, transaction_type: "expense", transaction_date: date });

test("spending in any currency leaves its own envelope, including one the user named", () => {
  const result = getEnvelopes([budget("total", 1000), budget("food", 300), budget("旅行", 200)], [spend("food", 50), spend("food", 320, "TWD"), spend("旅行", 250), spend("housing", 100), spend("food", 99, "USD", "2026-12-30")], "2027-01", usd);
  assert.deepEqual(result.envelopes.map((item) => [item.category, item.left]), [["food", 240], ["旅行", -50]]);
  assert.equal(result.left, 1000 - 60 - 250 - 100);
  assert.equal(result.unassigned, 500);
  assert.deepEqual([...result.loose], [["housing", 100]]);
});

test("without a total the envelopes add up, and two currencies make one envelope", () => {
  const result = getEnvelopes([budget("food", 100), budget("food", 3200, "TWD"), budget("fun", 50, "USD", "2026-12-01")], [spend("housing", 70)], "2027-01", usd);
  assert.equal(result.envelopes.length, 1);
  assert.equal(result.left, 200);
  assert.equal(result.unassigned, null);
});
