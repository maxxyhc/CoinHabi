"use client";

import { useState } from "react";
import clsx from "clsx";
import { ChevronRight, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { formatHoldingQuantity } from "@/components/holding-facts";
import { InvestmentCost } from "@/components/investment-cost";
import { useMoney } from "@/components/money-context";
import { formatPercent, type getPortfolioTotals } from "@/lib/calculations";
import { getDictionary, tx } from "@/lib/i18n";
import type { AssetType, EnrichedHolding, Locale } from "@/lib/types";

const MAX_CARDS = 6;
const CARD_HEIGHT = 196;
/** How much of each card shows while stacked, and once another card is pulled out. */
const PEEK = 50;
const PEEK_COMPACT = 38;
/** The pocket covers this much of the lowest card. */
const POCKET_OVERLAP = 48;

const copy: Record<Locale, { held: string; share: string; more: (count: number) => string }> = {
  en: { held: "Holding", share: "of portfolio", more: (count) => `+${count} more` },
  es: { held: "Tienes", share: "de la cartera", more: (count) => `+${count} más` },
  ja: { held: "保有数", share: "構成比", more: (count) => `ほか ${count} 件` },
  ko: { held: "보유", share: "비중", more: (count) => `외 ${count}개` },
  zh: { held: "持有", share: "佔比", more: (count) => `還有 ${count} 檔` },
};

/** Same hue per asset type as the holdings list, darkened so white text stays readable. */
export function cardColor(assetType: AssetType) {
  if (assetType === "tw_stock") return "linear-gradient(135deg, #27907a, #0f5344)";
  if (assetType === "crypto") return "linear-gradient(135deg, #b87a26, #714509)";
  return "linear-gradient(135deg, #6468dc, #3632a0)";
}

export function CardWallet({
  costHoldings,
  holdings,
  locale,
  totals,
  onAddHolding,
  onOpenHoldings,
}: {
  costHoldings: EnrichedHolding[];
  holdings: EnrichedHolding[];
  locale: Locale;
  totals: ReturnType<typeof getPortfolioTotals>;
  onAddHolding: () => void;
  onOpenHoldings: () => void;
}) {
  const money = useMoney();
  const t = getDictionary(locale);
  const c = copy[locale];
  const [openId, setOpenId] = useState<string | null>(null);
  const cards = [...holdings].sort((a, b) => b.valueUsd - a.valueUsd).slice(0, MAX_CARDS);
  const hidden = holdings.length - cards.length;
  // A single card has nothing covering it, so it is always shown in full.
  const openIndex = cards.length === 1 ? 0 : cards.findIndex((card) => card.id === openId);
  const stackHeight = openIndex >= 0
    ? CARD_HEIGHT + 12 + (cards.length - 1) * PEEK_COMPACT + POCKET_OVERLAP
    : (cards.length - 1) * PEEK + 64 + POCKET_OVERLAP;
  const dayPositive = totals.dayChange >= 0;

  return (
    <section className="card-wallet">
      <div className="relative px-2 pb-4 pt-2">
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2.5">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-titanium">{tx(locale, "Total portfolio")}</p>
            <p className="mt-1 text-[2.5rem] font-semibold leading-none tracking-[-0.045em] text-ink">
              {money.fmtUsd(totals.totalValue)}
            </p>
          </div>
          <span
            className={clsx(
              "flex shrink-0 items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-xs font-semibold",
              dayPositive ? "text-mint" : "text-rose",
            )}
          >
            {dayPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {money.fmtUsd(totals.dayChange)} · {formatPercent(totals.dayChangePercent)} {tx(locale, "today")}
          </span>
        </div>
        <InvestmentCost holdings={costHoldings} locale={locale} />
      </div>

      {cards.length > 0 ? (
        <div className="card-wallet__stack" style={{ height: stackHeight }}>
          {cards.map((card, index) => {
            const open = index === openIndex;
            const slot = openIndex >= 0 && index > openIndex ? index - 1 : index;
            const top = open ? 0 : openIndex >= 0 ? CARD_HEIGHT + 12 + slot * PEEK_COMPACT : index * PEEK;
            return (
              <button
                aria-expanded={open}
                className="card-wallet__card focus-ring"
                key={card.id}
                onClick={() => setOpenId(open ? null : card.id)}
                style={{ background: cardColor(card.asset_type), height: CARD_HEIGHT, transform: `translateY(${top}px)` }}
                type="button"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="shrink-0 text-base font-semibold">{card.symbol.replace(/\..*$/, "")}</span>
                    <span className="truncate text-xs opacity-80">{card.name}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold">
                    {card.gainKnown ? formatPercent(card.gainPercent) : "N/A"}
                  </span>
                </span>
                <span className="mt-auto text-[2rem] font-semibold leading-none tracking-[-0.04em]">{money.fmtUsd(card.valueUsd)}</span>
                <span className="mt-4 grid grid-cols-3 gap-2 text-sm font-semibold">
                  <CardFact label={c.held} value={formatHoldingQuantity(card.quantity, card.asset_type, locale)} />
                  <CardFact label={t.averageCost} value={card.cost_known === false ? t.costUnknown : money.fmtAmount(card.average_cost, card.cost_currency)} />
                  <CardFact label={c.share} value={`${card.allocationPercent.toFixed(1)}%`} />
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <button className="focus-ring flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-2xl pb-10 text-sm font-semibold" onClick={onAddHolding} type="button">
          <Plus size={22} />
          {tx(locale, "Add holding")}
        </button>
      )}

      <button className="card-wallet__pocket focus-ring" onClick={onOpenHoldings} style={{ marginTop: -POCKET_OVERLAP }} type="button">
        <span className="text-sm">
          {holdings.length} {tx(locale, "assets")}
          {hidden > 0 && <span className="opacity-75"> · {c.more(hidden)}</span>}
        </span>
        <span className="flex items-center gap-0.5 text-sm font-semibold">
          {tx(locale, "View holdings")}
          <ChevronRight size={16} />
        </span>
      </button>
    </section>
  );
}

function CardFact({ label, value }: { label: string; value: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-xs font-normal opacity-80">{label}</span>
      <span className="block truncate">{value}</span>
    </span>
  );
}
