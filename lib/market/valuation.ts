// Price/earnings by Yahoo-style symbol. Losses, funds and markets without a
// free source have none.

const DAY = 60 * 60 * 24;

export async function fetchPriceEarnings(symbols: string[]): Promise<Record<string, number>> {
  const listed = symbols.filter((symbol) => symbol.endsWith(".TW"));
  const otc = symbols.filter((symbol) => symbol.endsWith(".TWO"));
  const us = symbols.filter((symbol) => !symbol.includes("."));
  const found = await Promise.all([
    listed.length ? fetchTable("https://openapi.twse.com.tw/v1/exchangeReport/BWIBBU_ALL", "Code", "PEratio", ".TW", listed) : [],
    otc.length ? fetchTable("https://www.tpex.org.tw/openapi/v1/tpex_mainboard_peratio_analysis", "SecuritiesCompanyCode", "PriceEarningRatio", ".TWO", otc) : [],
    Promise.all(us.map(fetchUs)),
  ]);
  return Object.fromEntries(found.flat().filter(([, ratio]) => Number.isFinite(ratio) && ratio > 0));
}

async function getJson<T>(url: string | URL): Promise<T | null> {
  try {
    const response = await fetch(url, { next: { revalidate: DAY }, signal: AbortSignal.timeout(10000) });
    return response.ok ? await response.json() as T : null;
  } catch {
    return null;
  }
}

async function fetchTable(url: string, code: string, ratio: string, suffix: string, symbols: string[]): Promise<Array<[string, number]>> {
  const rows = await getJson<Array<Record<string, string>>>(url);
  return (rows ?? [])
    .filter((row) => symbols.includes(`${row[code]}${suffix}`))
    .map((row) => [`${row[code]}${suffix}`, Number.parseFloat(row[ratio])]);
}

async function fetchUs(symbol: string): Promise<[string, number]> {
  const url = new URL("https://finnhub.io/api/v1/stock/metric");
  url.searchParams.set("symbol", symbol);
  url.searchParams.set("metric", "all");
  url.searchParams.set("token", process.env.FINNHUB_API_KEY ?? "");
  const data = await getJson<{ metric?: { peTTM?: number | null } }>(url);
  return [symbol, data?.metric?.peTTM ?? Number.NaN];
}
