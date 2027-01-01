import { NextResponse } from "next/server";
import { addDays, buildUpcomingEarnings, fetchEarningsCalendar } from "@/lib/market/earnings";

// POST so the user's holdings travel in the body, not the URL.
export async function POST(request: Request) {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "FINNHUB_API_KEY is not configured." }, { status: 503 });
  }

  const { symbols = [] } = (await request.json()) as { symbols?: string[] };
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  try {
    // One week per call: Finnhub truncates long ranges, and a busy week alone has ~1,300 reporters.
    const weeks = await Promise.all(
      [0, 7].map((start) => fetchEarningsCalendar(addDays(today, start), addDays(today, start + 6), apiKey)),
    );
    return NextResponse.json({ items: buildUpcomingEarnings(weeks.flat(), today, symbols) });
  } catch {
    return NextResponse.json({ error: "Earnings calendar is unavailable." }, { status: 502 });
  }
}
