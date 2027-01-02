import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/card-reminders.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports, Date });
const words = { title: 't', soon: (name, date) => `${name} soon ${date}`, today: (name) => `${name} today` };
const list = (cards, now) => [...exports.buildCardReminders(cards, now, words)].map(({ at, body }) => `${at.getFullYear()}-${at.getMonth() + 1}-${at.getDate()} ${at.getHours()} ${body}`);

test('a card is reminded every month, three days before and on the day', () => {
  const rows = list([{ name: 'A', next_payment_date: '2027-01-15' }], new Date(2027, 0, 2, 12));
  assert.deepEqual(rows.slice(0, 4), ['2027-1-12 9 A soon 1/15', '2027-1-15 9 A today', '2027-2-12 9 A soon 2/15', '2027-2-15 9 A today']);
  assert.equal(rows.length, 26);
});

test('a card whose stored date is long past still gets reminded', () => {
  assert.equal(list([{ name: 'A', next_payment_date: '2025-03-20' }], new Date(2027, 0, 2, 12))[0], '2027-1-17 9 A soon 1/20');
});

test('turning it on inside the last three days still reminds on the day', () => {
  assert.equal(list([{ name: 'A', next_payment_date: '2027-01-04' }], new Date(2027, 0, 2, 12))[0], '2027-1-4 9 A today');
});

test('day 31 falls on the last day of shorter months, and early days warn in the month before', () => {
  const rows = list([{ name: 'A', next_payment_date: '2027-01-31' }], new Date(2027, 1, 1, 12));
  assert.deepEqual(rows.slice(0, 2), ['2027-2-25 9 A soon 2/28', '2027-2-28 9 A today']);
  assert.ok(list([{ name: 'B', next_payment_date: '2027-01-02' }], new Date(2027, 0, 5)).includes('2027-1-30 9 B soon 2/2'));
});

test('stays under the iOS limit with many cards, keeping the soonest', () => {
  const rows = list(Array.from({ length: 10 }, (_, i) => ({ name: `C${i}`, next_payment_date: `2027-01-${10 + i}` })), new Date(2027, 0, 2));
  assert.equal(rows.length, 60);
  assert.equal(rows[0], '2027-1-7 9 C0 soon 1/10');
});

test('the saved date keeps the chosen day', () => {
  assert.equal(exports.dateForDay(15, new Date(2027, 0, 2)), '2027-01-15');
  assert.equal(exports.dateForDay(1, new Date(2027, 11, 2)), '2028-01-01');
  assert.equal(exports.dateForDay(31, new Date(2027, 1, 5)), '2027-03-31');
});
