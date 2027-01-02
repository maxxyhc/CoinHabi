import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/quantity-parts.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports });
const { quantityText } = exports;

test('Taiwan lots read as lots plus loose shares', () => {
  assert.equal(quantityText(1.35, 'tw_stock', 'zh'), '1 張 350 股');
  assert.equal(quantityText(2, 'tw_stock', 'zh'), '2 張');
  assert.equal(quantityText(0.05, 'tw_stock', 'zh'), '50 股');
  assert.equal(quantityText(0.9999999999, 'tw_stock', 'zh'), '1 張');
  assert.equal(quantityText(1.001, 'tw_stock', 'en'), '1 lot 1 share');
});

test('other assets keep their own unit and precision', () => {
  assert.equal(quantityText(40, 'us_stock', 'zh'), '40 股');
  assert.equal(quantityText(0.12345678, 'crypto', 'zh'), '0.12345678 顆');
  assert.equal(quantityText(1.4, 'crypto', 'en'), '1.4');
});
