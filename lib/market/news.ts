export type NewsItem = {
  id: number;
  symbol: string;
  headline: string;
  source: string;
  url: string;
  datetime: number;
  /** Set on crypto news only, which is not tied to one coin. */
  topic?: CryptoTopic;
};

export type CryptoTopic = "policy" | "institution" | "market";

type FinnhubNews = { id: number; headline: string; summary: string; source: string; url: string; datetime: number };

const PER_SYMBOL = 5;

// Finnhub tags ~250 articles a week to a large cap, many of them listicles
// ("3 dividend stocks to buy") that merely list the ticker. Keep an article only
// when its headline or summary names the company itself.
export function mentions(article: Pick<FinnhubNews, "headline" | "summary">, symbol: string, name: string) {
  const nameWord = name.split(/[\s,.]+/)[0];
  const terms = [symbol, ...(nameWord.length >= 3 ? [nameWord] : [])]
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`\\b(${terms.join("|")})\\b`, "i").test(`${article.headline} ${article.summary}`);
}

export async function fetchCompanyNews(symbol: string, name: string, apiKey: string): Promise<NewsItem[]> {
  const to = new Date();
  const from = new Date(to.getTime() - 7 * 86400000);
  const url = new URL("https://finnhub.io/api/v1/company-news");
  url.searchParams.set("symbol", symbol);
  url.searchParams.set("from", from.toISOString().slice(0, 10));
  url.searchParams.set("to", to.toISOString().slice(0, 10));
  url.searchParams.set("token", apiKey);

  try {
    const response = await fetch(url, { next: { revalidate: 15 * 60 }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) return [];
    const articles = (await response.json()) as FinnhubNews[];
    return articles
      .filter((article) => article.headline && article.url && mentions(article, symbol, name))
      .sort((a, b) => b.datetime - a.datetime)
      .slice(0, PER_SYMBOL)
      .map(({ id, headline, source, url: link, datetime }) => ({ id, symbol, headline, source, url: link, datetime }));
  } catch {
    return [];
  }
}

const POLICY = /\b(SEC|CFTC|Fed|FOMC|Federal Reserve|central banks?|regulat\w+|laws?|bill|Congress|Senate|White House|Treasury Department|(GENIUS|CLARITY) Act|MiCA|stablecoin (rules?|regime)|(crypto|bitcoin) reserves?|sanctions?|tax(es)?)\b/i;
const INSTITUTION = /\b(ETFs?|BlackRock|Fidelity|Grayscale|JPMorgan|Goldman Sachs|Morgan Stanley|Citi(group|bank)?|Visa|Mastercard|institution\w*|banks?|asset managers?|Wall Street)\b/i;
// Case-sensitive, so "a trading strategy" is not mistaken for the company.
const STRATEGY = /\b(Strategy (adds|buys|bought|sells|sold|holds|acquires|raises)|MicroStrategy|Saylor)\b/;
const MAJOR_COIN = /\b(bitcoin|btc|ethereum|ether|eth)\b/i;
const MARKET_MOVE = /\b(record|all-time high|rall(y|ies)|surges?|soars?|plunges?|tumbles?|slumps?|crash(es)?|upgrade)\b/i;

/** Finnhub's crypto feed is every story from a few outlets; null means it is not worth a slot. */
export function cryptoTopic(headline: string): CryptoTopic | null {
  if (POLICY.test(headline)) return "policy";
  if (INSTITUTION.test(headline) || STRATEGY.test(headline)) return "institution";
  return MAJOR_COIN.test(headline) && MARKET_MOVE.test(headline) ? "market" : null;
}

/** Two outlets covering one event share at least three longer words. */
export function sameStory(a: string, b: string) {
  const words = (text: string) => new Set(text.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
  const other = words(b);
  return [...words(a)].filter((word) => other.has(word)).length >= 3;
}

const MAX_CRYPTO = 12;

export async function fetchCryptoNews(apiKey: string): Promise<NewsItem[]> {
  const url = new URL("https://finnhub.io/api/v1/news");
  url.searchParams.set("category", "crypto");
  url.searchParams.set("token", apiKey);

  try {
    const response = await fetch(url, { next: { revalidate: 15 * 60 }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) return [];
    const articles = ((await response.json()) as FinnhubNews[]).sort((a, b) => b.datetime - a.datetime);
    const kept: NewsItem[] = [];
    for (const { id, headline, source, url: link, datetime } of articles) {
      const topic = headline && link ? cryptoTopic(headline) : null;
      if (!topic || kept.some((item) => sameStory(item.headline, headline))) continue;
      kept.push({ id, symbol: "", headline, source, url: link, datetime, topic });
      if (kept.length === MAX_CRYPTO) break;
    }
    return kept;
  } catch {
    return [];
  }
}
