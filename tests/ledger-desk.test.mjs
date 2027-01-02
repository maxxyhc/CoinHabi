import assert from "node:assert/strict";
import test from "node:test";
import { clipText, gaugeScale } from "../lib/ledger-desk.ts";

test("gauge marks are round and always cover the value", () => {
  assert.deepEqual(gaugeScale(33000), { max: 35000, unit: 1000, labels: ["0", "5", "10", "15", "20", "25", "30", "35"] });
  assert.deepEqual(gaugeScale(1900).labels, ["0", "500", "1000", "1500", "2000"]);
  for (const value of [0, 0.4, 7, 45, 1380, 9999, 64000, 1_234_567, 88_000_000]) {
    const scale = gaugeScale(value);
    assert.ok(scale.max >= value, String(value));
    assert.ok(scale.labels.length >= 5 && scale.labels.length <= 8, String(value));
    assert.ok(scale.labels.every((label) => label.length <= 5), scale.labels.join());
  }
});

test("long labels are cut to the space they have", () => {
  assert.equal(clipText("餐飲", 4), "餐飲");
  assert.equal(clipText("寵物用品與醫療", 4), "寵物用…");
  assert.ok(clipText("Entertainment", 4).endsWith("…"));
});
