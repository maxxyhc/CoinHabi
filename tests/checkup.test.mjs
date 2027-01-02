import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const load = (file, deps = {}) => {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, require: (name) => deps[name] ?? {}, Math, Date, Number, Object, Set, Map });
  return exports;
};
const { buildCheckup, movingAverage, relativeStrength } = load('lib/checkup.ts', { '@/lib/backtest': load('lib/backtest.ts') });
const { pigLayers } = load('lib/pig-shape.ts');

const near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);
const history = (closes, currency = 'USD', start = '2026-01-01') => ({
  currency,
  closes: new Map(closes.map((close, index) => [new Date(Date.parse(start) + index * 86400000).toISOString().slice(0, 10), close])),
});
const wave = Array.from({ length: 300 }, (_, day) => 100 * Math.exp(0.04 * Math.sin(day / 9) + day * 0.0005));

test('moving average starts once the window is full', () => {
  assert.deepEqual([...movingAverage([1, 2, 3, 4], 3)], [null, null, 2, 3]);
});

test('RSI matches a hand-worked Wilder example and its limits', () => {
  // 14 changes: ten of +1, four of -1, then one +1 smoothed by 13/14.
  const closes = [100];
  for (const change of [1, 1, -1, 1, 1, -1, 1, 1, -1, 1, 1, -1, 1, 1]) closes.push(closes.at(-1) + change);
  near(relativeStrength(closes), 100 * 10 / 14);
  closes.push(closes.at(-1) + 1);
  const gain = (10 / 14 * 13 + 1) / 14;
  const loss = (4 / 14 * 13) / 14;
  near(relativeStrength(closes), 100 * gain / (gain + loss));
  near(relativeStrength(Array.from({ length: 20 }, (_, i) => i + 1)), 100);
  near(relativeStrength(Array(20).fill(5)), 50);
  assert.equal(relativeStrength([1, 2, 3]), null);
});

test('beta of the market is 1, and survives a market that reacts a day late', () => {
  const late = [wave[0], ...wave.slice(0, -1)];
  const result = buildCheckup([
    { id: 'same', symbol: 'S', units: 1, history: history(wave), priceEarnings: null },
    { id: 'late', symbol: 'L', units: 1, history: history(late), priceEarnings: null },
  ], history(wave), {});
  near(result.holdings.same.beta, 1);
  near(result.holdings.late.beta, 1, 0.1);
});

test('short histories leave out what cannot be measured', () => {
  const result = buildCheckup([{ id: 'new', symbol: 'N', units: 1, history: history([10, 11, 12]), priceEarnings: null }], history(wave), {});
  const subject = result.holdings.new;
  assert.equal(subject.beta, null);
  assert.equal(subject.rsi, null);
  assert.equal(subject.averageGap, null);
  assert.equal(subject.volatility, null);
  near(subject.totalReturn, 20);
});

test('a holding keeps its own currency while the portfolio is measured in USD', () => {
  const result = buildCheckup(
    [{ id: 'tw', symbol: '2330.TW', units: 1, history: history([1000, 1000], 'TWD'), priceEarnings: 20 }, { id: 'x', symbol: 'X', units: 1, history: null, priceEarnings: null }],
    null,
    { TWD: history([32, 25], 'TWD') },
  );
  near(result.holdings.tw.totalReturn, 0);
  near(result.portfolio.totalReturn, 28);
  assert.deepEqual([...result.excluded], ['X']);
  assert.equal(result.holdings.x, undefined);
});

test('pig layers stack from the bottom without gaps, and tiny shares stay in order', () => {
  const layers = pigLayers([0.6, 0.3, 0.0995, 0.0005]);
  assert.equal(layers[0].bottom, 362);
  assert.equal(layers.at(-1).top, 66);
  layers.slice(1).forEach((layer, index) => assert.equal(layer.bottom, layers[index].top));
  layers.forEach((layer) => assert.ok(layer.top <= layer.bottom));
});
