import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
const getHoldingUnits = (h) => h.quantity * Math.max(1, h.lot_size ?? (h.asset_type === 'tw_stock' ? 1000 : 1));
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/trade-preview.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports, require: () => ({ getHoldingUnits }) });
const { findPosition, previewPurchase, previewSale } = exports;
const held = { asset_type: 'us_stock', symbol: 'NVDA', cost_currency: 'USD', source_kind: 'manual', quantity: 40, average_cost: 100, break_even_price: null, gain_calculation_mode: 'average_cost', cost_known: true };

test('a second purchase averages into the position', () => {
  const after = previewPurchase(held, 10, 150);
  assert.equal(after.quantity, 50);
  assert.equal(after.averageCost, 110);
});

test('an unknown cost on either side leaves the average unknown', () => {
  assert.equal(previewPurchase(held, 10, null).averageCost, null);
  assert.equal(previewPurchase({ ...held, cost_known: false }, 10, 150).averageCost, null);
  assert.equal(previewPurchase(undefined, 5, 20).averageCost, 20);
});

test('a sale uses lots, fees and the broker break-even when chosen', () => {
  const tw = { ...held, asset_type: 'tw_stock', quantity: 2, average_cost: 880 };
  assert.equal(previewSale(tw, 1, 960, 500).gain, 79500);
  assert.equal(previewSale({ ...tw, gain_calculation_mode: 'break_even', break_even_price: 890 }, 1, 960, 500).gain, 69500);
  assert.equal(previewSale({ ...tw, cost_known: false }, 1, 960, 0).gain, null);
  assert.equal(previewSale(tw, 1, 960, 0).remaining, 1);
});

test('matches the same stock however it was typed, but not wallets or other currencies', () => {
  assert.equal(findPosition([held], ' nvda', 'stock', 'USD'), held);
  assert.equal(findPosition([held], 'NVDA', 'crypto'), undefined);
  assert.equal(findPosition([held], 'NVDA', 'stock', 'TWD'), undefined);
  assert.equal(findPosition([{ ...held, source_kind: 'wallet' }], 'NVDA', 'stock'), undefined);
});
