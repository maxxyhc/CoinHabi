import { NextResponse } from "next/server";
import { addDays, buildHeldEarnings, easternToday, fetchEarningsCalendar } from "@/lib/market/earnings";

// Finnhub allows 60 calls a minute and this spends one per holding.
const MAX_SYMBOLS = 30;

// POST so the user's holdings travel in the body, not the URL.
export async function POST(request: Request) {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "FINNHUB_API_KEY is not configured." }, { status: 503 });
  }

  const { symbols = [] } = (await request.json()) as { symbols?: string[] };
  const today = easternToday();
  try {
    const rows = await Promise.all(symbols.slice(0, MAX_SYMBOLS).map(async (symbol) =>
      (await fetchEarningsCalendar(addDays(today, -30), addDays(today, 100), apiKey, symbol)).map((row) =>
        // An ADR comes back as its home listing (TSM as 2330.TW) with that currency's figures.
        row.symbol === symbol ? row : { ...row, symbol, epsEstimate: null, epsActual: null }),
    ));
    return NextResponse.json({ items: buildHeldEarnings(rows.flat(), today) });
  } catch {
    return NextResponse.json({ error: "Earnings calendar is unavailable." }, { status: 502 });
  }
}
