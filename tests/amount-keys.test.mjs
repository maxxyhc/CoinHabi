import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/amount-keys.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports });
const { amountTotal, groupAmount, typeAmount } = exports;
const press = (...keys) => keys.reduce((text, key) => typeAmount(text, key), '');

test('the pad adds and subtracts as it goes', () => {
  assert.equal(press('1', '2', '0', '+', '4', '5'), '120+45');
  assert.equal(amountTotal('120+45'), 165);
  assert.equal(amountTotal('120+45−10'), 155);
  assert.equal(amountTotal('120+'), 120);
  assert.equal(amountTotal('0.1+0.2'), 0.3);
  assert.equal(amountTotal(''), 0);
});

test('keys never leave an unreadable amount', () => {
  assert.equal(press('+'), '');
  assert.equal(press('00'), '');
  assert.equal(press('0', '0', '5'), '5');
  assert.equal(press('.', '5', '.'), '0.5');
  assert.equal(press('1', '+', '−'), '1−');
  assert.equal(press('1', '2', 'delete'), '1');
  assert.equal(press('1', '2', 'clear'), '');
  assert.equal(press(...'1234567890'), '123456789');
});

test('thousands are grouped while typing', () => {
  assert.equal(groupAmount('1234567.'), '1,234,567.');
  assert.equal(groupAmount('1200.0012+45'), '1,200.0012+45');
});
