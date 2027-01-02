"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { categoryNames, streamStyles, useEasedValues, usePrefersReducedMotion } from "@/components/cashflow-flow";
import { useMoney } from "@/components/money-context";
import { currencyAmountToUsd } from "@/lib/calculations";
import { getCashRiver, lastMonths, type RiverGroup } from "@/lib/cash-river";
import { riverCopy } from "@/lib/cash-river-copy";
import { expenseCategoryLabel } from "@/lib/expense-categories";
import { takeFlowActivity } from "@/lib/flow-activity";
import { tx } from "@/lib/i18n";
import { ledgerCopy } from "@/lib/ledger-copy";
import { createWholeMoney } from "@/lib/money";
import { localDateKey } from "@/lib/payment-schedule";
import type { CashflowTransaction, Debt, Locale, RecurringExpense } from "@/lib/types";

const RIVER = 300;
const TOP = 72;
const GROUP_GAP = 46;
const ROW = 34;
const SOURCE = 10;
const inks: Record<RiverGroup | "left", string> = { recurring: "#a594e8", debts: "#c98a6b", spending: "#e0876e", left: "#4fbf8b" };

const ribbon = (x0: number, y0: number, x1: number, y1: number, height: number) => {
  const bend = (x0 + x1) / 2;
  return `M${x0},${y0}C${bend},${y0} ${bend},${y1} ${x1},${y1}v${height}C${bend},${y1 + height} ${bend},${y0 + height} ${x0},${y0 + height}Z`;
};

/** The whole month as one river: income, what it is promised to, where it ends, and what is left. */
export function CashRiver({ debts, locale, recurringExpenses, transactions, onEdit }: {
  debts: Debt[]; locale: Locale; recurringExpenses: RecurringExpense[]; transactions: CashflowTransaction[]; onEdit: (row: CashflowTransaction) => void;
}) {
  const ledgerMoney = useMoney();
  const money = useMemo(() => createWholeMoney(ledgerMoney), [ledgerMoney]);
  const c = riverCopy[locale];
  const labels = ledgerCopy[locale];
  const reduced = usePrefersReducedMotion();
  const gradientId = useId().replace(/:/g, "");
  const today = localDateKey(new Date()).slice(0, 7);
  const [month, setMonth] = useState(today);
  const [yearly, setYearly] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const months = useMemo(() => yearly ? lastMonths(today, 12) : [month], [month, today, yearly]);
  const river = useMemo(() => getCashRiver({ debts, months, recurringExpenses, toUsd: (amount, currency) => currencyAmountToUsd(amount, currency, money.fx), transactions }), [debts, money.fx, months, recurringExpenses, transactions]);
  const empty = !river.income && !river.leaves.length;
  const target = useMemo(() => ({ ...Object.fromEntries(river.leaves.map((leaf) => [leaf.key, leaf.value])), $income: river.income, $left: Math.max(0, river.left) }), [river]);
  const eased = useEasedValues(target, reduced, 0);

  useEffect(() => {
    if (!boxRef.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, [empty]);

  // Point out where a just-saved record went.
  useEffect(() => {
    const show = window.setTimeout(() => {
      const activity = yearly ? null : takeFlowActivity(transactions, month);
      if (activity) setFresh(activity.branch === "income" ? "$income" : activity.category);
    }, 700);
    return () => window.clearTimeout(show);
  }, [month, transactions, yearly]);

  function shiftMonth(offset: number) {
    const [year, index] = month.split("-").map(Number);
    setMonth(localDateKey(new Date(year, index - 1 + offset, 1)).slice(0, 7));
    setSelected(null);
  }

  const value = (key: string) => eased[key] ?? 0;
  const scale = RIVER / Math.max(1e-9, value("$income"), river.leaves.reduce((sum, leaf) => sum + value(leaf.key), 0));
  const middle = width * 0.37;
  const labelWidth = Math.min(270, width * 0.27);
  const end = width - labelWidth;
  const leafName = (leaf: (typeof river.leaves)[number]) => leaf.name === null ? c.rest : leaf.group === "spending" ? expenseCategoryLabel(leaf.name, locale) : leaf.name;

  let source = TOP;
  let groupTop = TOP - 22;
  let row = TOP - 52;
  const groups = (["recurring", "debts", "spending"] as const).filter((group) => river.leaves.some((leaf) => leaf.group === group)).map((group) => {
    const leaves = river.leaves.filter((leaf) => leaf.group === group);
    const height = leaves.reduce((sum, leaf) => sum + value(leaf.key) * scale, 0);
    const result = { group, height, source, top: groupTop, leaves: [] as Array<(typeof leaves)[number] & { from: number; to: number; height: number; color: string }> };
    let from = groupTop;
    for (const leaf of leaves) {
      const thick = Math.max(1.5, value(leaf.key) * scale);
      const color = group === "spending" ? (streamStyles[leaf.name ?? "rest"] ?? streamStyles.other_expense).color : inks[group];
      result.leaves.push({ ...leaf, from, to: row + Math.max(0, ROW - thick) / 2, height: thick, color });
      from += value(leaf.key) * scale;
      row += Math.max(ROW, thick + 10);
    }
    row += 8;
    source += height;
    groupTop += height + GROUP_GAP;
    return result;
  });
  const leftHeight = value("$left") * scale;
  const leftTop = Math.max(groupTop - 16, row - 40);
  const leftEnd = Math.max(leftTop, row + 8);
  const height = Math.max(TOP + RIVER, groupTop - GROUP_GAP, leftEnd + Math.max(leftHeight, 64)) + 8;
  const sums = { recurring: river.recurring, debts: river.debts, spending: river.spending };
  const names = { recurring: labels.recurring, debts: labels.debts, spending: c.spending };

  const picked = river.leaves.find((leaf) => leaf.key === selected);
  const pickedRows = transactions.filter((item) => months.includes(item.transaction_date.slice(0, 7)) && (selected === "$income"
    ? item.transaction_type === "income"
    : picked?.group === "spending" && item.transaction_type === "expense" && picked.ids.includes(item.category))).sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
  const pickedBills = picked?.group === "recurring" ? recurringExpenses.filter((item) => picked.ids.includes(item.id)).map((item) => ({ id: item.id, name: item.name, amount: item.amount / (item.frequency === "yearly" ? 12 : 1), currency: item.currency }))
    : picked?.group === "debts" ? debts.filter((item) => picked.ids.includes(item.id)).map((item) => ({ id: item.id, name: item.name, amount: item.minimum_payment, currency: item.currency })) : [];
  const toggle = (key: string) => setSelected(selected === key ? null : key);
  const coins = (path: string, count: number, offset: number) => !reduced && Array.from({ length: count }, (_, index) => {
    const seconds = 5 + (index * 0.618 % 1) * 3;
    return <circle className="money-river__coin" key={index} r="3.5"><animateMotion begin={`${-(index / count + offset) * seconds}s`} dur={`${seconds}s`} path={path} repeatCount="indefinite" /></circle>;
  });
  const coinCount = (amount: number) => Math.max(1, Math.round(amount * scale / 45));

  return (
    <section className="cash-river">
      <header>
        <h2>{river.pressure === null ? c.noIncome : <>{c.pressure[0]}<b>{river.pressure.toFixed(1)}%</b>{c.pressure[1]}</>}</h2>
        <div className="cash-river__when">
          <div className="desk-tabs" role="group">
            {[false, true].map((item) => <button aria-pressed={yearly === item} className="focus-ring" key={String(item)} onClick={() => { setYearly(item); setSelected(null); }} type="button">{item ? c.year : c.month}</button>)}
          </div>
          {yearly ? <span>{c.lastYear}</span> : (
            <div className="flex items-center">
              <button aria-label={tx(locale, "Previous month")} className="focus-ring" onClick={() => shiftMonth(-1)} type="button"><ChevronLeft size={18} /></button>
              <span aria-live="polite">{new Intl.DateTimeFormat(locale === "zh" ? "zh-TW" : locale, { year: "numeric", month: "short" }).format(new Date(`${month}-01T00:00:00`))}</span>
              <button aria-label={tx(locale, "Next month")} className="focus-ring" disabled={month >= today} onClick={() => shiftMonth(1)} type="button"><ChevronRight size={18} /></button>
            </div>
          )}
        </div>
      </header>

      {empty ? <p className="cash-river__empty">{c.empty}</p> : (
        <div className={clsx("cash-river__map", picked && "has-pick")} ref={boxRef} style={{ height }}>
          {width > 0 && (
            <>
              <svg aria-hidden="true" height={height} width={width}>
                <defs>
                  {[...groups.map((item) => [item.group, "var(--accent)", inks[item.group]]), ["left", "var(--accent)", inks.left], ...groups.flatMap((item) => item.leaves.map((leaf, index) => [`${item.group}${index}`, inks[item.group], leaf.color]))].map(([id, from, to]) => (
                    <linearGradient id={`${gradientId}-${id}`} key={id}><stop offset="0" stopColor={from} stopOpacity=".42" /><stop offset="1" stopColor={to} stopOpacity=".76" /></linearGradient>
                  ))}
                </defs>
                <rect fill="var(--accent)" height={value("$income") * scale} rx="3" width={SOURCE - 2} y={TOP} />
                {river.left < 0 && <rect fill="rgb(var(--rose))" height={Math.max(0, RIVER - value("$income") * scale)} rx="3" width={SOURCE - 2} y={TOP + value("$income") * scale} />}
                {groups.map((item, index) => (
                  <g key={item.group}>
                    <path d={ribbon(SOURCE, item.source, middle, item.top, item.height)} fill={`url(#${gradientId}-${item.group})`} />
                    {coins(`M${SOURCE},${item.source + item.height / 2}C${middle / 2},${item.source + item.height / 2} ${middle / 2},${item.top + item.height / 2} ${middle},${item.top + item.height / 2}`, coinCount(sums[item.group]), index * 0.3)}
                    {item.leaves.map((leaf, leafIndex) => (
                      <path className={clsx("cash-river__leaf", selected === leaf.key && "is-picked")} d={ribbon(middle, leaf.from, end, leaf.to, leaf.height)} fill={`url(#${gradientId}-${item.group}${leafIndex})`} key={leaf.key} onClick={() => toggle(leaf.key)} />
                    ))}
                  </g>
                ))}
                {river.left > 0 && (
                  <g className="cash-river__leaf">
                    <path d={ribbon(SOURCE, source, middle, leftTop, leftHeight)} fill={`url(#${gradientId}-left)`} />
                    <path d={ribbon(middle, leftTop, end, leftEnd, leftHeight)} fill={inks.left} opacity=".76" />
                    {coins(`M${SOURCE},${source + leftHeight / 2}C${middle / 2},${source + leftHeight / 2} ${middle / 2},${leftTop + leftHeight / 2} ${middle},${leftTop + leftHeight / 2}S${(middle + end) / 2},${leftEnd + leftHeight / 2} ${end},${leftEnd + leftHeight / 2}`, coinCount(river.left) + 2, 0.15)}
                  </g>
                )}
              </svg>
              <button aria-expanded={selected === "$income"} className={clsx("focus-ring cash-river__income", fresh === "$income" && "is-new")} disabled={!river.income} onClick={() => toggle("$income")} type="button">
                <span>{c.income}</span><b>{money.fmtUsd(value("$income"))}</b>
              </button>
              {groups.map((item) => (
                <p className="cash-river__group" key={item.group} style={{ left: middle, top: item.top - 27, maxWidth: end - middle }}><b>{names[item.group]}</b> {money.fmtUsd(sums[item.group])}</p>
              ))}
              {groups.flatMap((item) => item.leaves.map((leaf) => (
                <button aria-expanded={selected === leaf.key} className={clsx("focus-ring cash-river__name", fresh === leaf.key && "is-new", selected === leaf.key && "is-picked")} key={leaf.key} onClick={() => toggle(leaf.key)} style={{ left: end + 8, top: leaf.to + leaf.height / 2 - 16, width: labelWidth - 8 }} type="button">
                  <span>{leafName(leaf)}</span>{item.leaves.length > 1 && <b>{money.fmtUsd(value(leaf.key))}</b>}
                </button>
              )))}
              <p className={clsx("cash-river__left", river.left < 0 && "text-rose")} style={{ left: end + 16, top: leftEnd + Math.max(0, leftHeight - 60) / 2 }}>
                <span>{river.left < 0 ? c.short : c.left}</span><b>{money.fmtUsd(river.left < 0 ? -river.left : value("$left"))}</b>
              </p>
            </>
          )}
        </div>
      )}

      {!empty && (
        <footer>
          {selected ? (
            <>
              <h3>{selected === "$income" ? c.income : picked && leafName(picked)}</h3>
              <ul>
                {pickedRows.map((item) => (
                  <li key={item.id}><button aria-label={c.edit(item.description)} className="focus-ring" onClick={() => onEdit(item)} type="button"><small>{Number(item.transaction_date.slice(5, 7))}/{Number(item.transaction_date.slice(8))}</small><span>{item.description || (item.transaction_type === "income" ? tx(locale, categoryNames[item.category] ?? item.category) : expenseCategoryLabel(item.category, locale))}</span><b>{money.fmtAmountFull(item.amount, item.currency)}</b></button></li>
                ))}
                {pickedBills.map((item) => <li className="is-bill" key={item.id}><span>{item.name}</span><b>{c.perMonth(money.fmtAmountFull(item.amount, item.currency))}</b></li>)}
              </ul>
            </>
          ) : <p>{c.hint}{(yearly || month !== today) && river.recurring + river.debts > 0 && ` ${c.estimate}`}</p>}
        </footer>
      )}
    </section>
  );
}
