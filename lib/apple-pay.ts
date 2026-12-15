import { supportedCurrencies, type Currency } from "@/lib/types";

// Longest prefixes first: "NT$" must win over "$".
const currencyMarks: Array<[string, Currency]> = [
  ["NT$", "TWD"],
  ["US$", "USD"],
  ["HK$", "HKD"],
  ["CA$", "CAD"],
  ["AU$", "AUD"],
  ["SG$", "SGD"],
  ["JP¥", "JPY"],
  ["CN¥", "CNY"],
  ["A$", "AUD"],
  ["C$", "CAD"],
  ["S$", "SGD"],
  ["€", "EUR"],
  ["£", "GBP"],
  ["₩", "KRW"],
  ["₹", "INR"],
];

function detectCurrency(text: string, fallback: Currency): Currency {
  const upper = text.toUpperCase();
  const code = supportedCurrencies.find((currency) => new RegExp(`\\b${currency}\\b`).test(upper));
  if (code) return code;
  const mark = currencyMarks.find(([symbol]) => upper.includes(symbol.toUpperCase()));
  if (mark) return mark[1];
  if (text.includes("¥") || text.includes("￥")) return fallback === "CNY" ? "CNY" : "JPY";
  return fallback;
}

function parseNumber(text: string): number | null {
  const raw = text.replace(/[^\d.,]/g, "");
  if (!raw) return null;
  const lastComma = raw.lastIndexOf(",");
  const lastDot = raw.lastIndexOf(".");
  let normalized: string;
  if (lastComma >= 0 && lastDot >= 0) {
    normalized = lastComma > lastDot
      ? raw.replace(/\./g, "").replace(",", ".")
      : raw.replace(/,/g, "");
  } else if (lastComma >= 0) {
    // "1,200" is a thousands group; "12,50" is a decimal comma.
    normalized = /^\d{1,3}(,\d{3})+$/.test(raw) ? raw.replace(/,/g, "") : raw.replace(",", ".");
  } else {
    normalized = raw;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/**
 * Shortcuts passes the Wallet transaction amount as a display string such as
 * "NT$1,200.00" or "$4.50"; a bare "$" is read in the user's ledger currency.
 */
export function parseShortcutAmount(input: unknown, fallback: Currency): { amount: number; currency: Currency } | null {
  if (typeof input === "number") {
    return Number.isFinite(input) && input > 0 ? { amount: input, currency: fallback } : null;
  }
  if (typeof input !== "string") return null;
  const amount = parseNumber(input);
  if (amount === null || amount <= 0) return null;
  return { amount, currency: detectCurrency(input, fallback) };
}

// Food before transport so "Uber Eats" is a meal, not a ride.
const categoryKeywords: Array<[string, string[]]> = [
  ["food", ["7-eleven", "7-11", "統一超商", "全家", "familymart", "萊爾富", "hi-life", "ok mart", "starbucks", "星巴克", "mcdonald", "麥當勞", "肯德基", "kfc", "路易莎", "louisa", "cama", "85度c", "uber eats", "ubereats", "foodpanda", "restaurant", "cafe", "coffee", "餐", "食", "飲", "麵", "鍋", "壽司"]],
  ["transport", ["uber", "taxi", "台灣大車隊", "計程車", "高鐵", "台鐵", "捷運", "metro", "悠遊卡", "easycard", "中油", "台塑", "加油", "parking", "停車", "lyft", "grab", "ubike", "irent", "gogoro"]],
  ["entertainment", ["netflix", "spotify", "steam", "playstation", "nintendo", "disney", "youtube", "kkbox", "威秀", "vieshow", "秀泰", "cinema", "影城", "ktv"]],
  ["health", ["pharmacy", "藥局", "屈臣氏", "watsons", "康是美", "cosmed", "大樹", "診所", "clinic", "醫院", "hospital", "dental", "牙醫"]],
  ["housing", ["ikea", "特力屋", "b&q", "台電", "自來水", "電信", "中華電信", "台灣大哥大", "遠傳"]],
  ["shopping", ["apple", "amazon", "momo", "pchome", "蝦皮", "shopee", "uniqlo", "zara", "costco", "好市多", "家樂福", "carrefour", "全聯", "px mart", "新光三越", "sogo", "百貨", "無印良品", "muji", "大創", "daiso"]],
];

export function guessExpenseCategory(merchant: string): string {
  const name = merchant.toLowerCase();
  const match = categoryKeywords.find(([, words]) => words.some((word) => name.includes(word)));
  return match ? match[0] : "other_expense";
}

/** The payment's calendar date in the user's zone (a 7am Taipei tap is still "yesterday" in UTC). */
export function dateInTimeZone(now: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}
