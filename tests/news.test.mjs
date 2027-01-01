import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/market/news.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports });
const { mentions } = exports;
const article = (headline, summary = '') => ({ headline, summary });

test('keeps articles naming the ticker or the company', () => {
  assert.ok(mentions(article('NVDA slides after guidance'), 'NVDA', 'NVIDIA Corporation'));
  assert.ok(mentions(article('Chipmakers rally', 'Nvidia led the gains.'), 'NVDA', 'NVIDIA Corporation'));
  assert.ok(mentions(article('Coinbase volumes jump'), 'COIN', 'COINBASE GLOBAL INC -CLASS A'));
});

test('drops listicles that only carry the ticker as a tag', () => {
  assert.ok(!mentions(article('3 Top Dividend Stocks to Buy in November'), 'NVDA', 'NVIDIA Corporation'));
});

test('matches whole words, so a ticker inside another word does not count', () => {
  assert.ok(!mentions(article('Coinciding with earnings season'), 'COIN', 'X'));
});

test('sorts crypto headlines by topic and drops the rest', () => {
  const { cryptoTopic } = exports;
  assert.equal(cryptoTopic('New York overhauls stablecoin rules ahead of GENIUS Act rollout'), 'policy');
  assert.equal(cryptoTopic('Bitcoin ETFs draw $53M in inflows'), 'institution');
  assert.equal(cryptoTopic('Strategy adds 2,500 BTC'), 'institution');
  assert.equal(cryptoTopic('Bitcoin surges past $60K'), 'market');
  assert.equal(cryptoTopic('A simple trading strategy for altcoins'), null);
  assert.equal(cryptoTopic('Relay halts services after suspected exploit'), null);
});

test('recognises one story told by two outlets', () => {
  const { sameStory } = exports;
  assert.ok(sameStory('New York overhauls stablecoin rules ahead of GENIUS Act rollout', 'New York says new stablecoin regime meets GENIUS Act standards'));
  assert.ok(!sameStory('Bitcoin ETFs draw inflows', 'Bitcoin slumps as stocks fall'));
});
