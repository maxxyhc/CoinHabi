import { alignTo, runBacktest, seriesStats } from "@/lib/backtest";
import type { DailyCloses } from "@/lib/market/history";

export type CheckupPosition = { id: string; symbol: string; units: number; history: DailyCloses | null; priceEarnings: number | null };

/** Percentages are in percent, `beta` is a multiple of the S&P 500's move. Null means too little history. */
export type CheckupSubject = {
  closes: number[];
  currency: string;
  isFund: boolean;
  totalReturn: number;
  maxDrawdown: number;
  volatility: number | null;
  beta: number | null;
  averageGap: number | null;
  rsi: number | null;
  priceEarnings: number | null;
};

export type Checkup = {
  portfolio: CheckupSubject | null;
  marketReturn: number | null;
  excluded: string[];
  holdings: Record<string, CheckupSubject>;
};

export const AVERAGE_DAYS = 60;
const RSI_DAYS = 14;
const WEEK = 7 * 86400000;
const MIN_WEEKS = 26;

export function buildCheckup(
  positions: CheckupPosition[],
  market: DailyCloses | null,
  usdRates: Record<string, DailyCloses | null>,
): Checkup {
  const mix = runBacktest(positions, { market }, usdRates);
  const holdings: Checkup["holdings"] = {};
  for (const { history, id, priceEarnings } of positions) {
    if (!history || history.closes.size < 2) continue;
    const entries = [...history.closes].sort((a, b) => a[0].localeCompare(b[0]));
    holdings[id] = {
      ...measure(entries.map(([date]) => date), entries.map(([, close]) => close), market),
      currency: history.currency,
      isFund: history.isFund ?? false,
      priceEarnings,
    };
  }
  return {
    portfolio: mix && {
      ...measure(mix.points.map((point) => point.date), mix.points.map((point) => 1 + point.portfolio / 100), market),
      currency: "USD",
      isFund: false,
      priceEarnings: null,
    },
    marketReturn: mix?.benchmarks.market?.totalReturn ?? null,
    excluded: mix?.excluded ?? [],
    holdings,
  };
}

function measure(dates: string[], closes: number[], market: DailyCloses | null) {
  const average = movingAverage(closes, AVERAGE_DAYS).at(-1) ?? null;
  return {
    closes,
    ...seriesStats(dates, closes),
    beta: market && weeklyBeta(dates, closes, market),
    averageGap: average && (closes[closes.length - 1] / average - 1) * 100,
    rsi: relativeStrength(closes),
  };
}

export function movingAverage(values: number[], days: number): Array<number | null> {
  let sum = 0;
  return values.map((value, index) => {
    sum += value - (index >= days ? values[index - days] : 0);
    return index >= days - 1 ? sum / days : null;
  });
}

/** Wilder's RSI. */
export function relativeStrength(closes: number[]) {
  if (closes.length <= RSI_DAYS) return null;
  let gain = 0;
  let loss = 0;
  for (let index = 1; index < closes.length; index += 1) {
    const change = closes[index] - closes[index - 1];
    const weight = index <= RSI_DAYS ? [1, 1 / RSI_DAYS] : [(RSI_DAYS - 1) / RSI_DAYS, 1 / RSI_DAYS];
    gain = gain * weight[0] + Math.max(change, 0) * weight[1];
    loss = loss * weight[0] + Math.max(-change, 0) * weight[1];
  }
  return gain + loss ? (gain / (gain + loss)) * 100 : 50;
}

/**
 * Weekly, not daily: Taipei closes before New York opens, so same-day returns
 * of a Taiwan stock and the S&P 500 barely line up and beta reads far too low.
 */
function weeklyBeta(dates: string[], closes: number[], market: DailyCloses) {
  const weeks: string[] = [];
  for (let time = Date.parse(dates[dates.length - 1]); time >= Date.parse(dates[0]); time -= WEEK) {
    weeks.unshift(new Date(time).toISOString().slice(0, 10));
  }
  if (weeks.length <= MIN_WEEKS) return null;
  const changes = (values: number[]) => values.slice(1).map((value, index) => value / values[index] - 1);
  const mine = changes(alignTo(weeks, new Map(dates.map((date, index) => [date, closes[index]]))));
  const theirs = changes(alignTo(weeks, market.closes));
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const mineMean = mean(mine);
  const theirMean = mean(theirs);
  const variance = mean(theirs.map((value) => (value - theirMean) ** 2));
  return variance ? mean(mine.map((value, index) => (value - mineMean) * (theirs[index] - theirMean))) / variance : null;
}
