import type { AssetType, Locale } from "@/lib/types";

const units: Record<Locale, { lot: [string, string]; share: [string, string]; coin: string }> = {
  en: { lot: ["lot", "lots"], share: ["share", "shares"], coin: "" },
  es: { lot: ["lote", "lotes"], share: ["acción", "acciones"], coin: "" },
  ja: { lot: ["単元", "単元"], share: ["株", "株"], coin: "" },
  ko: { lot: ["로트", "로트"], share: ["주", "주"], coin: "" },
  zh: { lot: ["張", "張"], share: ["股", "股"], coin: "顆" },
};

export type QuantityPart = { value: string; unit: string };

/** A quantity the way people say it. Taiwan holdings are stored in lots of 1,000, so 1.35 reads "1 張 350 股". */
export function quantityParts(quantity: number, assetType: AssetType, locale: Locale): QuantityPart[] {
  const u = units[locale];
  const part = (amount: number, [one, many]: [string, string]) => ({
    value: amount.toLocaleString("en-US", { maximumFractionDigits: 8 }),
    unit: amount === 1 ? one : many,
  });
  if (assetType === "crypto") return [part(quantity, [u.coin, u.coin])];
  if (assetType !== "tw_stock") return [part(quantity, u.share)];

  // Rounded first, so 1.35 lots is 350 loose shares and not 350.0000000000001.
  const total = Number((quantity * 1000).toFixed(4));
  const lots = Math.floor(total / 1000);
  const loose = Number((total - lots * 1000).toFixed(4));
  return [...(lots ? [part(lots, u.lot)] : []), ...(loose || !lots ? [part(loose, u.share)] : [])];
}

export function quantityText(quantity: number, assetType: AssetType, locale: Locale) {
  return quantityParts(quantity, assetType, locale).map(({ value, unit }) => unit ? `${value} ${unit}` : value).join(" ");
}
