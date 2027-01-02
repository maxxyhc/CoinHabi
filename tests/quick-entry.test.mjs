import assert from "node:assert/strict";
import test from "node:test";
import { guessCategory, parseQuickEntry } from "../lib/quick-entry.ts";

test("reads the amount from either end of the line", () => {
  assert.deepEqual(parseQuickEntry("午餐 120"), { description: "午餐", amount: "120" });
  assert.deepEqual(parseQuickEntry("午餐120元"), { description: "午餐", amount: "120" });
  assert.deepEqual(parseQuickEntry("Rent $1,250.50"), { description: "Rent", amount: "1250.5" });
  assert.deepEqual(parseQuickEntry("120 lunch"), { description: "lunch", amount: "120" });
  assert.deepEqual(parseQuickEntry("85"), { description: "", amount: "85" });
});

test("numbers inside a name are not split into amounts", () => {
  assert.deepEqual(parseQuickEntry("7-11 50"), { description: "7-11", amount: "50" });
  assert.deepEqual(parseQuickEntry("7-11"), { description: "7-11", amount: "" });
  assert.deepEqual(parseQuickEntry("午餐"), { description: "午餐", amount: "" });
  assert.deepEqual(parseQuickEntry(""), { description: "", amount: "" });
});

test("guesses common categories and leaves the rest alone", () => {
  assert.equal(guessCategory("計程車"), "transport");
  assert.equal(guessCategory("看診"), "health");
  assert.equal(guessCategory("Lunch with Amy"), "food");
  assert.equal(guessCategory("電影票"), "entertainment");
  assert.equal(guessCategory("貓糧"), null);
});
