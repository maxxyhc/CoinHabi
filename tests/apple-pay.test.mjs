import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function load(file) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(code, { exports, Intl, Date, require: (name) => load(path.resolve(name.slice(2)) + '.ts') });
  return exports;
}
const { parseShortcutAmount, guessExpenseCategory, dateInTimeZone } = load('lib/apple-pay.ts');
const parsed = (input, fallback = 'TWD') => ({ ...parseShortcutAmount(input, fallback) });

test('reads the currency from the symbol and a bare $ as the ledger currency', () => {
  assert.deepEqual(parsed('NT$1,200.00'), { amount: 1200, currency: 'TWD' });
  assert.deepEqual(parsed('US$4.50'), { amount: 4.5, currency: 'USD' });
  assert.deepEqual(parsed('$4.50', 'USD'), { amount: 4.5, currency: 'USD' });
  assert.deepEqual(parsed('$120'), { amount: 120, currency: 'TWD' });
  assert.deepEqual(parsed('€12,50'), { amount: 12.5, currency: 'EUR' });
  assert.deepEqual(parsed('1.234,56 €'), { amount: 1234.56, currency: 'EUR' });
  assert.deepEqual(parsed('JPY 980'), { amount: 980, currency: 'JPY' });
  assert.deepEqual(parsed(85), { amount: 85, currency: 'TWD' });
});

test('rejects empty, zero and non-numeric amounts', () => {
  assert.equal(parseShortcutAmount('', 'TWD'), null);
  assert.equal(parseShortcutAmount('NT$0', 'TWD'), null);
  assert.equal(parseShortcutAmount('free', 'TWD'), null);
  assert.equal(parseShortcutAmount(null, 'TWD'), null);
});

test('guesses the category from the merchant name', () => {
  assert.equal(guessExpenseCategory('7-ELEVEN 台北信義門市'), 'food');
  assert.equal(guessExpenseCategory('UBER *TRIP'), 'transport');
  assert.equal(guessExpenseCategory('Uber Eats'), 'food');
  assert.equal(guessExpenseCategory('NETFLIX.COM'), 'entertainment');
  assert.equal(guessExpenseCategory('Some Unknown Shop'), 'other_expense');
});

test('dates the payment in the user zone, not UTC', () => {
  const morningInTaipei = new Date('2026-12-14T23:30:00Z');
  assert.equal(dateInTimeZone(morningInTaipei, 'Asia/Taipei'), '2026-12-15');
  assert.equal(dateInTimeZone(morningInTaipei, 'Not/AZone'), '2026-12-14');
});
