import { NextResponse } from "next/server";
import { addDays, buildEarningsDays, fetchEarningsCalendar } from "@/lib/market/earnings";

// POST so the user's holdings travel in the body, not the URL.
export async function POST(request: Request) {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "FINNHUB_API_KEY is not configured." }, { status: 503 });
  }

  const { monday, weeks = 1, symbols = [] } = (await request.json()) as { monday?: string; weeks?: number; symbols?: string[] };
  if (!monday || !/^\d{4}-\d{2}-\d{2}$/.test(monday) || new Date(`${monday}T00:00:00Z`).getUTCDay() !== 1) {
    return NextResponse.json({ error: "monday must be a Monday (YYYY-MM-DD)." }, { status: 400 });
  }
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 6) {
    return NextResponse.json({ error: "weeks must be 1 to 6." }, { status: 400 });
  }

  try {
    // One week per call: Finnhub truncates long ranges, and a busy week alone has ~1,300 reporters.
    const rows = await Promise.all(Array.from({ length: weeks }, (_, index) => {
      const start = addDays(monday, index * 7);
      return fetchEarningsCalendar(start, addDays(start, 4), apiKey);
    }));
    return NextResponse.json({ days: buildEarningsDays(rows.flat(), monday, weeks, symbols) });
  } catch {
    return NextResponse.json({ error: "Earnings calendar is unavailable." }, { status: 502 });
  }
}
