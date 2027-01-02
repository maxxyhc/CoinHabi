// Finnhub's calendar carries tickers only. These are the large reporters people
// recognise by name; anything else shows its ticker alone.
const names: Record<string, string> = {
  AAPL: "Apple", ABBV: "AbbVie", ABNB: "Airbnb", ABT: "Abbott", ACN: "Accenture", ADBE: "Adobe", AMAT: "Applied Materials", AMD: "AMD", AMGN: "Amgen", AMZN: "Amazon",
  ANET: "Arista", ARM: "Arm", ASML: "ASML", AVGO: "Broadcom", AXP: "American Express", AZN: "AstraZeneca", AZO: "AutoZone", BA: "Boeing", BABA: "Alibaba", BAC: "Bank of America",
  BBY: "Best Buy", BIDU: "Baidu", BKNG: "Booking", BLK: "BlackRock", BMY: "Bristol Myers", BP: "BP", "BRK.A": "Berkshire", "BRK.B": "Berkshire", C: "Citigroup", CAT: "Caterpillar",
  CCL: "Carnival", CMCSA: "Comcast", CMG: "Chipotle", COF: "Capital One", COIN: "Coinbase", COP: "ConocoPhillips", COST: "Costco", CRM: "Salesforce", CRWD: "CrowdStrike", CSCO: "Cisco",
  CVS: "CVS Health", CVX: "Chevron", DAL: "Delta", DE: "Deere", DELL: "Dell", DG: "Dollar General", DIS: "Disney", DUK: "Duke Energy", EBAY: "eBay", ELV: "Elevance",
  F: "Ford", FDX: "FedEx", GE: "GE Aerospace", GILD: "Gilead", GIS: "General Mills", GM: "General Motors", GOOG: "Alphabet", GOOGL: "Alphabet", GS: "Goldman Sachs", HCA: "HCA",
  HD: "Home Depot", HON: "Honeywell", HOOD: "Robinhood", HPQ: "HP", HUM: "Humana", IBM: "IBM", INTC: "Intel", INTU: "Intuit", ISRG: "Intuitive", JBL: "Jabil",
  JD: "JD.com", JNJ: "Johnson & Johnson", JPM: "JPMorgan", KKR: "KKR", KO: "Coca-Cola", KR: "Kroger", LEN: "Lennar", LLY: "Eli Lilly", LMT: "Lockheed Martin", LOW: "Lowe's",
  LRCX: "Lam Research", LULU: "Lululemon", LUV: "Southwest", MA: "Mastercard", MCD: "McDonald's", MDT: "Medtronic", META: "Meta", MMM: "3M", MO: "Altria", MRK: "Merck",
  MRVL: "Marvell", MS: "Morgan Stanley", MSFT: "Microsoft", MSTR: "Strategy", MU: "Micron", NEE: "NextEra", NFLX: "Netflix", NIO: "NIO", NKE: "Nike", NOW: "ServiceNow",
  NVDA: "NVIDIA", NVO: "Novo Nordisk", NXPI: "NXP", ORCL: "Oracle", PANW: "Palo Alto", PDD: "PDD", PEP: "PepsiCo", PFE: "Pfizer", PG: "Procter & Gamble", PLTR: "Palantir",
  PM: "Philip Morris", PYPL: "PayPal", QCOM: "Qualcomm", RIVN: "Rivian", ROKU: "Roku", RTX: "RTX", SBUX: "Starbucks", SCHW: "Schwab", SHEL: "Shell", SHOP: "Shopify",
  SMCI: "Supermicro", SNOW: "Snowflake", SOFI: "SoFi", SONY: "Sony", SPOT: "Spotify", T: "AT&T", TGT: "Target", TJX: "TJX", TM: "Toyota", TMO: "Thermo Fisher",
  TMUS: "T-Mobile", TSLA: "Tesla", TSM: "TSMC", TXN: "Texas Instruments", UAL: "United Airlines", UBER: "Uber", ULTA: "Ulta", UNH: "UnitedHealth", UPS: "UPS", USB: "U.S. Bancorp",
  V: "Visa", VZ: "Verizon", WBD: "Warner Bros.", WFC: "Wells Fargo", WMT: "Walmart", XOM: "ExxonMobil",
};

export const companyName = (symbol: string): string | undefined => names[symbol];
