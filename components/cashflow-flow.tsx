"use client";

import clsx from "clsx";
import {
  BriefcaseBusiness, Car, ChevronLeft, ChevronRight, CircleAlert, Ellipsis, Gamepad2, GraduationCap, HeartPulse,
  House, PiggyBank, RotateCcw, ShoppingBag, TrendingUp, Utensils, type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { currencyAmountToUsd } from "@/lib/calculations";
import { getMonthlyFlow } from "@/lib/financial-summary";
import { takeFlowActivity } from "@/lib/flow-activity";
import { tx } from "@/lib/i18n";
import type { CashflowTransaction, Debt, Locale } from "@/lib/types";
import { financialCopy } from "./financial-summary-copy";
import { useMoney } from "./money-context";

const categoryNames: Record<string, string> = { salary: "Salary", bonus: "Bonus", side_income: "Side income", investment_income: "Investment income", other_income: "Other income", food: "Food", transport: "Transport", housing: "Housing", shopping: "Shopping", entertainment: "Entertainment", health: "Health", education: "Education", investment: "Investment", other_expense: "Other expense" };

const streamStyles: Record<string, { color: string; icon: LucideIcon }> = {
  food: { color: "#e58a5b", icon: Utensils },
  transport: { color: "#5fa8d3", icon: Car },
  housing: { color: "#c98bd0", icon: House },
  shopping: { color: "#e87983", icon: ShoppingBag },
  entertainment: { color: "#d97fb0", icon: Gamepad2 },
  health: { color: "#64b6ac", icon: HeartPulse },
  education: { color: "#7f9be8", icon: GraduationCap },
  other_expense: { color: "#9aa3af", icon: Ellipsis },
  rest: { color: "#9aa3af", icon: Ellipsis },
  investment: { color: "#8b8ce8", icon: TrendingUp },
  left: { color: "#4fbf8b", icon: PiggyBank },
};

const copy = {
  en: { left: "Left over", rest: "Everything else", replay: "Replay", empty: "Log income or an expense and it will start flowing here.", hint: "Tap a stream to see its entries" },
  es: { left: "Sobrante", rest: "Todo lo demás", replay: "Repetir", empty: "Registra un ingreso o gasto y empezará a fluir aquí.", hint: "Toca un flujo para ver sus registros" },
  ja: { left: "残り", rest: "その他まとめ", replay: "もう一度再生", empty: "収入や支出を記録すると、ここにお金が流れ始めます。", hint: "流れをタップすると明細が見られます" },
  ko: { left: "남은 돈", rest: "나머지 전체", replay: "다시 재생", empty: "수입이나 지출을 기록하면 여기에서 흐르기 시작해요.", hint: "흐름을 누르면 내역을 볼 수 있어요" },
  zh: { left: "留下來的", rest: "其他支出合計", replay: "重播", empty: "記下第一筆收入或支出，錢就會開始在這裡流動。", hint: "點一條水流，看看裡面有哪些帳" },
} satisfies Record<Locale, Record<string, string>>;

const MAX_CATEGORIES = 5;
const RIVER_HEIGHT = 220;
const ROW_MIN = 54;
const ROW_GAP = 8;
const SOURCE_WIDTH = 12;

type Stream = { key: string; label: string; value: number; color: string; icon: LucideIcon; categories: string[] };

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Eases every stream from its last drawn width to its new one, so changing month reshapes the river instead of redrawing it. */
function useEasedValues(target: Record<string, number>, reduced: boolean, replay: number) {
  const [values, setValues] = useState(target);
  const drawn = useRef(target);
  const lastReplay = useRef(replay);
  const signature = JSON.stringify(target);
  useEffect(() => {
    const goal: Record<string, number> = JSON.parse(signature);
    const from = lastReplay.current === replay ? drawn.current : {};
    lastReplay.current = replay;
    const apply = (next: Record<string, number>) => {
      drawn.current = next;
      setValues(next);
    };
    // Background tabs do not run animation frames, so draw the final state directly.
    if (reduced || document.visibilityState === "hidden") {
      apply(goal);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / 900));
      const eased = 1 - Math.pow(1 - progress, 4);
      apply(Object.fromEntries(Object.entries(goal).map(([key, value]) => [key, (from[key] ?? 0) + (value - (from[key] ?? 0)) * eased])));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [signature, reduced, replay]);
  return values;
}

/** Pass assetValue (and debts) to show the balances card under the river. */
export function CashflowFlow({ transactions, debts = [], assetValue, locale }: { transactions: CashflowTransaction[]; debts?: Debt[]; assetValue?: number; locale: Locale }) {
  const money = useMoney();
  const c = financialCopy(locale);
  const text = copy[locale];
  const gradientId = useId().replace(/:/g, "");
  const reduced = usePrefersReducedMotion();
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [selected, setSelected] = useState<string | null>(null);
  const [replay, setReplay] = useState(0);
  const [activity, setActivity] = useState<{ id: string; branch: string; category: string } | null>(null);
  const riverRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);

  function changeMonth(next: string) {
    setMonth(next);
    setSelected(null);
    setActivity(null);
  }
  function shiftMonth(offset: number) {
    const [year, current] = month.split("-").map(Number);
    changeMonth(monthKey(new Date(year, current - 1 + offset, 1)));
  }

  const flow = useMemo(() => getMonthlyFlow(transactions, month, money.fx), [transactions, month, money.fx]);
  const monthRows = transactions.filter((row) => row.transaction_date.slice(0, 7) === month);

  const streams = useMemo<Stream[]>(() => {
    const ranked = Object.entries(flow.expenses).filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
    // Folding a single leftover category would only hide its name.
    const cut = ranked.length > MAX_CATEGORIES ? MAX_CATEGORIES - 1 : ranked.length;
    const list: Stream[] = ranked.slice(0, cut).map(([key, value]) => ({
      key, value, label: tx(locale, categoryNames[key] ?? key), categories: [key], ...(streamStyles[key] ?? streamStyles.other_expense),
    }));
    const rest = ranked.slice(cut);
    if (rest.length) list.push({ key: "rest", label: text.rest, value: rest.reduce((sum, [, value]) => sum + value, 0), categories: rest.map(([key]) => key), ...streamStyles.rest });
    if (flow.investment > 0) list.push({ key: "investment", label: c.investment, value: flow.investment, categories: ["investment"], ...streamStyles.investment });
    if (flow.surplus > 0) list.push({ key: "left", label: text.left, value: flow.surplus, categories: [], ...streamStyles.left });
    return list;
  }, [flow, locale, text, c]);

  const hasFlow = streams.length > 0;
  const target = useMemo(() => ({
    ...Object.fromEntries(streams.map((stream) => [stream.key, stream.value])),
    $income: flow.income,
  }), [streams, flow.income]);
  const values = useEasedValues(target, reduced, replay);

  useEffect(() => {
    const river = riverRef.current;
    if (!river) return;
    const resize = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    resize.observe(river);
    const intersection = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
    intersection.observe(river);
    return () => {
      resize.disconnect();
      intersection.disconnect();
    };
  }, [hasFlow]);

  // Coins loop forever, so stop them whenever nobody can see them.
  useEffect(() => {
    if (visible) svgRef.current?.unpauseAnimations();
    else svgRef.current?.pauseAnimations();
  }, [visible, width]);

  // Highlight the stream a just-saved entry went into.
  useEffect(() => {
    if (!visible || activity) return;
    const timer = window.setTimeout(() => setActivity(takeFlowActivity(transactions, month)), 700);
    return () => window.clearTimeout(timer);
  }, [transactions, month, visible, activity]);
  useEffect(() => {
    if (!activity) return;
    const timer = window.setTimeout(() => setActivity(null), 4300);
    return () => window.clearTimeout(timer);
  }, [activity]);

  // Final widths fix the row positions; eased values only change how full each stream is.
  const total = Math.max(flow.income, flow.expense + flow.investment);
  const thickness = (value: number) => (total > 0 ? Math.max(2.5, (value / total) * RIVER_HEIGHT) : 0);
  const labelWidth = Math.min(300, Math.max(168, width * 0.42));
  const endX = width - labelWidth;
  let rowTop = 0;
  const rows = streams.map((stream) => {
    const height = Math.max(ROW_MIN, thickness(stream.value));
    const row = { ...stream, top: rowTop, height };
    rowTop += height + ROW_GAP;
    return row;
  });
  const riverHeight = Math.max(0, rowTop - ROW_GAP);
  const sourceHeight = rows.reduce((sum, row) => sum + thickness(row.value), 0);
  const sourceTop = (riverHeight - sourceHeight) / 2;
  let sourceOffset = sourceTop;
  const drawn = rows.map((row) => {
    const full = thickness(row.value);
    const share = row.value > 0 ? Math.min(1, (values[row.key] ?? 0) / row.value) : 0;
    const half = (full * share) / 2;
    const y0 = sourceOffset + full / 2;
    const y1 = row.top + row.height / 2;
    sourceOffset += full;
    const x0 = SOURCE_WIDTH;
    const bend = (x0 + endX) / 2;
    return {
      ...row,
      share,
      center: `M${x0},${y0} C${bend},${y0} ${bend},${y1} ${endX},${y1}`,
      ribbon: `M${x0},${y0 - half} C${bend},${y0 - half} ${bend},${y1 - half} ${endX},${y1 - half} L${endX},${y1 + half} C${bend},${y1 + half} ${bend},${y0 + half} ${x0},${y0 + half} Z`,
      coins: Math.max(1, Math.min(6, Math.round((row.value / total) * 8))),
      spread: Math.max(0, full / 2 - 5),
    };
  });
  const incomeShare = total > 0 ? flow.income / total : 0;

  const activeKey = !activity ? null
    : activity.branch === "income" ? "income"
      : streams.find((stream) => stream.categories.includes(activity.category))?.key ?? null;
  const selectedStream = streams.find((stream) => stream.key === selected);
  const selectedRows = monthRows
    .filter((row) => selected === "income" ? row.transaction_type === "income" : row.transaction_type === "expense" && selectedStream?.categories.includes(row.category))
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-5">
      <section className="glass-panel apple-card min-w-0 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h3 className="text-xl font-semibold text-ink">{c.tab}</h3>
          <div className="-mr-2 flex items-center">
            <button aria-label={tx(locale, "Previous month")} className="focus-ring grid h-11 w-10 place-items-center rounded-xl text-titanium hover:text-ink" onClick={() => shiftMonth(-1)} type="button"><ChevronLeft size={18} /></button>
            <span aria-live="polite" className="min-w-20 text-center text-sm font-medium text-ink">
              {new Intl.DateTimeFormat(locale === "zh" ? "zh-TW" : locale, { year: "numeric", month: "short" }).format(new Date(`${month}-01T00:00:00`))}
            </span>
            <button aria-label={tx(locale, "Next month")} className="focus-ring grid h-11 w-10 place-items-center rounded-xl text-titanium hover:text-ink" onClick={() => shiftMonth(1)} type="button"><ChevronRight size={18} /></button>
          </div>
        </div>

        {!hasFlow ? (
          <div className="flex flex-col items-center px-4 py-12 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"><PiggyBank size={26} /></span>
            <p className="mt-4 max-w-xs text-sm leading-6 text-titanium">{text.empty}</p>
          </div>
        ) : (
          <>
            <div className="mt-4 flex items-end justify-between gap-3">
              <button
                aria-expanded={selected === "income"}
                className={clsx("money-river__row !static min-h-14 !px-2 -ml-2", activeKey === "income" && "is-new")}
                disabled={!flow.income}
                onClick={() => setSelected(selected === "income" ? null : "income")}
                style={{ "--stream": "var(--accent)" } as React.CSSProperties}
                type="button"
              >
                <BriefcaseBusiness aria-hidden="true" className="shrink-0 text-[var(--accent)]" size={20} />
                <span>
                  <span className="block text-sm text-titanium">{c.income}</span>
                  <span className="block text-2xl font-semibold leading-8 tracking-tight text-ink">{money.fmtUsd(values.$income ?? 0)}</span>
                </span>
              </button>
              {!reduced && (
                <button className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-titanium hover:text-ink" onClick={() => setReplay((count) => count + 1)} type="button">
                  <RotateCcw aria-hidden="true" size={15} />{text.replay}
                </button>
              )}
            </div>

            <div className="money-river mt-4" ref={riverRef} style={{ height: riverHeight }}>
              {width > 0 && (
                <svg aria-hidden="true" height={riverHeight} ref={svgRef} width={width}>
                  <defs>
                    {drawn.map((row) => (
                      <linearGradient gradientUnits="userSpaceOnUse" id={`${gradientId}-${row.key}`} key={row.key} x1={SOURCE_WIDTH} x2={endX} y1="0" y2="0">
                        <stop offset="0" stopColor="var(--accent)" stopOpacity=".5" />
                        <stop offset=".55" stopColor={row.color} stopOpacity=".42" />
                        <stop offset="1" stopColor={row.color} stopOpacity=".72" />
                      </linearGradient>
                    ))}
                  </defs>
                  <rect fill="var(--accent)" height={sourceHeight * incomeShare} rx="4" width={SOURCE_WIDTH - 3} y={sourceTop} />
                  {incomeShare < 1 && <rect fill="rgb(var(--rose))" height={sourceHeight * (1 - incomeShare)} rx="4" width={SOURCE_WIDTH - 3} y={sourceTop + sourceHeight * incomeShare} />}
                  {drawn.map((row, rowIndex) => (
                    <g className="money-river__stream" key={row.key} opacity={selected && selected !== "income" && selected !== row.key ? 0.25 : 1}>
                      <path d={row.ribbon} fill={`url(#${gradientId}-${row.key})`} />
                      {!reduced && Array.from({ length: row.coins + (activeKey === row.key ? 4 : 0) }, (_, index) => {
                        // Golden-ratio steps scatter the coins without randomness, so re-renders keep them in place.
                        const scatter = (index * 0.618) % 1;
                        const duration = 3.6 + scatter * 1.6;
                        // Offset each stream so their coins do not travel as one vertical line.
                        const begin = `${-(index / row.coins + rowIndex * 0.37) * duration}s`;
                        return (
                          <g key={index} opacity={row.share}>
                            <circle className="money-river__coin" cy={(scatter * 2 - 1) * row.spread} opacity="0" r={row.spread > 6 ? 4 : 3}>
                              <animateMotion begin={begin} dur={`${duration}s`} path={row.center} repeatCount="indefinite" />
                              <animate attributeName="opacity" begin={begin} dur={`${duration}s`} keyTimes="0;.12;.85;1" repeatCount="indefinite" values="0;1;1;0" />
                            </circle>
                          </g>
                        );
                      })}
                    </g>
                  ))}
                </svg>
              )}
              {width > 0 && drawn.map((row) => {
                const percent = flow.income > 0 ? (row.value / flow.income) * 100 : null;
                const expandable = row.categories.length > 0;
                const body = (
                  <>
                    <row.icon aria-hidden="true" className="shrink-0" size={18} style={{ color: row.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2 text-xs text-titanium">
                        <span className="truncate">{row.label}</span>
                        {percent !== null && <span className="shrink-0">{percent > 0 && percent < 1 ? "<1" : Math.round(percent)}%</span>}
                      </span>
                      <span className="block truncate text-base font-semibold leading-6 text-ink">{money.fmtUsd(values[row.key] ?? 0)}</span>
                    </span>
                  </>
                );
                const props = {
                  className: clsx("money-river__row focus-ring", activeKey === row.key && "is-new"),
                  style: { top: row.top, height: row.height, width: labelWidth, opacity: selected && selected !== "income" && selected !== row.key ? 0.45 : 1, "--stream": row.color } as React.CSSProperties,
                };
                return expandable
                  ? <button {...props} aria-expanded={selected === row.key} key={row.key} onClick={() => setSelected(selected === row.key ? null : row.key)} type="button">{body}</button>
                  : <div {...props} key={row.key}>{body}</div>;
              })}
            </div>

            {flow.gap > 0 && (
              <p className="mt-5 flex items-center gap-2 text-sm text-rose">
                <CircleAlert aria-hidden="true" className="shrink-0" size={16} />
                {c.gap} {money.fmtUsd(flow.gap)}
              </p>
            )}

            {selected ? (
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-sm font-semibold text-ink">{selected === "income" ? c.incomeDetails : selectedStream?.label}</p>
                <ul className="mt-1 max-h-80 divide-y divide-line overflow-y-auto">
                  {selectedRows.map((row) => (
                    <li className="flex items-center justify-between gap-3 py-2.5 text-sm" key={row.id}>
                      <span className="min-w-0">
                        <span className="block truncate text-ink">{row.description || tx(locale, categoryNames[row.category] ?? row.category)}</span>
                        <span className="text-xs text-titanium">{row.transaction_date}</span>
                      </span>
                      <span className="shrink-0 font-medium text-ink">{money.fmtAmountFull(row.amount, row.currency)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-5 text-center text-xs text-titanium">{text.hint}</p>
            )}
          </>
        )}
      </section>

      {assetValue !== undefined && <CurrentBalances assetValue={assetValue} debts={debts} locale={locale} note={c.balanceNote} />}
    </div>
  );
}

export function CurrentBalances({ assetValue, debts, locale, note }: { assetValue: number; debts: Debt[]; locale: Locale; note?: string }) {
  const money = useMoney();
  const c = financialCopy(locale);
  const debt = debts.filter((item) => item.is_active).reduce((sum, item) => sum + currencyAmountToUsd(item.remaining_principal, item.currency, money.fx), 0);

  return (
    <section className="glass-panel apple-card p-4 sm:p-6">
      <h3 className="text-lg font-semibold text-ink">{c.balances}</h3>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
        {[
          { label: c.assets, value: assetValue },
          { label: c.debt, value: debt },
          { label: c.worth, value: assetValue - debt },
        ].map((item) => (
          <div key={item.label}>
            <dt className="text-sm text-titanium">{item.label}</dt>
            <dd className="mt-1 break-words text-xl font-semibold text-ink">{money.fmtUsd(item.value)}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-4 text-xs leading-6 text-titanium">{note}</p>}
    </section>
  );
}
