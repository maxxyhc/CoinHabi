import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/market/earnings.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports, Date, URL, Number, Array, Set, Math, Intl, Map });
const { buildEarningsDays } = exports;

const row = (symbol, date, hour, revenueEstimate) => ({ symbol, date, hour, quarter: 3, year: 2026, epsEstimate: 1, epsActual: null, revenueEstimate });

const symbols = (day) => [...day.entries.map((entry) => entry.symbol)];

test('keeps the largest reporters per session, ranked by revenue estimate', () => {
  const [monday] = buildEarningsDays([
    row('SMALL', '2026-11-09', 'bmo', 1e6),
    row('BIG', '2026-11-09', 'bmo', 9e9),
    row('MID', '2026-11-09', 'bmo', 5e8),
    row('NOREV', '2026-11-09', 'bmo', null),
  ], '2026-11-09', 1, [], 2);
  assert.deepEqual(symbols(monday), ['BIG', 'MID']);
});

test('lists a company once a day, in size order', () => {
  const [monday] = buildEarningsDays([row('A', '2026-11-09', '', 5), row('B', '2026-11-09', '', 9), row('A', '2026-11-09', '', 7), row('C', '2026-11-09', '', 1)], '2026-11-09', 1, []);
  assert.deepEqual(symbols(monday), ['B', 'A', 'C']);
});

test('puts held companies first without taking a ranked slot', () => {
  const days = buildEarningsDays([
    row('BIG', '2026-11-10', 'amc', 9e9),
    row('MID', '2026-11-10', 'amc', 5e8),
    row('MINE', '2026-11-10', 'amc', 1),
  ], '2026-11-09', 1, ['mine'], 1);
  assert.deepEqual(symbols(days[1]), ['MINE', 'BIG']);
  assert.equal(days[1].entries[0].held, true);
});

test('keeps companies that have not announced a session', () => {
  const days = buildEarningsDays([row('AAPL', '2026-11-12', '', 5e10), row('ODD', '2026-11-12', 'dmh', 1)], '2026-11-09', 1, []);
  assert.deepEqual([...days[3].entries.map((entry) => [entry.symbol, entry.hour].join())], ['AAPL,', 'ODD,']);
});

test('lays out weekdays across several weeks and ignores everything else', () => {
  const days = buildEarningsDays([row('SAT', '2026-11-14', 'bmo', 9e9), row('PREV', '2026-11-06', 'amc', 9e9)], '2026-11-09', 2, []);
  assert.equal(days.length, 10);
  assert.deepEqual([days[0].date, days[4].date, days[5].date, days[9].date], ['2026-11-09', '2026-11-13', '2026-11-16', '2026-11-20']);
  assert.ok(days.every((day) => day.entries.length === 0));
});

test('held earnings show the next report per company, then recent results', () => {
  const items = exports.buildHeldEarnings([
    row('NVDA', '2027-04-01', 'amc', 1),
    row('NVDA', '2027-02-23', 'amc', 1),
    row('AAPL', '2027-01-27', '', 1),
    { ...row('COST', '2026-12-10', 'amc', 1), epsActual: 2 },
    { ...row('MU', '2026-12-17', 'amc', 1), epsActual: 2 },
  ], '2027-01-02');
  assert.deepEqual([...items].map((item) => [item.symbol, item.daysAway].join()), ['AAPL,25', 'NVDA,52', 'MU,-16', 'COST,-23']);
});

test('upcoming earnings list only held companies still to report, soonest first', () => {
  const items = exports.buildUpcomingEarnings([
    row('LATE', '2027-01-12', 'bmo', 1),
    row('SOON', '2027-01-04', 'amc', 1),
    row('OTHER', '2027-01-02', 'amc', 1),
    { ...row('DONE', '2027-01-01', 'bmo', 1), epsActual: 2 },
  ], '2027-01-01', ['late', 'soon', 'done']);
  assert.deepEqual([...items].map((item) => [item.symbol, item.daysAway]), [['SOON', 3], ['LATE', 11]]);
});
