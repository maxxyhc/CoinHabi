"use client";

import { useMemo, useState } from "react";
import { streamStyles, useEasedValues, usePrefersReducedMotion } from "@/components/cashflow-flow";
import { groupLabel, mergeSmallGroups } from "@/components/finance-view";
import { useMoney } from "@/components/money-context";
import { currencyAmountToUsd } from "@/lib/calculations";
import { chartCopy } from "@/lib/chart-copy";
import { netWorthHistory, yearlySubscriptions } from "@/lib/chart-view";
import { financeCopy } from "@/lib/finance-copy";
import { buildFinanceYear } from "@/lib/finance-view";
import { formatWholeUsd } from "@/lib/money";
import type { CashflowTransaction, Currency, Debt, Locale, RecurringExpense } from "@/lib/types";

const groupColors: Record<string, string> = { "bill:debt": "#b98b66", "bill:subscription": "#a594e8", "bill:fixed": "#d9b04f", others: "#9aa3af" };
const ownColors = ["#86b06a", "#7ba9bd", "#d2909f"];
const coinColors = ["#e0666b", "#e58a5b", "#5aae7c", "#5fa8d3", "#c77bb5", "#d9b04f", "#9aa3af"];
const plate = { x: 330, y: 190, radius: 250, tilt: 0.56, height: 38, lift: 26 };

const edge = (angle: number, y: number, radius = plate.radius) => `${(plate.x + radius * Math.cos(angle)).toFixed(1)},${(y + radius * plate.tilt * Math.sin(angle)).toFixed(1)}`;
const slicePath = (start: number, end: number, y: number) =>
  `M${plate.x},${y.toFixed(1)}L${edge(start, y)}A${plate.radius},${plate.radius * plate.tilt} 0 ${end - start > Math.PI ? 1 : 0} 1 ${edge(end, y)}Z`;

const wallPath = (angle: number, bottom: number, top: number) => `M${plate.x},${bottom}L${edge(angle, bottom)}L${edge(angle, top)}L${plate.x},${top}Z`;

/** One month at a glance: the plate is income, the pie is what was spent, and the bare plate is what stayed. */
export function ChartsView({ debts, invested, locale, recurringExpenses, transactions }: {
  debts: Debt[]; invested: number; locale: Locale; recurringExpenses: RecurringExpense[]; transactions: CashflowTransaction[];
}) {
  const money = useMoney();
  const c = financeCopy[locale];
  const copy = chartCopy[locale];
  const [monthKey, setMonthKey] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const whole = (value: number) => formatWholeUsd(money, value);
  const { groups, history, months, subscriptions } = useMemo(() => {
    const toUsd = (amount: number, currency: Currency) => currencyAmountToUsd(amount, currency, money.fx);
    const year = buildFinanceYear({ debts, recurring: recurringExpenses, today: new Date(), toUsd, transactions });
    const owed = debts.filter((debt) => debt.is_active).reduce((sum, debt) => sum + toUsd(debt.remaining_principal, debt.currency), 0);
    return { ...mergeSmallGroups(year), history: netWorthHistory(year, invested - owed), subscriptions: yearlySubscriptions(recurringExpenses, toUsd) };
  }, [debts, invested, money.fx, recurringExpenses, transactions]);

  const month = months.find((item) => item.key === monthKey) ?? months[months.length - 1];
  const current = month === months[months.length - 1];
  const nameOf = (key: string, style: "short" | "long") => new Date(`${key}-01T00:00:00`).toLocaleDateString(locale === "zh" ? "zh-TW" : locale, { month: style });
  const own = groups.filter((group) => !streamStyles[group] && !groupColors[group]);
  const slices = groups.map((group) => ({
    group, name: groupLabel(group, locale), value: month.recorded ? month.spent[group] ?? 0 : 0,
    color: streamStyles[group]?.color ?? groupColors[group] ?? ownColors[own.indexOf(group) % ownColors.length],
  }));
  const over = month.saved < 0;

  return (
    <div className="charts">
      <h2 aria-live="polite">
        {month.recorded ? <>
          {c.headline(nameOf(month.key, "long"), whole(month.income), whole(month.out))}{locale === "zh" ? "，" : locale === "ja" ? "、" : ", "}
          {over ? c.overspent : current ? c.savedSoFar : c.saved} <b className={over ? "text-rose" : undefined}>{whole(Math.abs(month.saved))}</b>
        </> : history.length ? c.noMonth(nameOf(month.key, "long")) : c.noRecords}
      </h2>
      <div className="charts__top">
        <section aria-label={copy.plate}>
          <Plate income={month.recorded ? month.income : 0} keptLabel={current ? c.savedSoFar : c.saved} picked={picked} saved={month.recorded && !over ? whole(month.saved) : null} slices={slices} onPick={(group) => setPicked(group === picked ? null : group)} />
          <div className="charts__legend">
            {slices.filter((slice) => slice.value > 0).sort((a, b) => b.value - a.value).map((slice) => (
              <button aria-pressed={picked === slice.group} className="focus-ring" data-dim={picked !== null && picked !== slice.group} key={slice.group} onClick={() => setPicked(slice.group === picked ? null : slice.group)} type="button">
                <i style={{ background: slice.color }} />
                <span><b>{slice.name} {slice.value / month.out < 0.005 ? "<1" : (slice.value / month.out * 100).toFixed(0)}%</b><small>{whole(slice.value)}</small></span>
              </button>
            ))}
          </div>
          {current && month.recorded && <p className="charts__note">{c.billsCounted}</p>}
        </section>
        <Coins locale={locale} rows={subscriptions} whole={whole} />
      </div>
      {history.length > 0 && <NetWorth history={history} label={copy.netWorth} nameOf={(key) => nameOf(key, "short")} note={copy.estimated} selected={month.key} whole={whole} onSelect={(key) => { setMonthKey(key); setPicked(null); }} />}
    </div>
  );
}

function Plate({ income, keptLabel, picked, saved, slices, onPick }: {
  income: number; keptLabel: string; picked: string | null; saved: string | null; slices: Array<{ group: string; value: number; color: string }>; onPick: (group: string) => void;
}) {
  const reduced = usePrefersReducedMotion();
  const target = { ...Object.fromEntries(slices.map((slice) => [slice.group, slice.value])), $income: income };
  const values = useEasedValues(target, reduced, 0);
  const lifts = useEasedValues(Object.fromEntries(slices.map((slice) => [slice.group, slice.group === picked ? plate.lift : 0])), reduced, 0);
  const spent = slices.reduce((sum, slice) => sum + (values[slice.group] ?? 0), 0);
  const full = Math.max(values.$income ?? 0, spent);
  let angle = -Math.PI / 2;
  const cut = full > 0 ? slices.map((slice) => {
    const start = angle;
    // An arc that ends where it starts draws nothing, so a single slice stops just short of a full turn.
    angle += (values[slice.group] ?? 0) / full * Math.PI * 1.9999;
    return { ...slice, start, end: angle, lift: lifts[slice.group] ?? 0 };
  }).filter((slice) => slice.end - slice.start > 0.0005) : [];
  // Far slices first, so near ones hide them. Stacked layers make the round rim; the two walls keep thin slices solid.
  const ordered = [...cut].sort((a, b) => Math.sin((a.start + a.end) / 2) - Math.sin((b.start + b.end) / 2));
  const middle = (angle + Math.PI * 1.5) / 2;
  const base = plate.y + plate.height;
  const room = Math.PI * 1.5 - angle > 0.75;
  return (
    <svg aria-hidden="true" className="charts__plate" viewBox="36 22 588 390">
      <ellipse cx={plate.x} cy={base + 18} fill="var(--plate-side)" rx={plate.radius + 34} ry={(plate.radius + 34) * plate.tilt} />
      <ellipse cx={plate.x} cy={base + 5} fill="var(--plate)" rx={plate.radius + 34} ry={(plate.radius + 34) * plate.tilt} />
      <ellipse cx={plate.x} cy={base + 2} fill="none" rx={plate.radius + 5} ry={(plate.radius + 5) * plate.tilt} stroke="var(--plate-side)" strokeWidth="2" />
      {saved && room && (
        <g textAnchor="middle" transform={`translate(${plate.x + plate.radius * (cut.length ? 0.56 : 0) * Math.cos(middle)} ${base + plate.radius * plate.tilt * (cut.length ? 0.56 : 0) * Math.sin(middle)})`}>
          <text className="charts__kept" y="-10">{keptLabel}</text><text className="charts__kept-amount" y="17">{saved}</text>
        </g>
      )}
      {ordered.map((slice) => {
        const bottom = base - slice.lift;
        const rim = Array.from({ length: plate.height / 2 }, (_, index) => slicePath(slice.start, slice.end, bottom - index * 2)).join("");
        return (
          <g key={slice.group} onClick={() => onPick(slice.group)}>
            <g fill={`color-mix(in srgb, ${slice.color} 60%, #000)`}>
              <path d={rim} />
              <path d={wallPath(slice.start, bottom, bottom - plate.height)} />
              <path d={wallPath(slice.end, bottom, bottom - plate.height)} />
            </g>
            <path d={slicePath(slice.start, slice.end, bottom - plate.height)} fill={slice.color} stroke="rgb(255 255 255 / .35)" />
          </g>
        );
      })}
    </svg>
  );
}

function Coins({ locale, rows, whole }: { locale: Locale; rows: ReturnType<typeof yearlySubscriptions>; whole: (value: number) => string }) {
  const copy = chartCopy[locale];
  const [stopped, setStopped] = useState<string[]>([]);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const saved = rows.filter((row) => stopped.includes(row.id)).reduce((sum, row) => sum + row.value, 0);
  return (
    <section className="charts__subscriptions">
      <h3>{rows.length ? copy.subscriptions(whole(total - saved)) : groupLabel("bill:subscription", locale)}</h3>
      {rows.length ? <>
        <div className="charts__coins">
          {rows.map((row, index) => {
            // Area, not width, follows the price.
            const size = Math.max(46, Math.sqrt(row.value / rows.reduce((most, item) => Math.max(most, item.value), 0)) * 132);
            const words = <><span>{row.name ?? copy.rest(row.count)}</span><b>{whole(row.value)}</b></>;
            return (
              <button aria-pressed={stopped.includes(row.id)} className="focus-ring" key={row.id} onClick={() => setStopped((list) => list.includes(row.id) ? list.filter((id) => id !== row.id) : [...list, row.id])} type="button">
                <i style={{ "--coin": coinColors[index], height: size, width: size } as React.CSSProperties}>{size >= 100 && words}</i>
                {size < 100 && words}
              </button>
            );
          })}
        </div>
        <p aria-live="polite" className={saved ? "charts__saving" : "charts__note"}>{saved ? copy.stopped(whole(saved)) : copy.tryStop}</p>
      </> : <p className="charts__note">{copy.noSubscriptions}</p>}
    </section>
  );
}

function NetWorth({ history, label, nameOf, note, selected, whole, onSelect }: {
  history: Array<{ key: string; value: number }>; label: string; nameOf: (key: string) => string; note: string; selected: string; whole: (value: number) => string; onSelect: (key: string) => void;
}) {
  const values = history.map((item) => item.value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  // Fitted to the data, so the line runs through the middle of its space rather than along the top.
  const points = history.map((item, index) => [(index + 0.5) / history.length * 100, high > low ? 74 - (item.value - low) / (high - low) * 40 : 54] as const);
  const line = points.reduce((path, [x, y], index) => {
    if (!index) return `M${x},${y}`;
    const [px, py] = points[index - 1];
    const half = (x - px) / 2;
    return `${path}C${px + half},${py} ${x - half},${y} ${x},${y}`;
  }, "");
  return (
    <section className="charts__worth">
      <h3>{label} <small>{note}</small></h3>
      <div>
        <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 100"><path d={line} fill="none" stroke="var(--accent)" strokeWidth="3.500" vectorEffect="non-scaling-stroke" /></svg>
        {history.map((item, index) => (
          <button aria-label={`${nameOf(item.key)}, ${label} ${item.value < 0 ? "−" : ""}${whole(Math.abs(item.value))}`} aria-pressed={item.key === selected} key={item.key} onClick={() => onSelect(item.key)} style={{ "--y": `${points[index][1]}%` } as React.CSSProperties} type="button">
            <i />{item.key === selected && <b>{item.value < 0 ? "−" : ""}{whole(Math.abs(item.value))}</b>}<span>{nameOf(item.key)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
