"use client";

import { useMoney } from "@/components/money-context";
import { convertAmount } from "@/lib/calculations";
import { gaugeScale } from "@/lib/ledger-desk";
import { CategoryHit, T, polar, wedge, type DeskArt } from "@/components/ledger-desk-art";

// Gauges sweep 270 degrees, starting at the lower left.
const sweep = (value: number) => 135 + Math.max(0, Math.min(1, value)) * 270;
const at = (cx: number, cy: number, value: number, radius: number) => polar(cx, cy, (135 + value * 270) * Math.PI / 180, radius);
const coords = (point: string) => point.split(" ").map(Number);

function Arc({ cx, cy, from, radius, stroke, to, width }: { cx: number; cy: number; from: number; radius: number; stroke: string; to: number; width: number }) {
  if (to <= from) return null;
  return <path d={`M${at(cx, cy, from, radius)}A${radius} ${radius} 0 ${(to - from) * 270 > 180 ? 1 : 0} 1 ${at(cx, cy, to, radius)}`} fill="none" stroke={stroke} strokeWidth={width} />;
}

function Needle({ cx, cy, radius, saves, value, width }: { cx: number; cy: number; radius: number; saves: number; value: number; width: number }) {
  return (
    <>
      <g className="desk-needle" key={saves} style={{ "--angle": `${sweep(value)}deg`, transformOrigin: `${cx}px ${cy}px` } as React.CSSProperties}>
        <path d={`M${cx - radius * 0.16} ${cy - width}L${cx + radius * 0.86} ${cy - width * 0.28}V${cy + width * 0.28}L${cx - radius * 0.16} ${cy + width}Z`} fill="url(#desk-needle)" />
      </g>
      <circle cx={cx} cy={cy} fill="url(#desk-hub)" r={radius * 0.19} stroke="#050607" strokeWidth={2} />
      <circle cx={cx} cy={cy} fill="none" r={radius * 0.19 - 3} stroke="#4a5059" />
    </>
  );
}

function BigGauge({ cx, labels, name, reading, red, saves, value }: { cx: number; labels: string[]; name: string; reading: string; red: number; saves: number; value: number }) {
  const [cy, r] = [206, 160];
  const marks = (labels.length - 1) * 5;
  return (
    <>
      <circle cx={cx} cy={cy} fill="url(#desk-face)" r={r} />
      <Arc cx={cx} cy={cy} from={-0.06} radius={r} stroke="url(#desk-chrome)" to={1.06} width={5} /><Arc cx={cx} cy={cy} from={-0.06} radius={r - 5} stroke="#000" to={1.06} width={3} />
      <Arc cx={cx} cy={cy} from={0} radius={r * 0.58} stroke="#2f353d" to={1} width={1.5} /><Arc cx={cx} cy={cy} from={red} radius={r - 13} stroke="#e02a1c" to={1} width={7} />
      {Array.from({ length: marks + 1 }, (_, i) => (
        <path d={`M${at(cx, cy, i / marks, r - 9)}L${at(cx, cy, i / marks, r - (i % 5 ? 17 : 27))}`} key={i} stroke={i / marks >= red - 0.001 ? "#ff4a38" : "#fff"} strokeWidth={i % 5 ? 1.4 : 3.2} />
      ))}
      {labels.map((label, i) => {
        const [x, y] = coords(at(cx, cy, i / (labels.length - 1), r - 45));
        return <T fill={i / (labels.length - 1) >= red - 0.001 ? "#ff6a58" : "#fff"} key={label} max={44} shrink size={21} weight={500} x={x} y={y + 7}>{label}</T>;
      })}
      <T fill="#c3cad3" max={150} shrink size={16} weight={500} x={cx} y={cy + r * 0.38}>{name}</T>
      <Needle cx={cx} cy={cy} radius={r} saves={saves} value={value} width={5} />
      <T max={112} shrink size={27} x={cx} y={cy + r * 0.62}>{reading}</T>
    </>
  );
}

function SmallGauge({ cx, labels, low = 0, name, saves, value }: { cx: number; labels: string[]; low?: number; name: string; saves: number; value: number }) {
  const [cy, r] = [222, 68];
  return (
    <>
      <circle cx={cx} cy={cy} fill="url(#desk-face)" r={r} />
      <Arc cx={cx} cy={cy} from={-0.06} radius={r} stroke="url(#desk-chrome)" to={1.06} width={4} /><Arc cx={cx} cy={cy} from={0} radius={r - 9} stroke="#e02a1c" to={low} width={5} />
      {Array.from({ length: 9 }, (_, i) => <path d={`M${at(cx, cy, i / 8, r - 6)}L${at(cx, cy, i / 8, r - (i % 4 ? 12 : 19))}`} key={i} stroke="#fff" strokeWidth={i % 4 ? 1.3 : 2.6} />)}
      {labels.map((label, i) => {
        const [x, y] = coords(at(cx, cy, i / (labels.length - 1), r - 31));
        return label && <T key={label} size={16} weight={500} x={x} y={y + 5}>{label}</T>;
      })}
      <Needle cx={cx} cy={cy} radius={r} saves={saves} value={value} width={3.5} />
      <T fill="#c3cad3" max={130} shrink weight={500} x={cx} y={cy + r + 22}>{name}</T>
    </>
  );
}

/** A sports car's instruments: two big dials, and a red line where the month's money runs out. */
export function Cluster({ art, isCurrentMonth }: { art: DeskArt; isCurrentMonth: boolean }) {
  const money = useMoney();
  const { c, categories, days, daysPassed, saves } = art;
  const local = (usd: number) => convertAmount(usd, "USD", money.displayCurrency, money.fx);
  const perDay = daysPassed ? art.spent.usd / daysPassed : 0;
  const allowed = art.available / days.length;
  const daily = gaugeScale(local(Math.max(perDay, allowed * 1.5)));
  const total = gaugeScale(local(Math.max(art.spent.usd, art.available * 1.1)));
  const times = (name: string, unit: number) => unit === 1 ? name : `${name} ×${unit.toLocaleString("en-US")}`;
  const onTrack = perDay <= allowed;
  const list = categories.slice(0, 9);
  const width = Math.min(122, 1100 / Math.max(1, list.length));
  const start = (1160 - width * list.length) / 2;

  return (
    <section aria-label={c.styles.cluster} className="desk-cluster">
      <svg viewBox="0 0 1160 452">
        <defs>
          <radialGradient cx=".5" cy=".42" id="desk-face"><stop offset=".35" stopColor="#14171b" /><stop offset=".92" stopColor="#07080a" /><stop offset="1" stopColor="#1d2126" /></radialGradient>
          <linearGradient id="desk-chrome" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fff" /><stop offset=".4" stopColor="#7d858f" /><stop offset=".6" stopColor="#d9dee4" /><stop offset="1" stopColor="#555c66" /></linearGradient>
          <radialGradient cx=".4" cy=".3" id="desk-hub"><stop stopColor="#3b4149" /><stop offset="1" stopColor="#0b0c0e" /></radialGradient>
          <linearGradient id="desk-needle" x1="0" x2="1" y1="0" y2="0"><stop stopColor="#a5160b" /><stop offset="1" stopColor="#ff5a3c" /></linearGradient>
          <linearGradient id="desk-hood" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#40454d" /><stop offset=".16" stopColor="#22262b" /><stop offset="1" stopColor="#15171a" /></linearGradient>
          <linearGradient id="desk-glass" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#fff" stopOpacity=".1" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        </defs>
        <path d="M0 452V176C8 88 86 62 168 56C214 14 270 2 330 2H830C890 2 946 14 992 56C1074 62 1152 88 1160 176V452Z" fill="url(#desk-hood)" />
        <path d="M14 180C22 100 92 76 174 69C220 30 272 15 330 15H830C888 15 940 30 986 69C1068 76 1138 100 1146 180" fill="none" opacity=".6" stroke="#8b929c" strokeDasharray="7 5" strokeWidth={1.5} />
        <path d="M26 364V190C32 112 98 90 180 83C226 42 274 28 330 28H830C886 28 934 42 980 83C1062 90 1128 112 1134 190V364C1134 376 1126 384 1114 384H46C34 384 26 376 26 364Z" fill="#050608" stroke="#000" strokeWidth={3} />
        <SmallGauge cx={104} labels={[c.empty, "", c.full]} low={0.15} name={c.fuel} saves={saves} value={art.available > 0 ? 1 - art.spent.usd / art.available : 0} />
        <BigGauge cx={340} labels={daily.labels} name={times(c.perDay, daily.unit)} reading={money.fmtUsd(perDay)} red={local(allowed) / daily.max} saves={saves} value={local(perDay) / daily.max} />
        <BigGauge cx={820} labels={total.labels} name={times(c.spent, total.unit)} reading={art.spent.amount} red={local(art.available) / total.max} saves={saves} value={local(art.spent.usd) / total.max} />
        <SmallGauge cx={1056} labels={["1", String(Math.ceil(days.length / 2)), String(days.length)]} name={c.date} saves={saves} value={Math.max(0, daysPassed - 1) / (days.length - 1)} />
        <rect fill="#0c1116" height={226} rx={10} stroke="#2c333b" strokeWidth={1.5} width={154} x={503} y={96} /><path d="M516 236H644" stroke="#39424c" />
        {isCurrentMonth
          ? <T fill={onTrack ? "#7fe0a4" : "#ff7a66"} max={142} shrink size={15} x={580} y={264}>{onTrack ? c.onTrack : c.tooFast}</T>
          : <T fill="#c3cad3" max={142} shrink size={15} x={580} y={264}>{art.monthName}</T>}
        <T fill="#c3cad3" max={142} shrink size={15} x={580} y={290}>{c.dailyMax(money.fmtUsd(allowed))}</T>
        <path d="M26 190C32 112 98 90 180 83C226 42 274 28 330 28H830C886 28 934 42 980 83C1062 90 1128 112 1134 190C900 120 260 120 26 190Z" fill="url(#desk-glass)" pointerEvents="none" />
        {list.map((category, i) => {
          const x = start + i * width;
          const on = art.filter === category.id;
          return (
            <CategoryHit art={art} category={category} key={category.id}>
              <rect fill={on ? category.ink : "#0b0d10"} height={52} rx={7} width={width - 6} x={x + 3} y={392} />
              <category.Icon aria-hidden="true" color={on ? "#fff" : `color-mix(in srgb, ${category.ink} 62%, #fff)`} height={24} style={{ filter: `drop-shadow(0 0 4px ${category.ink})` }} width={24} x={x + 12} y={406} />
              <T anchor="start" max={width - 50} size={16} x={x + 43} y={414}>{category.label}</T>
              <T anchor="start" fill="#dfe4ea" max={width - 50} shrink size={16} weight={500} x={x + 43} y={434}>{category.amount}</T>
            </CategoryHit>
          );
        })}
      </svg>
      <div className="desk-cluster__display">
        <span>{art.left.label} {art.currencySelect}</span>
        <b style={{ fontSize: `${Math.min(2.7, 22 / art.left.amount.length)}cqw` }}>{art.left.amount}</b>
        <span>{art.left.basis}</span>
      </div>
    </section>
  );
}

/** Spending by category, as the spokes of a wheel. */
export function SpendingWheel({ art }: { art: DeskArt }) {
  if (!art.spent.usd) return null;
  let angle = -Math.PI / 2;
  return (
    <section aria-label={art.c.where} className="desk-wheel">
      <svg viewBox="0 0 200 200">
        <circle cx={100} cy={100} fill="#15171a" r={93} /><circle cx={100} cy={100} fill="none" r={95} stroke="#2c3036" strokeDasharray="5 3" strokeWidth={7} />
        <circle cx={100} cy={100} fill="#0a0b0d" r={78} stroke="#c9ced6" strokeWidth={5} />
        {art.categories.map((category) => {
          const width = Math.min(category.usd / art.spent.usd, 0.9999) * 2 * Math.PI;
          const gap = width > 0.08 ? 0.03 : 0;
          const from = angle;
          angle += width;
          return <CategoryHit art={art} category={category} dim key={category.id}><path d={wedge(100, 100, from + gap, from + width - gap, 30, 73)} fill={category.ink} /></CategoryHit>;
        })}
        <circle cx={100} cy={100} fill="#c9ced6" r={26} /><circle cx={100} cy={100} fill="#23272d" r={19} />
        {[0, 1, 2, 3, 4].map((i) => { const [x, y] = coords(polar(100, 100, i * 1.2566 - 1.57, 11)); return <circle cx={x} cy={y} fill="#c9ced6" key={i} r={2.6} />; })}
      </svg>
      <ul>
        {art.categories.map((category) => <li key={category.id}><i style={{ background: category.ink }} /><span>{category.label}</span><b>{Math.round(category.usd / art.spent.usd * 100)}%</b></li>)}
      </ul>
    </section>
  );
}
