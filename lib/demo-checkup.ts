import { buildCheckup, type Checkup } from "@/lib/checkup";
import type { DailyCloses } from "@/lib/market/history";

// /demo cannot call the signed-in API, so it replays invented prices through
// the same calculations.
const TWD_PER_USD = 32.2;
const shapes: Record<string, { drift: number; beta: number; noise: number; priceEarnings: number | null }> = {
  AAPL: { drift: 0.06, beta: 1.1, noise: 0.01, priceEarnings: 37.4 },
  "2330.TW": { drift: 0.34, beta: 1.2, noise: 0.011, priceEarnings: 21.9 },
  BTC: { drift: -0.08, beta: 1.4, noise: 0.022, priceEarnings: null },
  ETH: { drift: -0.15, beta: 1.8, noise: 0.027, priceEarnings: null },
};

export function createDemoCheckup(holdings: Array<{ id: string; symbol: string; units: number; priceUsd: number | null }>): Checkup {
  const marketMoves = noise(11, 0.0085);
  const series = (last: number, drift: number, moves: number[], currency = "USD"): DailyCloses => {
    const total = moves.reduce((sum, move) => sum + move, 0);
    const fix = (Math.log(1 + drift) - total) / moves.length;
    let price = last / (1 + drift);
    const closes = new Map([[dayAgo(moves.length), price]]);
    moves.forEach((move, index) => {
      price *= Math.exp(move + fix);
      closes.set(dayAgo(moves.length - 1 - index), price);
    });
    return { currency, closes };
  };
  return buildCheckup(holdings.map((holding, index) => {
    const shape = shapes[holding.symbol] ?? shapes.AAPL;
    const own = noise(100 + index * 7, shape.noise);
    const moves = marketMoves.map((move, day) => move * shape.beta + own[day]);
    const price = holding.priceUsd ?? 100;
    return {
      ...holding,
      history: holding.symbol.endsWith(".TW") ? series(price * TWD_PER_USD, shape.drift, moves, "TWD") : series(price, shape.drift, moves),
      priceEarnings: shape.priceEarnings,
    };
  }), series(600, 0.14, marketMoves), { TWD: series(TWD_PER_USD, 0, marketMoves.map(() => 0), "TWD") });
}

function dayAgo(days: number) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

/** A year of repeatable, roughly normal daily moves. */
function noise(seed: number, scale: number) {
  let state = seed;
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647;
  for (let warm = 0; warm < 5; warm += 1) next();
  return Array.from({ length: 365 }, () => (next() + next() + next() + next() + next() + next() - 3) * 1.41 * scale);
}
