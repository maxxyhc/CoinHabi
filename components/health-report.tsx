"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useMoney } from "@/components/money-context";
import { getHoldingUnits } from "@/lib/calculations";
import { AVERAGE_DAYS, movingAverage, type Checkup, type CheckupSubject } from "@/lib/checkup";
import { checkupCopy, type CheckupTestKey } from "@/lib/checkup-copy";
import { getDictionary } from "@/lib/i18n";
import { pigLayers, pigPaths } from "@/lib/pig-shape";
import type { EnrichedHolding, InvestmentPerformance, Locale } from "@/lib/types";

type Grouping = "type" | "each" | "currency";
type Result = { key: CheckupTestKey; value: string; ok: boolean; says: string; drawing: React.ReactNode };

const EVERYTHING = "";
const MAX_LAYERS = 7;
const layerColors = ["#f0c75a", "#5fc4d8", "#ef8a6b", "#8fd18a", "#b79cf0", "#f2a6c4", "#a9bccb"];
const INK = "#2b2618";
const GOLD = "#d2a63a";
const WARN = "#d0682a";
const COLD = "#3d8fd1";

const clamp = (value: number, low = 0, high = 100) => Math.max(low, Math.min(high, value));
const signed = (percent: number) => `${Math.abs(percent) < 0.05 ? "" : percent > 0 ? "+" : "−"}${Math.abs(percent).toFixed(1)}%`;
const whole = (percent: number) => percent > 0 && percent < 1 ? "<1%" : `${percent.toFixed(0)}%`;
const ticker = (holding: EnrichedHolding) => holding.symbol.toUpperCase().replace(/\.TWO?$/, "");

/** Every holding as a check-up patient: an X-ray of where the money sits, six tests, and a doctor who explains them. */
export function HealthReport({ demo, holdings, locale, performance }: {
  demo: boolean;
  /** Aggregated by asset. */
  holdings: EnrichedHolding[];
  locale: Locale;
  performance: InvestmentPerformance;
}) {
  const c = checkupCopy[locale];
  const money = useMoney();
  const held = useMemo(() => holdings.filter((holding) => holding.valueUsd > 0).sort((a, b) => b.valueUsd - a.valueUsd), [holdings]);
  const { checkup, failed, retry } = useCheckup(held, demo);
  const [subjectId, setSubjectId] = useState(EVERYTHING);
  const [grouping, setGrouping] = useState<Grouping>("type");
  const [asked, setAsked] = useState<CheckupTestKey | null>(null);

  if (!held.length) return <p className="py-16 text-center text-titanium">{c.empty}</p>;

  const holding = held.find((item) => item.id === subjectId) ?? null;
  const loading = !checkup && !failed;
  const results = holding
    ? checkHolding(checkup?.holdings[holding.id], locale)
    : checkPortfolio(held, checkup, locale);
  const watch = results.filter((result) => !result.ok);
  const answer = results.find((result) => result.key === asked);
  const names = new Intl.ListFormat(locale, { type: "conjunction" }).format(watch.slice(0, 3).map((result) => c.tests[result.key].name));
  const total = held.reduce((sum, item) => sum + item.valueUsd, 0);

  const speech = answer
    ? { line: answer.says, small: c.tests[answer.key].usual }
    : loading ? { line: `${c.checking}…`, small: "" }
      : failed ? { line: c.failed, small: "" }
        : !results.length ? { line: c.noHistory, small: "" }
          : { line: watch.length ? c.overall(names, watch.length - 3 > 0 ? watch.length - 3 : 0) : c.healthy, small: c.ask };

  return (
    <div className="checkup" lang={locale}>
      {/* Only this page's Chinese speech bubble uses the handwriting font. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {locale === "zh" && <link href="https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@400;700&display=swap" rel="stylesheet" />}
      <div aria-label={c.subject} className="checkup__tabs" role="group">
        {[null, ...held].map((item) => (
          <button
            aria-pressed={item === holding}
            className="focus-ring"
            key={item?.id ?? EVERYTHING}
            onClick={() => { setSubjectId(item?.id ?? EVERYTHING); setAsked(null); }}
            type="button"
          >
            {item ? ticker(item) : c.all}
          </button>
        ))}
      </div>
      <section className="checkup__paper">
        <header className="mb-3 flex min-h-[84px] items-start justify-between gap-5">
          <div className="min-w-0">
            <h2 className="text-[27px] font-semibold leading-tight tracking-[-0.02em]">{c.title(holding && holding.name)}</h2>
            <p className="checkup__sub mt-1">{holding ? c.position(priceOf(holding), whole(holding.allocationPercent)) : c.summary(held.length, money.fmtUsd(total))}</p>
            {!holding && performance.hasPerformanceData && (
              <p className="checkup__sub">{c.gain(money.fmtUsd(performance.cumulativeGainUsd), money.fmtUsd(performance.realizedGainUsd))}</p>
            )}
          </div>
          {!loading && results.length > 0 && (
            <p className={`checkup__stamp ${watch.length ? "checkup__warn" : "checkup__fine"}`} key={subjectId}>
              {watch.length ? c.watch(watch.length) : c.allFine}
              <small>{c.fine(results.length - watch.length)}</small>
            </p>
          )}
        </header>
        <div className="checkup__body">
          <Xray grouping={grouping} held={held} key={subjectId} locale={locale} selected={holding} total={total} onGroup={setGrouping} />
          <div aria-busy={loading} aria-label={c.checks} className="checkup__tests" role="group">
            {results.map((result) => (
              <button
                aria-pressed={result.key === asked}
                className="focus-ring"
                key={result.key}
                onClick={() => setAsked(result.key === asked ? null : result.key)}
                type="button"
              >
                <span className="checkup__name"><b>{c.tests[result.key].name}</b><span className="checkup__sub">{c.tests[result.key].measure}</span></span>
                <span className="checkup__reading">
                  <span className="checkup__value">{result.value}</span>
                  <svg aria-hidden="true" viewBox="0 0 136 76">{result.drawing}</svg>
                </span>
                <span aria-label={result.ok ? c.ok : c.attention} className={`checkup__tick ${result.ok ? "checkup__fine" : "checkup__warn"}`} role="img">{result.ok ? "✓" : "!"}</span>
              </button>
            ))}
          </div>
        </div>
        <div className={`checkup__doctor ${answer ? "is-answering" : ""}`}>
          <DoctorCat />
          <div aria-live="polite" className="checkup__speech">
            {answer && <b>{c.tests[answer.key].name}{locale === "zh" || locale === "ja" ? "：" : ": "}</b>}
            {speech.line}
            {failed && !answer && <button className="focus-ring ml-3 underline underline-offset-4" onClick={retry} type="button">{c.retry}</button>}
            {speech.small && <small>{speech.small}</small>}
          </div>
        </div>
      </section>
      {!holding && Boolean(checkup?.excluded.length) && <p className="mt-4 px-1 text-sm text-titanium">{c.excluded(checkup!.excluded.join(", "))}</p>}
      <p className="mt-3 px-1 text-sm text-titanium">{c.note}</p>
    </div>
  );
}

function useCheckup(held: EnrichedHolding[], demo: boolean) {
  // Refetch only when positions change, not on every price refresh.
  const signature = held.map((holding) => `${holding.id}:${holding.symbol}:${getHoldingUnits(holding)}`).sort().join("|");
  const [attempt, setAttempt] = useState(0);
  const request = `${signature}#${attempt}`;
  const [state, setState] = useState<{ request: string; checkup: Checkup | null } | null>(null);

  useEffect(() => {
    if (!signature) return;
    let cancelled = false;
    const body = held.map((holding) => ({
      id: holding.id,
      symbol: holding.symbol.toUpperCase(),
      crypto: holding.asset_type === "crypto",
      units: getHoldingUnits(holding),
      priceUsd: holding.quote?.priceUsd ?? null,
    }));
    const load = demo
      ? import("@/lib/demo-checkup").then(({ createDemoCheckup }) => createDemoCheckup(body))
      : fetch("/api/portfolio/checkup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ holdings: body }),
      }).then((response) => response.ok ? response.json() as Promise<Checkup> : Promise.reject(new Error(String(response.status))));
    load
      .then((checkup) => { if (!cancelled) setState({ request, checkup }); })
      .catch(() => { if (!cancelled) setState({ request, checkup: null }); });
    return () => { cancelled = true; };
    // `held` is captured for the request body; `request` decides when to refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, demo]);

  const current = state?.request === request ? state : null;
  // No history for anything is as good as no answer: Yahoo is down or blocking.
  const checkup = current?.checkup && Object.keys(current.checkup.holdings).length ? current.checkup : null;
  return { checkup, failed: Boolean(current) && !checkup, retry: () => setAttempt((count) => count + 1) };
}

function checkPortfolio(held: EnrichedHolding[], checkup: Checkup | null, locale: Locale): Result[] {
  const { say, you, market } = checkupCopy[locale];
  const largest = held[0];
  const share = largest.allocationPercent;
  const fund = checkup?.holdings[largest.id]?.isFund ?? false;
  const crypto = held.reduce((sum, holding) => sum + (holding.asset_type === "crypto" ? holding.allocationPercent : 0), 0);
  const focusOk = share <= 30 || fund;
  const results: Result[] = [
    { key: "focus", value: whole(share), ok: focusOk, says: say.focus(Math.round(share / 10), largest.name, focusOk, fund && share > 30), drawing: <Pills share={share} warn={!focusOk} /> },
    { key: "crypto", value: whole(crypto), ok: crypto <= 35, says: say.crypto(whole(crypto), crypto <= 35), drawing: <Tube share={crypto} /> },
  ];
  const subject = checkup?.portfolio;
  if (!subject) return results;
  const { marketReturn } = checkup;
  if (marketReturn !== null) {
    const ahead = subject.totalReturn >= marketReturn;
    results.unshift({ key: "growth", value: signed(subject.totalReturn), ok: ahead, says: say.growth(signed(marketReturn), Math.abs(subject.totalReturn - marketReturn).toFixed(1), ahead), drawing: <Bars labels={[you, market]} values={[subject.totalReturn, marketReturn]} /> });
  }
  return [...results, ...swingAndFall(subject, 25, locale), ...beta(subject, locale)];
}

function checkHolding(subject: CheckupSubject | undefined, locale: Locale): Result[] {
  if (!subject) return [];
  const { cold, high: highLabel, hot, low: lowLabel, say, times } = checkupCopy[locale];
  const results: Result[] = [];
  const { averageGap, priceEarnings, rsi } = subject;
  if (averageGap !== null) {
    results.push({ key: "average", value: signed(averageGap), ok: averageGap >= 0, says: say.average(averageGap >= 0), drawing: <Trend closes={subject.closes} /> });
  }
  if (rsi !== null) {
    const level = rsi > 70 ? 1 : rsi < 30 ? -1 : 0;
    results.push({ key: "rsi", value: rsi.toFixed(0), ok: !level, says: say.rsi(level), drawing: <Thermometer labels={[cold, hot]} level={level} value={rsi} /> });
  }
  const low = Math.min(...subject.closes);
  const high = Math.max(...subject.closes);
  const last = subject.closes[subject.closes.length - 1];
  if (high > low) {
    const place = (last - low) / (high - low) * 100;
    results.push({ key: "range", value: whole(place), ok: place >= 20 && place <= 80, says: say.range(priceText(low, subject.currency), priceText(high, subject.currency), signed((last / high - 1) * 100)), drawing: <Ruler labels={[lowLabel, highLabel]} place={place} /> });
  }
  if (priceEarnings !== null) {
    results.push({ key: "earnings", value: times(priceEarnings.toFixed(1)), ok: priceEarnings <= 30, says: say.earnings(priceEarnings.toFixed(0), priceEarnings <= 30), drawing: <Coins count={priceEarnings} /> });
  } else {
    results.push(...beta(subject, locale));
  }
  return [...results, ...swingAndFall(subject, 35, locale)];
}

function swingAndFall(subject: CheckupSubject, calm: number, locale: Locale): Result[] {
  const { say } = checkupCopy[locale];
  const { closes, maxDrawdown, volatility } = subject;
  const results: Result[] = [];
  if (volatility !== null) results.push({ key: "swing", value: whole(volatility), ok: volatility <= calm, says: say.swing(volatility <= calm), drawing: <Heartbeat closes={closes} /> });
  results.push({ key: "fall", value: signed(maxDrawdown), ok: maxDrawdown > -20, says: say.fall(`${Math.abs(maxDrawdown).toFixed(1)}%`, maxDrawdown > -20), drawing: <Fall closes={closes} /> });
  return results;
}

function beta(subject: CheckupSubject, locale: Locale): Result[] {
  const { itMoves, marketMoves, say, times } = checkupCopy[locale];
  if (subject.beta === null) return [];
  const value = subject.beta;
  const level = value > 1.3 ? 1 : value < 0.7 ? -1 : 0;
  return [{ key: "market", value: times(value.toFixed(2)), ok: !level, says: say.market(value.toFixed(2), level), drawing: <Steps labels={[marketMoves, itMoves(value.toFixed(1))]} steps={value} /> }];
}

function priceText(value: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: value < 1000 ? 2 : 0 }).format(value);
}

function priceOf(holding: EnrichedHolding) {
  return holding.quote ? priceText(holding.quote.price, holding.quote.currency) : "—";
}

function Xray({ grouping, held, locale, onGroup, selected, total }: {
  grouping: Grouping;
  held: EnrichedHolding[];
  locale: Locale;
  onGroup: (grouping: Grouping) => void;
  selected: EnrichedHolding | null;
  total: number;
}) {
  const c = checkupCopy[locale];
  const money = useMoney();
  const clip = useId();
  const mode = selected ? "each" : grouping;
  const layers = useMemo(() => {
    const t = getDictionary(locale);
    const currencyNames = /^(zh|ja|ko)$/.test(locale) ? new Intl.DisplayNames(locale === "zh" ? "zh-TW" : locale, { type: "currency" }) : null;
    const groups = new Map<string, { label: string; value: number }>();
    for (const holding of held) {
      const [key, label] = mode === "each" ? [holding.id, ticker(holding)]
        : mode === "type" ? [holding.asset_type, t[holding.asset_type]]
          : [holding.cost_currency, currencyNames?.of(holding.cost_currency) ?? holding.cost_currency];
      groups.set(key, { label, value: (groups.get(key)?.value ?? 0) + holding.valueUsd });
    }
    let sorted = [...groups].map(([key, group]) => ({ key, ...group })).sort((a, b) => b.value - a.value);
    if (sorted.length > MAX_LAYERS) {
      // A selected small holding keeps its own layer instead of vanishing into "other".
      const kept = sorted.slice(0, MAX_LAYERS - 1);
      const own = sorted.find((group) => group.key === selected?.id);
      if (own && !kept.includes(own)) kept[kept.length - 1] = own;
      const rest = sorted.filter((group) => !kept.includes(group));
      sorted = [...kept, { key: "other", label: c.other, value: rest.reduce((sum, group) => sum + group.value, 0) }];
    }
    const shapes = pigLayers(sorted.map((group) => group.value / total));
    return sorted.map((group, index) => ({ ...group, ...shapes[index], share: group.value / total * 100, color: layerColors[index] }));
  }, [c.other, held, locale, mode, selected?.id, total]);

  // Labels sit beside their layer, pushed apart where layers are thin.
  const gap = layers.length > 3 ? 45 : 60;
  const labelY: number[] = [];
  layers.forEach((layer, index) => { labelY.push(Math.min(layer.middle, (labelY[index - 1] ?? 372 + gap) - gap)); });
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    labelY[index] = Math.max(labelY[index], index === layers.length - 1 ? 26 : labelY[index + 1] + gap);
  }
  const lit = (key: string) => !selected || key === selected.id;

  return (
    <section className="checkup__film">
      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{selected ? c.place : c.spread}</h3>
        {!selected && (
          <span aria-label={c.spread} className="checkup__switch" role="group">
            {(["type", "each", "currency"] as const).map((option) => (
              <button aria-pressed={grouping === option} className="focus-ring" key={option} onClick={() => onGroup(option)} type="button">{c.by[option]}</button>
            ))}
          </span>
        )}
      </div>
      <svg aria-label={layers.map((layer) => `${layer.label} ${whole(layer.share)}`).join(", ")} role="img" viewBox="0 0 540 385">
        <clipPath id={clip}>{pigPaths.map((path) => <path d={path} key={path} />)}</clipPath>
        <path d="M358 190q34-6 26-30t-26-6q-8 18 20 22" fill="none" stroke="#a9e6fb" strokeLinecap="round" strokeWidth="7" />
        {pigPaths.map((path) => <path d={path} fill="#a9e6fb" key={path} stroke="#a9e6fb" strokeLinejoin="round" strokeWidth="9" />)}
        <g clipPath={`url(#${clip})`}>
          <rect fill="#12303f" height="385" width="400" />
          {layers.map((layer) => (
            <g key={layer.key}>
              <rect fill={layer.color} height={layer.bottom - layer.top + 0.5} opacity={lit(layer.key) ? 0.9 : 0.2} width="400" y={layer.top} />
              <path d={`M0 ${layer.top}H400`} stroke="#0b1b29" strokeWidth="2" />
            </g>
          ))}
          <path d="M180 122H312M196 128q-26 50 2 104M230 128q-26 50 2 104M264 128q-26 50 2 104M298 128q-26 50 2 104M151 282v62M291 282v62" fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity=".3" strokeWidth="7" />
        </g>
        <g fill="#0b1b29"><circle cx="88" cy="176" r="10" /><circle cx="29" cy="202" r="4.5" /><circle cx="44" cy="202" r="4.5" /></g>
        <circle cx="91" cy="173" fill="#fff" r="3.5" />
        <path d="M60 226q14 12 28 4M200 94h50" fill="none" stroke="#0b1b29" strokeLinecap="round" strokeWidth="5" />
        {layers.map((layer, index) => {
          const label = `${layer.label} ${whole(layer.share)}`;
          return (
            <g className="checkup__label" key={layer.key} opacity={lit(layer.key) ? 1 : 0.45}>
              <path d={`M${layer.edge + 6} ${layer.middle}L398 ${labelY[index]}H412`} fill="none" stroke={layer.color} strokeWidth="2.5" />
              <circle cx={layer.edge} cy={layer.middle} fill="#0b1b29" r="5" stroke={layer.color} strokeWidth="3" />
              <text fontSize={Math.min(layers.length > 3 ? 16 : 19, 118 / textWidth(label))} x="420" y={labelY[index] - 1}>{label}</text>
              <text className="checkup__amount" fontSize="14" x="420" y={labelY[index] + 16}>{money.fmtUsd(layer.value)}</text>
            </g>
          );
        })}
        <circle cx="225" cy="58" fill="#f0c75a" r="22" stroke="#a9e6fb" strokeWidth="4" />
        <text className="checkup__coin" fontSize="23" textAnchor="middle" x="225" y="66">$</text>
      </svg>
      {/* On phones the labels inside the drawing would be too small to read; the drawing already names them for screen readers. */}
      <ul aria-hidden="true" className="checkup__legend">
        {layers.map((layer) => (
          <li className={lit(layer.key) ? undefined : "opacity-50"} key={layer.key}>
            <i style={{ background: layer.color }} />
            <b>{layer.label} {whole(layer.share)}</b>
            <span>{money.fmtUsd(layer.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Rough width in ems: wide for CJK, narrow for Latin letters and digits. */
function textWidth(text: string) {
  return [...text].reduce((sum, character) => sum + (character > "\u2e80" ? 1 : 0.6), 0);
}

function linePath(values: number[], low: number, high: number) {
  return values.map((value, index) => `${index ? "L" : "M"}${(index / (values.length - 1) * 134 + 1).toFixed(1)} ${(6 + (high - value) / (high - low || 1) * 60).toFixed(1)}`).join("");
}

function Bars({ labels, values }: { labels: [string, string]; values: [number, number] }) {
  const most = Math.max(...values.map(Math.abs)) || 1;
  const negative = Math.min(...values) < 0;
  const zero = negative ? 38 : 60;
  const room = negative ? 24 : 46;
  return (
    <>
      <path d={`M10 4v68M10 8h9M10 22h6M10 36h9M10 50h6M10 64h9M22 ${zero}H132`} stroke={INK} strokeWidth="2" />
      {values.map((value, index) => {
        const height = Math.abs(value) / most * room;
        const x = 36 + index * 50;
        return (
          <g key={labels[index]}>
            <rect fill={index ? "#9aa7b5" : GOLD} height={height} rx="4" width="34" x={x} y={value < 0 ? zero : zero - height} />
            <text textAnchor="middle" x={x + 17} y={value < 0 ? zero - 5 : zero + 14}>{labels[index]}</text>
          </g>
        );
      })}
    </>
  );
}

function Pills({ share, warn }: { share: number; warn: boolean }) {
  return Array.from({ length: 10 }, (_, index) => (
    <g key={index} transform={`translate(${index % 5 * 27 + 1} ${index < 5 ? 6 : 42})`}>
      <rect fill={index >= Math.round(share / 10) ? "#e6dcc1" : warn && index >= 3 ? WARN : GOLD} height="29" rx="11" width="23" />
      <path d="M0 14h23" stroke="#fbf7ea" strokeWidth="2" />
    </g>
  ));
}

function Tube({ share }: { share: number }) {
  const clip = useId();
  const level = (percent: number) => 66 - percent * 0.58;
  return (
    <g transform="translate(40 2)">
      <clipPath id={clip}><path d="M5.5 0v54a10.5 10.5 0 0 0 21 0V0Z" /></clipPath>
      <path d="M0 0h32M4 0v54a12 12 0 0 0 24 0V0" fill="#fff" stroke={INK} strokeWidth="2.5" />
      <rect clipPath={`url(#${clip})`} fill="#c8455a" height={share * 0.58} width="24" x="4" y={level(share)} />
      <path d={`M-4 ${level(35)}h40`} stroke={INK} strokeDasharray="4 3" strokeWidth="2" />
      <text x="40" y={level(35) + 4}>35%</text>
    </g>
  );
}

function Fall({ closes }: { closes: number[] }) {
  let peak = 0;
  const drops = closes.map((close) => { peak = Math.max(peak, close); return close / peak - 1; });
  const deepest = Math.min(...drops);
  const x = clamp(drops.indexOf(deepest) / (closes.length - 1) * 134 + 1, 22, 114);
  const line = linePath(drops, deepest, 0);
  return (
    <>
      <path d={`${line}V6H1Z`} fill="#e9b9a8" />
      <path d={line} fill="none" stroke="#b5452c" strokeWidth="2" />
      <g transform={`translate(${x} 62) rotate(-18)`}>
        <rect fill="#f0c08c" height="15" rx="7.5" stroke="#a8713a" strokeWidth="1.5" width="40" x="-20" y="-7.5" />
        <rect fill="#fbe2c4" height="15" width="14" x="-7" y="-7.5" />
      </g>
    </>
  );
}

/** The last 46 daily moves; the scale is fixed so a calm asset looks calm. */
function Heartbeat({ closes }: { closes: number[] }) {
  const moves = closes.slice(-47).map((close, index, recent) => index ? close / recent[index - 1] - 1 : 0).slice(1);
  return (
    <>
      <rect fill="#f8dedb" height="76" rx="6" width="136" />
      <path d="M0 19H136M0 38H136M0 57H136M34 0V76M68 0V76M102 0V76" stroke="#eebdb7" />
      <path d={moves.map((move, index) => `${index ? "L" : "M"}${index * 3 + 0.5} 38L${index * 3 + 2} ${clamp(38 - move / 0.055 * 34, 3, 73).toFixed(1)}`).join("")} fill="none" stroke="#b3261e" strokeLinejoin="round" strokeWidth="2" />
    </>
  );
}

function Steps({ labels, steps }: { labels: [string, string]; steps: number }) {
  return (
    <>
      <text x="2" y="14">{labels[0]}</text>
      <path d="M6 25h40" stroke="#9aa7b5" strokeLinecap="round" strokeWidth="10" />
      <text x="2" y="52">{labels[1]}</text>
      <path d={`M6 63h${clamp(40 * steps, 1, 124)}`} stroke={GOLD} strokeLinecap="round" strokeWidth="10" />
    </>
  );
}

function Trend({ closes }: { closes: number[] }) {
  const recent = closes.slice(-120);
  const average = movingAverage(closes, AVERAGE_DAYS).slice(-120);
  const known = average.filter((value): value is number => value !== null);
  const low = Math.min(...recent, ...known);
  const high = Math.max(...recent, ...known);
  // Newer listings have an average only for the latest days.
  const offset = average.length - known.length;
  const averagePath = linePath([...Array<number>(offset).fill(known[0]), ...known], low, high).split(/(?=L)/).slice(offset).join("").replace(/^L/, "M");
  return (
    <>
      <path d={averagePath} fill="none" stroke="#8a7fb8" strokeDasharray="5 3" strokeWidth="2.5" />
      <path d={linePath(recent, low, high)} fill="none" stroke="#b88a1e" strokeWidth="2.5" />
    </>
  );
}

function Thermometer({ labels, level, value }: { labels: [string, string]; level: number; value: number }) {
  const color = level > 0 ? WARN : level < 0 ? COLD : GOLD;
  return (
    <>
      <rect fill="#fff" height="20" rx="10" stroke={INK} strokeWidth="2.5" width="116" x="18" y="26" />
      <circle cx="18" cy="36" fill={color} r="15" stroke={INK} strokeWidth="2.5" />
      <rect fill={color} height="8" rx="4" width={value} x="28" y="32" />
      {[30, 70].map((mark) => (
        <g key={mark}>
          <path d={`M${28 + mark} 20v32`} stroke={INK} strokeWidth="2" />
          <text textAnchor="middle" x={28 + mark} y="66">{mark}</text>
        </g>
      ))}
      <text textAnchor="middle" x="43" y="14">{labels[0]}</text>
      <text textAnchor="middle" x="116" y="14">{labels[1]}</text>
    </>
  );
}

function Ruler({ labels, place }: { labels: [string, string]; place: number }) {
  return (
    <>
      <rect fill="#f0cf74" height="22" rx="3" stroke={INK} strokeWidth="2" width="132" x="2" y="34" />
      <path d={Array.from({ length: 11 }, (_, index) => `M${8 + index * 12} 35v${index % 5 ? 7 : 12}`).join("")} stroke={INK} strokeWidth="1.5" />
      <path d={`M${8 + place * 1.2} 32l-8-14h16Z`} fill={WARN} />
      <text x="2" y="71">{labels[0]}</text>
      <text textAnchor="end" x="134" y="71">{labels[1]}</text>
    </>
  );
}

function Coins({ count }: { count: number }) {
  return Array.from({ length: clamp(Math.round(count), 1, 50) }, (_, index) => (
    <ellipse cx={14 + Math.floor(index / 10) * 27} cy={68 - index % 10 * 6.4} fill={index < 30 ? "#e8bd4c" : WARN} key={index} rx="12" ry="4.5" stroke="#7a5a12" strokeWidth="1.2" />
  ));
}

function DoctorCat() {
  return (
    <svg aria-hidden="true" className="checkup__cat" stroke={INK} strokeWidth="3" viewBox="0 0 120 116">
      <path d="M14 116q4-34 46-34t46 34Z" fill="#fff" />
      <path d="M48 84l12 16 12-16" fill="#8fc7d6" />
      <path d="M24 42L20 8l26 14M96 42l4-34-26 14" fill="#8b93a3" strokeLinejoin="round" />
      <ellipse cx="60" cy="52" fill="#a4acbb" rx="41" ry="36" />
      <path d="M22 34q38-20 76 0" fill="none" strokeWidth="5" />
      <circle cx="60" cy="22" fill="#e9eef2" r="12" />
      <g fill={INK} stroke="none"><circle cx="60" cy="22" r="4" /><circle cx="44" cy="52" r="5" /><circle cx="76" cy="52" r="5" /></g>
      <ellipse cx="60" cy="68" fill="#fff" rx="15" ry="11" stroke="none" />
      <path d="M56 62h8l-4 5Z" fill={INK} strokeWidth="2" />
      <path d="M60 67v4q-5 5-9 1M60 71q5 5 9 1M10 60l16 2M10 72l16-3M110 60l-16 2M110 72l-16-3" fill="none" strokeWidth="2" />
      <path d="M36 86q-4 20 10 22" fill="none" />
      <circle cx="48" cy="108" fill={GOLD} r="5" strokeWidth="2" />
    </svg>
  );
}
