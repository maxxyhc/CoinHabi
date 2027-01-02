import { NextResponse } from "next/server";
import { buildCheckup } from "@/lib/checkup";
import { fetchDailyCloses, type DailyCloses } from "@/lib/market/history";
import { fetchPriceEarnings } from "@/lib/market/valuation";

export const runtime = "nodejs";

type RequestedHolding = { id: string; symbol: string; crypto: boolean; units: number; priceUsd: number | null };

const MARKET = "SPY";

// Yahoo has one "XYZ-USD" per ticker, and small coins share tickers. A last
// close far from the coin's own quote means it is a different coin.
function isSameCoin(history: DailyCloses, priceUsd: number | null) {
  const last = [...history.closes.values()].at(-1);
  return !priceUsd || !last || Math.abs(last / priceUsd - 1) < 0.25;
}

export async function POST(request: Request) {
  const { holdings = [] } = (await request.json()) as { holdings?: RequestedHolding[] };
  const yahooSymbol = (holding: RequestedHolding) => holding.crypto ? `${holding.symbol}-USD` : holding.symbol;
  const symbols = [...new Set([...holdings.map(yahooSymbol), MARKET])];
  const [histories, ratios] = await Promise.all([
    Promise.all(symbols.map(async (symbol) => [symbol, await fetchDailyCloses(symbol)] as const)).then((entries) => new Map(entries)),
    fetchPriceEarnings([...new Set(holdings.filter((holding) => !holding.crypto).map((holding) => holding.symbol))]),
  ]);

  const currencies = [...new Set([...histories.values()].flatMap((history) => history && history.currency !== "USD" ? [history.currency] : []))];
  // Yahoo's "TWD=X" quotes TWD per USD, the same orientation as usdRates.
  const usdRates = Object.fromEntries(await Promise.all(currencies.map(async (currency) => [currency, await fetchDailyCloses(`${currency}=X`)] as const)));

  return NextResponse.json(buildCheckup(
    holdings.map((holding) => {
      const history = histories.get(yahooSymbol(holding)) ?? null;
      return {
        id: holding.id,
        symbol: holding.symbol,
        units: holding.units,
        history: history && holding.crypto && !isSameCoin(history, holding.priceUsd) ? null : history,
        priceEarnings: holding.crypto ? null : ratios[holding.symbol] ?? null,
      };
    }),
    histories.get(MARKET) ?? null,
    usdRates,
  ));
}
