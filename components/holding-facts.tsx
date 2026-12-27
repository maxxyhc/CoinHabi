"use client";

import clsx from "clsx";
import { GainCoverageWarning } from "@/components/gain-coverage-warning";
import { useMoney } from "@/components/money-context";
import { formatPercent } from "@/lib/calculations";
import { getDictionary } from "@/lib/i18n";
import { formatCurrentPrice } from "@/lib/money";
import type { AssetType, EnrichedHolding, Locale } from "@/lib/types";

const copy: Record<Locale, { up: string; down: string; flat: string; unknown: string; addCost: string; held: string }> = {
  en: { up: "You're up", down: "You're down", flat: "Break-even", unknown: "Profit unknown", addCost: "Add your cost to see it", held: "Holding" },
  es: { up: "Vas ganando", down: "Vas perdiendo", flat: "Sin cambios", unknown: "Ganancia desconocida", addCost: "Añade tu coste para verla", held: "Tienes" },
  ja: { up: "現在の利益", down: "現在の損失", flat: "損益なし", unknown: "損益不明", addCost: "取得単価を入力すると表示されます", held: "保有数" },
  ko: { up: "현재 수익", down: "현재 손실", flat: "손익 없음", unknown: "손익 알 수 없음", addCost: "매입가를 입력하면 볼 수 있어요", held: "보유" },
  zh: { up: "目前賺", down: "目前賠", flat: "目前打平", unknown: "還算不出損益", addCost: "補上成本就看得到", held: "持有" },
};

function formatQuantityNumber(value: number, maximumFractionDigits: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits, minimumFractionDigits: 0 });
}

export function formatHoldingQuantity(quantity: number, assetType: AssetType, locale: Locale) {
  if (assetType === "tw_stock") {
    return `${formatQuantityNumber(quantity, 4)} ${locale === "zh" ? "張" : quantity === 1 ? "lot" : "lots"}`;
  }
  if (assetType === "us_stock") {
    return `${formatQuantityNumber(quantity, 8)} ${locale === "zh" ? "股" : quantity === 1 ? "share" : "shares"}`;
  }
  if (assetType === "cash") return formatQuantityNumber(quantity, 2);
  return formatQuantityNumber(quantity, 8);
}

export function formatTaiwanShares(lots: number, locale: Locale) {
  const shares = formatQuantityNumber(lots * 1000, 0);
  return locale === "zh" ? `約 ${shares} 股` : `Approx. ${shares} shares`;
}

/** Profit first, then the three numbers that explain it: price, amount held and average cost. */
export function HoldingFacts({ holding, locale }: { holding: EnrichedHolding; locale: Locale }) {
  const money = useMoney();
  const t = getDictionary(locale);
  const c = copy[locale];
  const gain = holding.gainKnown ? holding.gainUsd : null;
  const label = gain === null ? c.unknown : gain > 0 ? c.up : gain < 0 ? c.down : c.flat;
  const facts = [
    { label: t.currentPrice, value: formatCurrentPrice(holding.quote, money) ?? t.priceUnavailable },
    { label: c.held, value: formatHoldingQuantity(holding.quantity, holding.asset_type, locale) },
    { label: t.averageCost, value: holding.cost_known === false ? t.costUnknown : money.fmtAmountFull(holding.average_cost, holding.cost_currency) },
  ];

  return (
    <div>
      <div className="flex items-center gap-0.5 text-sm text-titanium">
        {label}
        {holding.gainEstimated && <GainCoverageWarning compact label={t.gainEstimateWarning} text={t.gainEstimateWarning} />}
      </div>
      {gain === null ? (
        <p className="mt-1 text-sm font-medium text-ink">{c.addCost}</p>
      ) : (
        <p className={clsx("mt-0.5 flex flex-wrap items-baseline gap-x-2 font-semibold", gain > 0 ? "text-mint" : gain < 0 ? "text-rose" : "text-ink")}>
          <span className="text-2xl tracking-tight">{money.fmtUsd(Math.abs(gain))}</span>
          <span className="text-sm">{formatPercent(holding.gainPercent)}</span>
        </p>
      )}
      <dl className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
        {facts.map((fact) => (
          <div className="flex items-baseline justify-between gap-4" key={fact.label}>
            <dt className="shrink-0 text-titanium">{fact.label}</dt>
            <dd className="min-w-0 break-words text-right font-medium text-ink">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
