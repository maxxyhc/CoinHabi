"use client";

import { useMemo, useState } from "react";
import { useMoney } from "@/components/money-context";
import { convertAmount, currencyAmountToUsd, resolveAssetType } from "@/lib/calculations";
import { expenseCategoryLabel } from "@/lib/expense-categories";
import { financeCopy, financeViews, type FinanceViewId } from "@/lib/finance-copy";
import {
  billGroups, buildFinanceYear, monthlyNeed, runway, runwayEvents, usualSpending,
  type FinanceMonth, type RunwayAssets, type RunwayEvent,
} from "@/lib/finance-view";
import { formatWholeUsd } from "@/lib/money";
import type { CashflowTransaction, Currency, Debt, EnrichedHolding, Locale, RecurringExpense } from "@/lib/types";

const OTHERS = "others";
const groupInks = ["#d8b04a", "#d9705a", "#6fb39a", "#a58bdc", "#5fa3cf", "#e59a5c", "#c98aa9"];
const assetColors: Record<keyof RunwayAssets, string> = { tw: "#d8b04a", us: "#6fb39a", crypto: "#8c9fd6" };
const assetKeys = Object.keys(assetColors) as Array<keyof RunwayAssets>;
const dateLocale = (locale: Locale) => locale === "zh" ? "zh-TW" : locale;
const sentenceGap = (locale: Locale) => locale === "zh" || locale === "ja" ? "" : " ";
const monthDate = (key: string) => new Date(Number(key.slice(0, 4)), Number(key.slice(5)) - 1, 1);

const icons: Record<FinanceViewId, React.ReactNode> = {
  year: <><circle cx="10" cy="10" fill="none" opacity=".45" r="6.500" stroke="currentColor" strokeWidth="4" /><path d="M10 3.500A6.500 6.500 0 0 1 16.500 10" fill="none" stroke="currentColor" strokeWidth="4" /></>,
  runway: <><path d="M2 4v12h15z" fill="currentColor" opacity=".45" /><path d="M2 4l15 12" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.500" /></>,
};

type Props = {
  debts: Debt[];
  holdings: EnrichedHolding[];
  locale: Locale;
  recurringExpenses: RecurringExpense[];
  transactions: CashflowTransaction[];
};

/** Two ways to read the same records: where the money goes, and how long it would last. */
export function FinanceView({ debts, holdings, locale, recurringExpenses, transactions }: Props) {
  const c = financeCopy[locale];
  const { fx } = useMoney();
  const [view, setView] = useState<FinanceViewId>(() => {
    const stored = window.localStorage.getItem("financeView");
    return financeViews.find((item) => item === stored) ?? "year";
  });
  const { cost, months } = useMemo(() => {
    const ledger = { debts, recurring: recurringExpenses, today: new Date(), toUsd: (amount: number, currency: Currency) => currencyAmountToUsd(amount, currency, fx) };
    const year = buildFinanceYear({ ...ledger, transactions });
    return { cost: monthlyNeed(year, ledger), months: year };
  }, [debts, fx, recurringExpenses, transactions]);
  const owed = debts.filter((debt) => debt.is_active).reduce((sum, debt) => sum + currencyAmountToUsd(debt.remaining_principal, debt.currency, fx), 0);

  return (
    <div className="finance">
      <div aria-label={c.switchLabel} className="finance-switch" role="group">
        {financeViews.map((item) => (
          <button aria-pressed={item === view} className="focus-ring" key={item} onClick={() => {
            setView(item);
            window.localStorage.setItem("financeView", item);
          }} type="button">
            <svg aria-hidden="true" viewBox="0 0 20 20">{icons[item]}</svg>
            {c.views[item]}
          </button>
        ))}
      </div>
      {view === "year"
        ? <YearRing holdings={holdings} locale={locale} months={months} owed={owed} />
        : <Runway cost={cost} holdings={holdings} locale={locale} />}
    </div>
  );
}

export function groupLabel(group: string, locale: Locale) {
  const c = financeCopy[locale];
  if (group === OTHERS) return c.others;
  return (billGroups as readonly string[]).includes(group) ? c.groups[group as (typeof billGroups)[number]] : expenseCategoryLabel(group, locale);
}

const point = (radius: number, angle: number) => `${(400 + Math.sin(angle) * radius).toFixed(1)} ${(400 - Math.cos(angle) * radius).toFixed(1)}`;
const wedge = (from: number, to: number, start: number, end: number) =>
  `M${point(from, start)}L${point(to, start)}A${to} ${to} 0 0 1 ${point(to, end)}L${point(from, end)}A${from} ${from} 0 0 0 ${point(from, start)}Z`;

function YearRing({ holdings, locale, months: year, owed }: { holdings: EnrichedHolding[]; locale: Locale; months: FinanceMonth[]; owed: number }) {
  const c = financeCopy[locale];
  const money = useMoney();
  const [selected, setSelected] = useState(year.length - 1);
  const { groups, months } = useMemo(() => mergeSmallGroups(year), [year]);
  if (!months.some((month) => month.recorded)) return <p className="finance-empty">{c.noRecords}</p>;

  const month = months[selected];
  const current = selected === months.length - 1;
  const whole = (value: number) => formatWholeUsd(money, value);
  const shortMonth = (key: string) => monthDate(key).toLocaleDateString(dateLocale(locale), { month: "short" });
  const longMonth = monthDate(month.key).toLocaleDateString(dateLocale(locale), { month: "long", year: "numeric" });
  const longest = Math.max(...months.filter((item) => item.recorded).map((item) => Math.max(item.income, item.out)), 1);
  const radius = (value: number) => 112 + (value / longest) * 246;
  const step = Math.PI / 6;
  const rows = groups.map((group, index) => ({
    color: groupInks[index],
    group,
    name: groupLabel(group, locale),
    spent: month.spent[group] ?? 0,
    // Bills are fixed or yearly, so "more than usual" says nothing about them.
    usual: group.startsWith("bill:") ? null : usualSpending(months, group, month.key),
  })).filter((row) => row.spent || row.usual);
  const notes = [c.legend, rows.some((row) => row.usual !== null) && c.legendUsual, current && c.billsCounted].filter(Boolean);
  const widest = Math.max(...rows.flatMap((row) => [row.spent, row.usual ?? 0]), 1);
  const invested = holdings.reduce((sum, holding) => sum + holding.valueUsd, 0);

  return (
    <div className="finance-year">
      <svg aria-label={c.ring} role="group" viewBox="0 0 800 800">
        {months.map((item, index) => {
          const active = index === selected;
          const start = index * step + 0.035;
          const end = (index + 1) * step - 0.035;
          const [x, y] = point(384, (index + 0.5) * step).split(" ").map(Number);
          let base = 0;
          return (
            <g
              aria-label={item.recorded ? `${shortMonth(item.key)}, ${item.saved < 0 ? c.overspent : c.saved} ${whole(Math.abs(item.saved))}` : c.noMonth(shortMonth(item.key))}
              aria-pressed={active}
              className="finance-month"
              key={item.key}
              onClick={() => setSelected(index)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                setSelected(index);
              }}
              role="button"
              tabIndex={0}
            >
              <path d={wedge(112, 372, start - 0.03, end + 0.03)} fill="transparent" />
              {item.recorded ? groups.map((group, rank) => {
                const spent = item.spent[group] ?? 0;
                if (!spent) return null;
                const from = radius(base);
                base += spent;
                return <path d={wedge(from, Math.max(from + 0.5, radius(base) - 1.5), start, end)} fill={active ? groupInks[rank] : "var(--accent)"} key={group} opacity={active ? 1 : 0.5 - rank * 0.055} />;
              }) : <path className="finance-blank" d={wedge(112, 122, start, end)} />}
              {item.recorded && item.saved > 0 && <path className="finance-saved" d={wedge(radius(item.out) + 2, Math.max(radius(item.out) + 4, radius(item.income)), start, end)} />}
              <text fontSize="25" fontWeight={active ? 700 : 400} textAnchor="middle" x={x} y={y + 8}>{shortMonth(item.key)}</text>
            </g>
          );
        })}
        {month.recorded && (
          <g textAnchor="middle">
            <text className="finance-soft" fontSize="23" x="400" y="362">{month.saved < 0 ? c.overspent : current ? c.savedSoFar : c.saved}</text>
            <text fontSize={Math.min(44, 330 / whole(Math.abs(month.saved)).length)} fontWeight="700" letterSpacing="-1.500" x="400" y="413">{whole(Math.abs(month.saved))}</text>
            {month.income > 0 && month.saved >= 0 && <text className="finance-soft" fontSize="23" x="400" y="449">{c.ofIncome(`${((month.saved / month.income) * 100).toFixed(0)}%`)}</text>}
          </g>
        )}
      </svg>

      <div aria-live="polite">
        <h3 className="finance-headline">{month.recorded ? c.headline(longMonth, whole(month.income), whole(month.out)) : c.noMonth(longMonth)}</h3>
        {month.recorded && (
          <>
            <p className="finance-note">{notes.join(sentenceGap(locale))}</p>
            <ul className="finance-rows">
              {rows.map((row) => {
                const gap = row.usual === null ? null : row.spent - row.usual;
                const close = gap !== null && Math.abs(gap) < Math.max((row.usual ?? 0) * 0.1, 1);
                return (
                  <li key={row.group}>
                    <span>{row.name}</span>
                    <span className="finance-bar">
                      <i style={{ background: row.color, width: `${(row.spent / widest) * 100}%` }} />
                      {row.usual !== null && <u style={{ left: `${(row.usual / widest) * 100}%` }} />}
                    </span>
                    <span>{whole(row.spent)}</span>
                    {/* A month that is still running cannot be called cheap yet. */}
                    <span className={gap === null || close || (current && gap < 0) ? "finance-note" : gap > 0 ? "finance-bad" : "finance-good"}>
                      {gap === null ? "" : close ? c.similar : current && gap < 0 ? c.within : gap > 0 ? c.more(whole(gap)) : c.less(whole(-gap))}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <dl className="finance-totals">
          <div><dt>{c.netWorth}</dt><dd>{whole(invested - owed)}</dd></div>
          {owed > 0 && <div><dt>{c.owed}</dt><dd>{whole(owed)}</dd></div>}
        </dl>
      </div>
    </div>
  );
}

const ADVISED_MONTHS = 6;
const MAX_MONTHS = 600;
const WIDTH = 1120;
const BASE = 360;
const TOP = 34;

function Runway({ cost, holdings, locale }: { cost: ReturnType<typeof monthlyNeed>; holdings: EnrichedHolding[]; locale: Locale }) {
  const c = financeCopy[locale];
  const money = useMoney();
  const [events, setEvents] = useState<ReadonlySet<RunwayEvent>>(new Set());
  const assets: RunwayAssets = { tw: 0, us: 0, crypto: 0 };
  for (const holding of holdings) {
    const type = resolveAssetType(holding);
    assets[type === "crypto" ? "crypto" : type === "tw_stock" ? "tw" : "us"] += holding.valueUsd;
  }
  const value = assets.tw + assets.us + assets.crypto;
  const emergency = roundEmergency(money.displayCurrency, money.fx);
  const now = runway(assets, cost, emergency, events);
  const calm = runway(assets, cost, emergency, new Set());
  if (value <= 0) return <p className="finance-empty">{c.noHoldings}</p>;
  if (now.months === null || calm.months === null) return <p className="finance-empty">{c.noCost}</p>;

  const lasts = Math.min(now.months, MAX_MONTHS);
  const calmLasts = Math.min(calm.months, MAX_MONTHS);
  const span = Math.max(ADVISED_MONTHS + 2, Math.ceil(Math.max(lasts, calmLasts) * 1.12) + 1);
  const tick = [1, 2, 3, 6, 12, 24, 60, 120].find((size) => span / size <= 14) ?? 120;
  const x = (month: number) => (month / span) * WIDTH;
  const y = (amount: number) => BASE - (amount / value) * (BASE - TOP);
  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const end = new Date(tomorrow.getTime() + lasts * 30.44 * 86400000);
  const duration = (months: number) => months >= 24 ? c.years((months / 12).toFixed(1)) : c.months(months.toFixed(1));
  const gap = lasts - ADVISED_MONTHS;
  const available = runwayEvents.filter((event) => (event !== "stocks" || assets.tw + assets.us > 0) && (event !== "crypto" || assets.crypto > 0) && (event !== "essentials" || cost.flexible > 0));
  const held = assetKeys.filter((key) => assets[key] > 0);
  const effect = (event: RunwayEvent) => {
    const without = new Set(events);
    without.delete(event);
    return (runway(assets, cost, emergency, new Set([...without, event])).months ?? 0) - (runway(assets, cost, emergency, without).months ?? 0);
  };
  let stacked = 0;

  return (
    <div className="finance-runway">
      <div aria-live="polite" className="finance-until">
        <div>
          <p className="finance-note">{c.until}</p>
          <p className="finance-date">{now.months > MAX_MONTHS ? c.farFuture : end.toLocaleDateString(dateLocale(locale), { month: "long", year: "numeric" })}</p>
        </div>
        <div>
          <p className="finance-duration">{duration(lasts)}</p>
          <p className={gap < 0 ? "finance-bad" : "finance-good"}>{gap < 0 ? c.belowAdvice(duration(-gap)) : c.aboveAdvice(duration(gap))}</p>
        </div>
      </div>

      <div className="finance-chart">
        <svg aria-hidden="true" preserveAspectRatio="none" viewBox={`0 0 ${WIDTH} ${BASE}`}>
          {held.map((key) => {
            const from = stacked;
            stacked += now.assets[key];
            return <path d={`M0 ${y(from)}L0 ${y(stacked)}L${x(lasts)} ${BASE}Z`} fill={assetColors[key]} key={key} opacity=".88" />;
          })}
          {Array.from({ length: Math.floor(span / tick) }, (_, index) => <path className="finance-gap" d={`M${x((index + 1) * tick)} 0V${BASE}`} key={index} />)}
          {Math.abs(lasts - calmLasts) > 0.05 && <path className="finance-calm" d={`M0 ${TOP}L${x(calmLasts)} ${BASE}`} />}
          <path className="finance-axis" d={`M0 ${BASE}H${WIDTH}`} />
        </svg>
        {/* Text stays outside the stretched drawing so it keeps its shape on a phone. */}
        <p className="finance-advice" style={{ left: `${(ADVISED_MONTHS / span) * 100}%` }}><span>{c.adviceLine}</span></p>
        <i className="finance-end" style={{ left: `${(lasts / span) * 100}%` }} />
        <div aria-hidden="true" className="finance-ticks">
          {Array.from({ length: Math.floor(span / tick) + 1 }, (_, index) => {
            const date = new Date(tomorrow.getFullYear(), tomorrow.getMonth() + index * tick, 1);
            const text = date.toLocaleDateString(dateLocale(locale), tick >= 12 ? { year: "numeric" } : span > 12 && (index === 0 || date.getMonth() < tick) ? { month: "short", year: "2-digit" } : { month: "short" });
            return index * tick < span - tick / 3 && <span key={index} style={{ left: `${((index * tick) / span) * 100}%` }}>{text}</span>;
          })}
        </div>
      </div>

      <div className="finance-below">
        <section>
          <h3>{c.ifHappens}</h3>
          <div className="finance-events">
            {available.map((event) => {
              const change = effect(event);
              return (
                <button aria-pressed={events.has(event)} className="focus-ring" key={event} onClick={() => setEvents((chosen) => {
                  const next = new Set(chosen);
                  if (!next.delete(event)) next.add(event);
                  return next;
                })} type="button">
                  <b>{c.events[event](money.fmtUsd(emergency))}</b>
                  <span className={change < 0 ? "finance-bad" : "finance-good"}>{change < 0 ? c.less(duration(-change)) : c.more(duration(change))}</span>
                </button>
              );
            })}
          </div>
        </section>
        <section>
          <h3>{c.livingOn}</h3>
          <dl className="finance-list">
            {held.map((key) => <div key={key}><dt><i style={{ background: assetColors[key] }} />{c.assets[key]}</dt><dd>{formatWholeUsd(money, now.assets[key])}</dd></div>)}
            <div><dt>{c.monthlyCost}</dt><dd>{formatWholeUsd(money, now.need)}</dd></div>
          </dl>
        </section>
      </div>
      <p className="finance-note">{[c.basis(cost.finishedMonths), c.dashed].join(sentenceGap(locale))}</p>
    </div>
  );
}

/** The six largest groups of the year keep their own colour; the rest become one. */
export function mergeSmallGroups(months: FinanceMonth[]) {
  const totals = new Map<string, number>();
  for (const month of months) {
    if (!month.recorded) continue;
    for (const [group, amount] of Object.entries(month.spent)) totals.set(group, (totals.get(group) ?? 0) + amount);
  }
  const ranked = [...totals].sort((a, b) => b[1] - a[1]).map(([group]) => group);
  if (ranked.length <= groupInks.length) return { groups: ranked, months };
  const kept = ranked.slice(0, groupInks.length - 1);
  return {
    groups: [...kept, OTHERS],
    months: months.map((month) => {
      const spent: Record<string, number> = {};
      for (const [group, amount] of Object.entries(month.spent)) {
        const key = kept.includes(group) ? group : OTHERS;
        spent[key] = (spent[key] ?? 0) + amount;
      }
      return { ...month, spent };
    }),
  };
}

/** About US$3,000, as a round number in the currency on screen: NT$100,000 rather than NT$96,600. */
function roundEmergency(currency: Currency, fx: ReturnType<typeof useMoney>["fx"]) {
  const amount = convertAmount(3000, "USD", currency, fx);
  const digit = 10 ** Math.floor(Math.log10(amount));
  return currencyAmountToUsd(Math.round(amount / digit) * digit, currency, fx);
}
