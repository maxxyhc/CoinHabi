import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/subscriptions.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports });
const list = (subs, rows, month) => {
  const { logged, unlogged } = exports.getMonthSubscriptions(subs, rows, month);
  return { logged: [...logged], unlogged: [...unlogged].map(({ expense, date }) => `${expense.name} ${date}`) };
};
const sub = (name, due, extra = {}) => ({ name, next_due_date: due, frequency: 'monthly', is_active: true, is_subscription: true, created_at: '2026-12-10T00:00:00Z', ...extra });
const spent = (id, description, date, type = 'expense') => ({ id, description, transaction_date: date, transaction_type: type });

test('lists every active subscription each month, by billing day', () => {
  const subs = [sub('Netflix', '2027-01-31'), sub('YouTube Premium', '2027-01-20'), sub('Gym', '2027-01-05', { is_active: false }), sub('Rent', '2027-01-01', { is_subscription: false })];
  assert.deepEqual(list(subs, [], '2027-01').unlogged, ['YouTube Premium 2027-01-20', 'Netflix 2027-01-31']);
  assert.deepEqual(list(subs, [], '2027-02').unlogged, ['YouTube Premium 2027-02-20', 'Netflix 2027-02-28']);
});

test('skips months before the subscription was entered and yearly ones outside their month', () => {
  assert.deepEqual(list([sub('YouTube', '2027-01-20')], [], '2026-11').unlogged, []);
  const yearly = [sub('Domain', '2027-03-09', { frequency: 'yearly' })];
  assert.deepEqual(list(yearly, [], '2027-02').unlogged, []);
  assert.deepEqual(list(yearly, [], '2028-03').unlogged, ['Domain 2028-03-09']);
});

test('a charge already logged that month is marked instead of listed twice', () => {
  const rows = [spent('a', 'YOUTUBE', '2027-01-20'), spent('b', 'YouTube refund', '2027-01-21', 'income'), spent('c', 'Groceries', '2027-01-20')];
  assert.deepEqual(list([sub('YouTube Premium', '2027-01-20')], rows, '2027-01'), { logged: ['a'], unlogged: [] });
  assert.deepEqual(list([sub('YouTube Premium', '2027-01-20')], rows, '2027-02').unlogged, ['YouTube Premium 2027-02-20']);
});
