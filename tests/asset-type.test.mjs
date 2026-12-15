import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const exports = {};
  cache.set(file, exports);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, { exports, Intl, Date, require: (name) => {
    const target = name.startsWith('@/') ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
    return load(target.endsWith('.json') ? target : target + '.ts');
  } });
  return exports;
}
const { resolveAssetType } = load('lib/calculations.ts');

test('generic "stock" folds into US/Taiwan by listing; other markets stay generic', () => {
  const type = (symbol, extra = {}) => resolveAssetType({ asset_type: 'stock', symbol, market_code: null, ...extra });
  assert.equal(type('SPCX'), 'us_stock');
  assert.equal(type('BRK.B'), 'us_stock');
  assert.equal(type('2330.TW'), 'tw_stock');
  assert.equal(type('7203.T'), 'stock');
  assert.equal(type('SPCX', { market_code: 'JP' }), 'stock');
  assert.equal(resolveAssetType({ asset_type: 'crypto', symbol: 'BTC', market_code: null }), 'crypto');
});
