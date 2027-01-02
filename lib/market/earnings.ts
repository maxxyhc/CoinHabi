export type EarningsRow = {
  symbol: string;
  date: string;
  /** "bmo" before open, "amc" after close, "" when the company has not said. */
  hour: string;
  quarter: number;
  year: number;
  epsEstimate: number | null;
  epsActual: number | null;
  revenueEstimate: number | null;
};

export type EarningsEntry = Pick<EarningsRow, "symbol" | "hour" | "epsEstimate" | "epsActual"> & { held: boolean };

/** Holdings first, then by size. */
export type EarningsDay = { date: string; entries: EarningsEntry[] };

// Finnhub lists ~1,300 reporters a week. Rank by revenue estimate as a size
// proxy (it carries no market cap) and keep the top of each session. Foreign
// filers report revenue in their own currency, so a few ADRs rank high; that
// matches how such calendars are usually curated anyway.
export const PER_SESSION = 15;

export function buildEarningsDays(rows: EarningsRow[], monday: string, weeks: number, heldSymbols: string[], perSession = PER_SESSION): EarningsDay[] {
  const held = new Set(heldSymbols.map((symbol) => symbol.toUpperCase()));
  const dates = Array.from({ length: weeks * 7 }, (_, index) => addDays(monday, index)).filter((_, index) => index % 7 < 5);
  const ranked = [...rows].sort((a, b) => (b.revenueEstimate ?? -1) - (a.revenueEstimate ?? -1));
  return dates.map((date) => {
    // Finnhub sometimes lists a company twice on one day.
    const onDay = [...new Map(ranked.filter((row) => row.date === date).reverse().map((row) => [row.symbol, row])).values()].reverse().map((row) => ({
      symbol: row.symbol,
      // Two out of three have not announced a session; "dmh" (during hours) is too rare to have its own.
      hour: row.hour === "bmo" || row.hour === "amc" ? row.hour : "",
      epsEstimate: row.epsEstimate,
      epsActual: row.epsActual,
      held: held.has(row.symbol),
    }));
    // Holdings are added on top of the cut rather than taking one of its slots.
    const top = new Set(["bmo", "amc", ""].flatMap((hour) => onDay.filter((entry) => !entry.held && entry.hour === hour).slice(0, perSession)));
    return { date, entries: [...onDay.filter((entry) => entry.held), ...onDay.filter((entry) => top.has(entry))] };
  });
}

export type HeldEarnings = EarningsEntry & { date: string; daysAway: number };

/** Each holding's next report, soonest first, then what was reported lately, newest first. */
export function buildHeldEarnings(rows: EarningsRow[], today: string): HeldEarnings[] {
  const items = rows
    .map(({ symbol, hour, epsEstimate, epsActual, date }) => ({ symbol, hour, epsEstimate, epsActual, date, held: true, daysAway: daysBetween(today, date) }))
    .sort((a, b) => a.daysAway - b.daysAway);
  const pending = items.filter((item) => item.daysAway >= 0 && item.epsActual === null);
  return [
    ...pending.filter((item, index) => pending.findIndex((other) => other.symbol === item.symbol) === index),
    ...items.filter((item) => !pending.includes(item)).reverse(),
  ];
}

export type UpcomingEarnings = { symbol: string; date: string; hour: string; daysAway: number };

/** Holdings that have yet to report, soonest first. */
export function buildUpcomingEarnings(rows: EarningsRow[], today: string, heldSymbols: string[]): UpcomingEarnings[] {
  const held = new Set(heldSymbols.map((symbol) => symbol.toUpperCase()));
  return rows
    .filter((row) => held.has(row.symbol) && row.epsActual === null && row.date >= today)
    .map(({ symbol, date, hour }) => ({ symbol, date, hour, daysAway: daysBetween(today, date) }))
    .sort((a, b) => a.daysAway - b.daysAway);
}

export async function fetchEarningsCalendar(from: string, to: string, apiKey: string, symbol?: string): Promise<EarningsRow[]> {
  const url = new URL("https://finnhub.io/api/v1/calendar/earnings");
  url.searchParams.set("from", from);
  url.searchParams.set("to", to);
  if (symbol) url.searchParams.set("symbol", symbol);
  url.searchParams.set("token", apiKey);
  const response = await fetch(url, { next: { revalidate: 60 * 60 }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Finnhub earnings calendar failed: ${response.status}`);
  return ((await response.json()) as { earningsCalendar?: EarningsRow[] }).earningsCalendar ?? [];
}

export function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

/** Finnhub dates are US Eastern trading days; a Taipei evening is still the same US morning. */
export function easternToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
}
