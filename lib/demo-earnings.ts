import { addDays, buildEarningsDays, buildHeldEarnings, type EarningsRow } from "@/lib/market/earnings";

// /demo cannot call the signed-in API, so it shows invented reports placed
// around the current week. Each entry is ticker, EPS estimate; the sessions of
// a weekday are split by "|": before open, after close, not announced.
const weeks: Record<number, string[]> = {
  [-2]: ["||", "|COST 4.3|", "|ADBE 4.9|", "ACN 3.6||", "||"],
  [-1]: ["|NKE .6|", "|MU 4.1 FDX 4.2|", "GIS 1.2||", "||", "||"],
  0: ["JPM 4.9 C 1.5|NFLX 5.1|", "BAC .9 WFC 1.5|TXN 1.3|GM 2.4", "GS 11.8 MS 2.1 T .5|AAPL 2.6 MSFT 3.4 TSLA .8 IBM 3.9|META 7.1 BA .9", "CAT 4.9 MA 4.2|INTC .1 V 2.8|UPS 2.2", "XOM 1.7 CVX 2.1||AXP 3.5"],
  1: ["DIS 1.5||", "PFE .6 PEP 2|GOOGL 2.3 AMD 1.2|MRK 2", "UBER .6|QCOM 3.1|F .3", "LLY 6.9|AMZN 1.9|KO .6", "||MCD 3.1"],
  2: ["||", "|ABNB .7|SHOP .4", "|CSCO .9|", "DE 4.2|COIN 1.1|", "||"],
  3: ["||", "HD 3.1||WMT .7", "|NVDA 1.4|", "|DELL 2.1|LOW 1.9", "||"],
  4: ["||", "TGT 2.2||", "|CRM 2.6 SNOW .2|", "BBY 1.6||", "||"],
};

const hours = ["bmo", "amc", ""];

export function createDemoEarnings(today: string, currentMonday: string, symbols: string[]) {
  const rows: EarningsRow[] = Object.entries(weeks).flatMap(([week, days]) => days.flatMap((day, weekday) => day.split("|").flatMap((session, hour) => {
    const parts = session.split(" ");
    return Array.from({ length: Math.floor(parts.length / 2) }, (_, index) => {
      const date = addDays(currentMonday, Number(week) * 7 + weekday);
      const epsEstimate = Number(parts[index * 2 + 1]);
      // Three-letter tickers miss, so both outcomes appear.
      const epsActual = date < today ? Number((epsEstimate * (parts[index * 2].length === 3 ? 0.94 : 1.07)).toFixed(2)) : null;
      return { symbol: parts[index * 2], date, hour: hours[hour], quarter: 4, year: 2026, epsEstimate, epsActual, revenueEstimate: 100 - index };
    });
  })));
  return {
    days: (monday: string, count: number) => buildEarningsDays(rows, monday, count, symbols),
    held: buildHeldEarnings(rows.filter((row) => symbols.includes(row.symbol)), today),
  };
}
