"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { cardColor } from "@/components/card-wallet";
import { GainCoverageWarning } from "@/components/gain-coverage-warning";
import { formatHoldingQuantity } from "@/components/holding-facts";
import { HoldingsNews } from "@/components/holdings-news";
import { Section, TodayMovers, UpcomingPayments } from "@/components/home-summary";
import { moneyLeftCopy, upcomingPayments } from "@/components/mobile-portfolio-app";
import { MoneyProvider, useMoney } from "@/components/money-context";
import { TradingViewWidget, toTradingViewSymbol } from "@/components/tradingview-widget";
import { formatPercent, type getPortfolioTotals } from "@/lib/calculations";
import { getMoneyLeft } from "@/lib/financial-summary";
import { getDictionary } from "@/lib/i18n";
import type { UpcomingEarnings } from "@/lib/market/earnings";
import { formatCurrentPrice, formatWholeUsd, type MoneyFmt } from "@/lib/money";
import type { CashflowTransaction, Debt, EnrichedHolding, Locale, MonthlyBudget, RecurringExpense } from "@/lib/types";

/** Seven cards fill the stack, each showing PEEK; fewer spread out, more scroll. */
const STACK_HEIGHT = 390;
const PEEK = 52;
const MAX_PEEK = 84;
const LAST_CARD = STACK_HEIGHT - 6 * PEEK;
const CARD_HEIGHT = 150;
const CHART_HEIGHT = 374;

type Copy = {
  held: string; profit: string; share: (percent: string) => string;
  reports: (name: string, date: string, hour: string) => string; beforeOpen: string; afterClose: string;
  today: string; inDays: (days: number) => string; others: (count: number) => string;
  spent: (amount: string) => string; addEntry: string; addHolding: string;
};
const copy: Record<Locale, Copy> = {
  en: { held: "Holding", profit: "Total gain", share: (p) => `${p} of portfolio`, reports: (n, d, h) => `${n} reports earnings ${d} ET${h}`, beforeOpen: ", before open", afterClose: ", after close", today: "Today", inDays: (d) => `In ${d} ${d === 1 ? "day" : "days"}`, others: (c) => ` · +${c} more`, spent: (a) => `Spent ${a}`, addEntry: "Add entry", addHolding: "Add holding" },
  es: { held: "Tienes", profit: "Ganancia total", share: (p) => `${p} de la cartera`, reports: (n, d, h) => `${n} publica resultados el ${d} (ET)${h}`, beforeOpen: ", antes de la apertura", afterClose: ", tras el cierre", today: "Hoy", inDays: (d) => `En ${d} ${d === 1 ? "día" : "días"}`, others: (c) => ` · +${c} más`, spent: (a) => `Gastado ${a}`, addEntry: "Añadir registro", addHolding: "Añadir posición" },
  ja: { held: "保有数", profit: "累計損益", share: (p) => `構成比 ${p}`, reports: (n, d, h) => `${n} 決算発表 ${d}（米東部）${h}`, beforeOpen: "寄り付き前", afterClose: "引け後", today: "今日", inDays: (d) => `あと${d}日`, others: (c) => ` · ほか ${c} 社`, spent: (a) => `支出 ${a}`, addEntry: "記録を追加", addHolding: "保有資産を追加" },
  ko: { held: "보유", profit: "총 손익", share: (p) => `비중 ${p}`, reports: (n, d, h) => `${n} 실적 발표 ${d} (미 동부)${h}`, beforeOpen: " 개장 전", afterClose: " 마감 후", today: "오늘", inDays: (d) => `${d}일 후`, others: (c) => ` · 외 ${c}개`, spent: (a) => `지출 ${a}`, addEntry: "기록 추가", addHolding: "자산 추가" },
  zh: { held: "持有", profit: "總賺賠", share: (p) => `佔 ${p}`, reports: (n, d, h) => `${n} 美東 ${d} ${h}公布財報`, beforeOpen: "盤前", afterClose: "盤後", today: "今天", inDays: (d) => `還有 ${d} 天`, others: (c) => ` · 另有 ${c} 檔`, spent: (a) => `已花 ${a}`, addEntry: "新增紀錄", addHolding: "新增持倉" },
};

const shortSymbol = (symbol: string) => symbol.replace(/\..*$/, "");
const tone = (value: number) => (value >= 0 ? "text-mint" : "text-rose");

export function DesktopHome({
  budgets,
  debts,
  holdings,
  ledgerMoney,
  locale,
  recurringExpenses,
  totals,
  transactions,
  onAddHolding,
  onOpenLedger,
}: {
  budgets: MonthlyBudget[];
  debts: Debt[];
  /** One entry per asset, already merged across accounts. */
  holdings: EnrichedHolding[];
  ledgerMoney: MoneyFmt;
  locale: Locale;
  recurringExpenses: RecurringExpense[];
  totals: ReturnType<typeof getPortfolioTotals>;
  transactions: CashflowTransaction[];
  onAddHolding: () => void;
  onOpenLedger: () => void;
}) {
  const cards = useMemo(() => [...holdings].sort((a, b) => b.valueUsd - a.valueUsd), [holdings]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = cards.find((card) => card.id === selectedId) ?? cards[0] ?? null;

  return (
    <div className="space-y-5">
      <section className="open-wallet">
        <div className="min-w-0 p-7">
          <WalletTotals locale={locale} totals={totals} />
          {selected ? (
            <>
              <CardStack cards={cards} locale={locale} selected={selected} onSelect={setSelectedId} />
              <EarningsReminder cards={cards} locale={locale} onSelect={setSelectedId} />
            </>
          ) : (
            <button className="focus-ring mt-6 flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-2xl text-sm font-semibold" onClick={onAddHolding} type="button">
              <Plus size={22} />
              {copy[locale].addHolding}
            </button>
          )}
        </div>
        {selected && <PulledCard card={selected} key={selected.id} locale={locale} />}
      </section>

      <div className="home-columns">
        {/* Ledger figures keep the ledger's own currency, so they match the ledger page. */}
        <MoneyProvider money={ledgerMoney}>
          <MonthBudget budgets={budgets} locale={locale} transactions={transactions} onOpenLedger={onOpenLedger} />
          <UpcomingPayments plain locale={locale} payments={upcomingPayments(new Date(), recurringExpenses, debts)} onOpenLedger={onOpenLedger} />
        </MoneyProvider>
        <TodayMovers plain holdings={holdings} locale={locale} />
      </div>

      {selected && <HoldingsNews holdings={holdings} locale={locale} selected={selected} />}
    </div>
  );
}

function WalletTotals({ locale, totals }: { locale: Locale; totals: ReturnType<typeof getPortfolioTotals> }) {
  const money = useMoney();
  const t = getDictionary(locale);
  const incomplete = totals.gainInvestmentCount > 0 && !totals.gainDataComplete;
  const warning = t.gainCoverageWarning
    .replace("{known}", String(totals.gainKnownCount))
    .replace("{total}", String(totals.gainInvestmentCount));
  return (
    <>
      <p className="text-sm text-titanium">{t.totalValue}</p>
      <p className="mt-1 text-[2.6rem] font-semibold leading-none tracking-[-0.04em] text-ink">{formatWholeUsd(money, totals.totalValue)}</p>
      <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <div className="flex gap-1.5">
          <dt className="text-titanium">{copy[locale].today}</dt>
          <dd className={clsx("font-semibold tabular-nums", tone(totals.dayChange))}>{signed(formatWholeUsd(money, totals.dayChange), totals.dayChange)}</dd>
        </div>
        <div className="flex flex-wrap items-center gap-x-1.5">
          <dt className="text-titanium">{copy[locale].profit}</dt>
          <dd className={clsx("font-semibold tabular-nums", totals.hasGainData ? tone(totals.totalGain) : "text-ink")}>
            {totals.hasGainData ? `${signed(formatWholeUsd(money, totals.totalGain), totals.totalGain)} (${formatPercent(totals.totalReturn)})` : "N/A"}
          </dd>
          {incomplete && <GainCoverageWarning compact label={warning} text={warning} />}
        </div>
      </dl>
    </>
  );
}

function CardStack({ cards, locale, selected, onSelect }: { cards: EnrichedHolding[]; locale: Locale; selected: EnrichedHolding; onSelect: (id: string) => void }) {
  const t = getDictionary(locale);
  const gaps = Math.max(1, cards.length - 1);
  const peek = Math.min(MAX_PEEK, Math.max(PEEK, (STACK_HEIGHT - LAST_CARD) / gaps));
  const height = (cards.length - 1) * peek + (cards.length > 7 ? LAST_CARD : Math.min(CARD_HEIGHT, STACK_HEIGHT - (cards.length - 1) * peek));
  return (
    <div aria-label={t.investmentHoldings} className="open-wallet__stack" role="group" style={{ maxHeight: STACK_HEIGHT }}>
      <div className="relative overflow-hidden rounded-t-[18px]" style={{ height }}>
        {cards.map((card, index) => (
          <button
            aria-pressed={card === selected}
            className="open-wallet__card"
            key={card.id}
            onClick={() => onSelect(card.id)}
            style={{ background: cardColor(card.asset_type), height: CARD_HEIGHT, top: index * peek }}
            type="button"
          >
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="shrink-0 font-semibold">{shortSymbol(card.symbol)}</span>
              <span className="truncate text-xs opacity-85">{card.name}</span>
            </span>
            <span className="shrink-0 text-sm font-semibold tabular-nums">{card.gainKnown ? formatPercent(card.gainPercent) : "N/A"}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function PulledCard({ card, locale }: { card: EnrichedHolding; locale: Locale }) {
  const money = useMoney();
  const t = getDictionary(locale);
  const c = copy[locale];
  const theme = usePageTheme();
  const facts = [
    { label: t.gainLoss, value: card.gainKnown ? signed(formatWholeUsd(money, card.gainUsd), card.gainUsd) : "N/A", estimated: card.gainKnown && card.gainEstimated },
    { label: c.held, value: formatHoldingQuantity(card.quantity, card.asset_type, locale) },
    { label: t.averageCost, value: card.cost_known === false ? t.costUnknown : money.fmtAmountFull(card.average_cost, card.cost_currency) },
    { label: t.currentPrice, value: formatCurrentPrice(card.quote, money) ?? t.priceUnavailable },
  ];
  return (
    <div className="min-w-0 p-7">
      <article className="open-wallet__pulled" style={{ background: cardColor(card.asset_type) }}>
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="truncate text-lg font-semibold">{card.name}</h3>
          <span className="shrink-0 text-sm opacity-90">{t[card.asset_type]} · {c.share(`${card.allocationPercent.toFixed(1)}%`)}</span>
        </div>
        <p className="mb-4 mt-2 text-[2.4rem] font-semibold leading-none tracking-[-0.04em]">{formatWholeUsd(money, card.valueUsd)}</p>
        <TradingViewWidget height={CHART_HEIGHT} locale={locale} symbol={toTradingViewSymbol(card)} theme={theme} />
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-4">
          {facts.map((fact) => (
            <div className="min-w-0" key={fact.label}>
              <dt className="flex min-h-6 items-center text-xs opacity-90">
                {fact.label}
                {fact.estimated && <GainCoverageWarning compact label={t.gainEstimateWarning} text={t.gainEstimateWarning} />}
              </dt>
              <dd className="break-words text-[15px] font-semibold tabular-nums">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </article>
    </div>
  );
}

/** Quiet by design: one line, and only while a US holding reports within two weeks. */
function EarningsReminder({ cards, locale, onSelect }: { cards: EnrichedHolding[]; locale: Locale; onSelect: (id: string) => void }) {
  const c = copy[locale];
  const symbols = cards.filter((card) => card.asset_type === "us_stock").map((card) => card.symbol.toUpperCase()).sort().join(",");
  const [items, setItems] = useState<UpcomingEarnings[]>([]);

  useEffect(() => {
    if (!symbols) return;
    let cancelled = false;
    fetch("/api/market/earnings/upcoming", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbols: symbols.split(",") }),
    })
      .then((response) => response.ok ? response.json() as Promise<{ items: UpcomingEarnings[] }> : { items: [] })
      .then((result) => { if (!cancelled) setItems(result.items); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [symbols]);

  const next = items[0];
  const card = next && cards.find((item) => item.asset_type === "us_stock" && item.symbol.toUpperCase() === next.symbol);
  if (!card) return null;
  const [, month, day] = next.date.split("-").map(Number);
  const hour = next.hour === "bmo" ? c.beforeOpen : next.hour === "amc" ? c.afterClose : "";
  return (
    <button className="focus-ring mt-3 flex min-h-11 w-full items-center gap-2.5 rounded-xl text-left text-sm text-ink hover:underline hover:underline-offset-4" onClick={() => onSelect(card.id)} type="button">
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[#f3cf6b]" />
      <span className="min-w-0 flex-1 font-medium">{c.reports(next.symbol, `${month}/${day}`, hour)}{items.length > 1 && c.others(items.length - 1)}</span>
      <span className="shrink-0 text-titanium">{next.daysAway === 0 ? c.today : c.inDays(next.daysAway)}</span>
    </button>
  );
}

function MonthBudget({ budgets, locale, transactions, onOpenLedger }: { budgets: MonthlyBudget[]; locale: Locale; transactions: CashflowTransaction[]; onOpenLedger: () => void }) {
  const money = useMoney();
  const c = moneyLeftCopy[locale];
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const left = getMoneyLeft(transactions, budgets, month, money.fx);
  const over = left.left < 0;
  const used = left.available > 0 ? Math.min(100, (left.spent / left.available) * 100) : left.spent > 0 ? 100 : 0;
  return (
    <Section
      action={<button className="focus-ring -my-2 flex min-h-11 items-center gap-1 rounded-lg px-1 text-xs font-semibold text-[var(--accent)]" onClick={onOpenLedger} type="button"><Plus size={13} />{copy[locale].addEntry}</button>}
      plain
      title={over ? c.over : c.left}
    >
      <p className={clsx("mt-3 text-[2rem] font-semibold leading-none tracking-[-0.035em] tabular-nums", over ? "text-rose" : "text-ink")}>{money.fmtUsd(Math.abs(left.left))}</p>
      <div aria-hidden="true" className="mt-4 h-2.5 overflow-hidden rounded-full bg-line">
        <div className={clsx("h-full rounded-full", over ? "bg-rose" : "bg-[var(--accent)]")} style={{ width: `${used}%` }} />
      </div>
      <p className="mt-2.5 text-xs text-titanium">{left.basis === "budget" ? c.budget : c.income} {money.fmtUsd(left.available)} · {copy[locale].spent(money.fmtUsd(left.spent))}</p>
    </Section>
  );
}

function signed(text: string, value: number) {
  return value > 0 ? `+${text}` : text;
}

function watchTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"], attributes: true });
  return () => observer.disconnect();
}

function usePageTheme() {
  return useSyncExternalStore<"dark" | "light">(watchTheme, () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"), () => "light");
}
