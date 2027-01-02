import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const load = (file, require) => {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports, require });
  return exports;
};
const view = load('lib/finance-view.ts', () => load('lib/subscriptions.ts'));

const toUsd = (amount) => amount;
const today = new Date(2027, 0, 10);
let id = 0;
const row = (date, amount, category, extra = {}) => ({ id: String(id += 1), transaction_type: 'expense', amount, currency: 'USD', category, description: category, transaction_date: date, ...extra });
const income = (date, amount) => row(date, amount, 'salary', { transaction_type: 'income' });
const bill = (name, amount, extra = {}) => ({ name, amount, currency: 'USD', category: 'insurance', frequency: 'monthly', next_due_date: '2027-01-20', is_active: true, is_subscription: false, created_at: '2026-12-01T00:00:00Z', ...extra });
const debt = (name, minimum_payment) => ({ name, minimum_payment, currency: 'USD', is_active: true, created_at: '2026-12-01T00:00:00Z' });
const year = (transactions, recurring = [], debts = []) => view.buildFinanceYear({ transactions, recurring, debts, today, toUsd });

test('covers twelve months ending now, across the year boundary', () => {
  const months = year([]);
  assert.equal(months.length, 12);
  assert.equal(months[0].key, '2026-02');
  assert.equal(months[11].key, '2027-01');
  assert.equal(months[11].recorded, false);
});

test('money moved into investments is not spending', () => {
  const month = year([income('2027-01-05', 1000), row('2027-01-06', 300, 'investment'), row('2027-01-07', 200, 'food')])[11];
  assert.equal(month.out, 200);
  assert.equal(month.saved, 800);
});

test('a bill that was also logged is counted once, and not before it was entered', () => {
  const months = year([row('2026-11-20', 50, 'food'), row('2026-12-20', 15, 'entertainment', { description: 'Netflix' })], [bill('Netflix', 15, { is_subscription: true }), bill('Rent', 900, { category: 'rent' })], [debt('Car loan', 400)]);
  assert.equal(months[9].out, 50);
  assert.equal(months[10].out, 15 + 900 + 400);
  assert.equal(months[10].everyday, 0);
  assert.equal(months[10].spent.housing, 900);
  assert.equal(months[11].spent['bill:subscription'], 15);
});

test('yearly bills land in their own month and are spread out in the monthly need', () => {
  const recurring = [bill('Insurance', 1200, { frequency: 'yearly', next_due_date: '2027-12-15', created_at: '2026-01-01T00:00:00Z' })];
  const months = year([row('2026-12-02', 500, 'food')], recurring);
  assert.equal(months[10].spent['bill:fixed'], 1200);
  assert.equal(months[11].spent['bill:fixed'], undefined);
  assert.equal(view.monthlyNeed(months, { recurring, debts: [], today, toUsd }).need, 600);
});

test('usual spending ignores the current month, empty months and months before the category began', () => {
  const months = year([row('2026-09-01', 999, 'food'), row('2026-10-01', 100, 'shopping'), row('2026-12-01', 200, 'food'), row('2027-01-01', 5000, 'shopping')]);
  assert.equal(view.usualSpending(months, 'shopping', '2027-01'), 50);
  assert.equal(view.usualSpending(months, 'shopping', '2026-10'), 0);
  assert.equal(view.usualSpending(year([row('2027-01-01', 5, 'food')]), 'food', '2027-01'), null);
});

test('with only the current month on record, its spending is stretched to a full month', () => {
  const months = year([row('2027-01-03', 100, 'food')]);
  const cost = view.monthlyNeed(months, { recurring: [], debts: [], today, toUsd });
  assert.equal(Math.round(cost.need), 310);
  assert.equal(cost.finishedMonths, 0);
});

test('shocks shorten the runway, cutting back extends it, and it never goes below zero', () => {
  const assets = { tw: 600, us: 200, crypto: 200 };
  const cost = { need: 100, flexible: 50 };
  const months = (...events) => Number(view.runway(assets, cost, 300, new Set(events)).months.toFixed(2));
  assert.equal(months(), 10);
  assert.equal(months('stocks'), 7.6);
  assert.equal(months('crypto'), 9);
  assert.equal(months('emergency'), 7);
  assert.equal(months('essentials'), 12.5);
  assert.equal(view.runway(assets, cost, 5000, new Set(['emergency'])).months, 0);
  assert.equal(view.runway(assets, { need: 0, flexible: 0 }, 300, new Set()).months, null);
});
