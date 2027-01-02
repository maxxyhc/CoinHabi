"use client";

import clsx from "clsx";
import { Repeat2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { recordPlayers, type DeskCopy, type RecordPlayer } from "@/lib/ledger-desk-copy";
import { CategoryHit, Hit, T, polar, wedge, type DeskArt, type DeskCategory } from "@/components/ledger-desk-art";

const PAPER = "#f7efd9";
const DARK = "#2b2618";
const TURN = 2 * Math.PI;
// Spending starts past the needle, which then rests on the black part that is still unspent.
const FIRST_GROOVE = 0.78;

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

/** The whole disc is the month's money: coloured grooves are spent, black ones are left. */
function Spending({ art, cx, cy, inner, outer }: { art: DeskArt; cx: number; cy: number; inner: number; outer: number }) {
  const whole = Math.max(art.available, art.spent.usd);
  let angle = FIRST_GROOVE;
  return art.categories.map((category) => {
    const width = Math.min(category.usd / whole, 0.9999) * TURN;
    const from = angle;
    angle += width;
    const gap = width > 0.04 ? 0.012 : 0;
    const middle = from + width / 2;
    const radius = (inner + outer) / 2 + 6;
    const size = outer / 6.5;
    return (
      <CategoryHit art={art} category={category} dim key={category.id}>
        <path d={wedge(cx, cy, from + gap, from + width - gap, inner, outer)} fill={category.ink} />
        {width > 0.34 && <category.Icon aria-hidden="true" color="#fff" height={size} pointerEvents="none" width={size} x={cx + radius * Math.cos(middle) - size / 2} y={cy + radius * Math.sin(middle) - size / 2} />}
      </CategoryHit>
    );
  });
}

function Disc({ art, children, cx, cy, label = "#f3e4b5", inner, outer }: { art: DeskArt; children: React.ReactNode; cx: number; cy: number; label?: string; inner: number; outer: number }) {
  return (
    <g className={clsx(art.saves > 0 && "desk-spin")} key={art.saves}>
      <circle cx={cx} cy={cy} fill="#0c0d10" r={outer + 5} />
      <circle cx={cx} cy={cy} fill="#1b1c21" r={outer} />
      {children}
      <g fill="none" opacity={0.2} pointerEvents="none" stroke="#000">{range(9).map((i) => <circle cx={cx} cy={cy} key={i} r={inner + (i + 1) * (outer - inner) / 10} />)}</g>
      <path d={wedge(cx, cy, -1.5, -1.12, inner, outer)} fill="#fff" opacity={0.12} pointerEvents="none" />
      <circle cx={cx} cy={cy} fill={label} r={inner - 2} />
    </g>
  );
}

/** The needle moves inwards day by day, as on a real record. */
function Arm({ art, color = "#e3e7ec", cx, cy, inner, length, outer, x, y }: { art: DeskArt; color?: string; cx: number; cy: number; inner: number; length: number; outer: number; x: number; y: number }) {
  const progress = Math.max(0, art.daysPassed - 1) / (art.days.length - 1);
  const radius = outer - 6 - progress * (outer - inner - 12);
  const distance = Math.hypot(cx - x, cy - y);
  const angle = Math.atan2(cy - y, cx - x) - Math.acos(Math.max(-1, Math.min(1, (distance ** 2 + length ** 2 - radius ** 2) / (2 * distance * length))));
  const tipX = x + length * Math.cos(angle);
  const tipY = y + length * Math.sin(angle);
  const line = `M${x} ${y}L${tipX} ${tipY}`;
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} fill="#2b2e35" r={26} /><circle cx={x} cy={y} fill="#c9ced6" r={16} />
      <path d={line} opacity={0.3} stroke="#000" strokeWidth={8} transform="translate(3 5)" />
      <path d={line} stroke={color} strokeLinecap="round" strokeWidth={7} />
      <circle cx={tipX} cy={tipY} fill="#c3251d" r={10} stroke="#fff" strokeWidth={2} />
    </g>
  );
}

/** HTML over the drawing, because the currency is a real select. */
function Left({ art, basis = true, color = DARK, size, width, x, y }: { art: DeskArt; basis?: boolean; color?: string; size: number; width: number; x: number; y: number }) {
  // Long amounts get smaller rather than leave the label.
  const scale = Math.min(size, width * 1.46 / art.left.amount.length);
  return (
    <div className="desk-over" style={{ color, left: `${x / 8}%`, top: `${y / 4}%`, width: `${width / 8}%` }}>
      <span>{art.left.label} {art.currencySelect}</span>
      <b className={clsx("desk-hand", art.left.over && "is-over")} style={{ fontSize: `${scale / 17}em` }}>{art.left.amount}</b>
      {basis && <span>{art.left.basis}</span>}
    </div>
  );
}

function Walnut({ art }: { art: DeskArt }) {
  const list = art.categories.slice(0, 9);
  const row = Math.min(34, 262 / Math.max(1, list.length));
  return (
    <>
      <svg viewBox="0 0 800 400">
        <rect fill="#835329" height={400} rx={12} width={800} />
        {range(20).map((i) => <path d={`M${18 + i * 41} 0V400`} key={i} opacity={0.55} stroke={i % 3 ? "#75481f" : "#936238"} strokeWidth={3 + i % 4 * 3} />)}
        <path d="M0 386H800V388A12 12 0 0 1 788 400H12A12 12 0 0 1 0 388Z" fill="#5b3918" />
        <Disc art={art} cx={214} cy={204} inner={60} outer={156}><Spending art={art} cx={214} cy={204} inner={60} outer={152} /></Disc>
        <Arm art={art} cx={214} cy={204} inner={60} length={218} outer={152} x={392} y={56} />
        <rect fill="#000" height={334} opacity={0.25} rx={4} transform="translate(4 7)" width={308} x={462} y={30} />
        <rect fill={PAPER} height={334} rx={4} width={308} x={462} y={30} />
        <T anchor="start" fill={DARK} max={132} size={21} weight={700} x={480} y={62}>{art.c.record(art.monthName)}</T>
        <T anchor="end" fill={DARK} max={136} shrink size={18} x={752} y={62}>{`${art.c.spent} ${art.spent.amount}`}</T>
        <path d="M480 78H752" stroke="#b9b097" strokeDasharray="6 5" strokeWidth={2} />
        {list.map((category, i) => {
          const y = 90 + i * row;
          const on = art.filter === category.id;
          return (
            <CategoryHit art={art} category={category} key={category.id}>
              <rect fill={on ? category.ink : PAPER} height={row - 3} rx={5} width={288} x={472} y={y} />
              <circle cx={488} cy={y + row / 2 - 1.5} fill={on ? "#fff" : category.ink} r={6} />
              <T anchor="start" fill={on ? "#fff" : DARK} max={140} size={18} x={504} y={y + row / 2 + 5}>{category.label}</T>
              <T anchor="end" fill={on ? "#fff" : DARK} max={100} shrink size={18} x={750} y={y + row / 2 + 5}>{category.amount}</T>
            </CategoryHit>
          );
        })}
      </svg>
      <Left art={art} basis={false} size={25} width={118} x={214} y={204} />
    </>
  );
}

function Suitcase({ art }: { art: DeskArt }) {
  return (
    <>
      <svg viewBox="0 0 800 400">
        <rect fill="#27636b" height={400} rx={12} width={800} />
        <rect fill="#e9dcbd" height={372} rx={7} width={379} x={14} y={14} /><rect fill="#9f4636" height={372} rx={7} width={379} x={407} y={14} />
        <rect fill="none" height={386} opacity={0.6} rx={8} stroke="#f1e3bd" strokeDasharray="8 6" strokeWidth={1.5} width={786} x={7} y={7} />
        <g fill="#d2a93e"><rect height={52} rx={4} width={18} x={391} y={62} /><rect height={52} rx={4} width={18} x={391} y={286} /></g>
        <Disc art={art} cx={204} cy={212} inner={58} outer={148}><Spending art={art} cx={204} cy={212} inner={58} outer={144} /></Disc>
        <Arm art={art} color="#8d939c" cx={204} cy={212} inner={58} length={206} outer={144} x={358} y={54} />
        <circle cx={352} cy={350} fill="#27636b" r={15} /><path d="M352 350V338" stroke="#fff" strokeWidth={3} />
        {art.categories.slice(0, 9).map((category, i) => {
          const x = 424 + i % 3 * 120;
          const y = 30 + Math.floor(i / 3) * 117;
          const on = art.filter === category.id;
          return (
            <CategoryHit art={art} category={category} key={category.id}>
              {on && <><circle cx={x + 53} cy={y + 18} fill="#111" r={40} /><circle cx={x + 53} cy={y + 18} fill={category.ink} r={13} /></>}
              <rect fill={category.ink} height={on ? 82 : 104} rx={3} stroke={on ? "#ffe08a" : "#fff"} strokeOpacity={on ? 1 : 0.3} strokeWidth={on ? 4 : 2} width={106} x={x} y={y + (on ? 22 : 0)} />
              {!on && <category.Icon aria-hidden="true" color="#fff" height={30} width={30} x={x + 38} y={y + 14} />}
              <T max={96} size={18} x={x + 53} y={y + 68}>{category.label}</T>
              <T max={94} shrink size={18} x={x + 53} y={y + 92}>{category.amount}</T>
            </CategoryHit>
          );
        })}
      </svg>
      <Left art={art} basis={false} size={24} width={112} x={204} y={212} />
    </>
  );
}

function Gramophone({ art }: { art: DeskArt }) {
  const [cx, cy, outer, inner] = [292, 170, 236, 58];
  const whole = Math.max(art.available, art.spent.usd);
  let edge = outer;
  return (
    <>
      <svg viewBox="0 0 800 400">
        <rect fill="#35534c" height={400} rx={12} width={800} />
        {range(15).map((i) => <path d={`M${26 + i * 54} 0V330`} key={i} stroke="#3f6058" strokeWidth={14} />)}
        <path d="M0 326H800V388A12 12 0 0 1 788 400H12A12 12 0 0 1 0 388Z" fill="#a8763f" /><path d="M0 326H800" stroke="#c4925a" strokeWidth={5} />
        <ellipse cx={330} cy={384} fill="#000" opacity={0.3} rx={306} ry={9} />
        <g transform="translate(38 32) scale(.89)">
          <path d="M52 66H540L588 276H8Z" fill="#7d4c26" /><path d="M52 66H540L544 84H48Z" fill="#a06a39" />
          <rect fill="#5f3517" height={122} rx={6} width={592} x={2} y={274} /><rect fill="#9b6434" height={11} width={592} x={2} y={274} />
          <g transform={`translate(0 ${cy}) scale(1 .44)`}>
            <circle cx={cx} cy={18} fill="#000" opacity={0.4} r={outer + 4} /><circle cx={cx} cy={0} fill="#0c0d10" r={outer + 4} /><circle cx={cx} cy={0} fill="#1b1c21" r={outer} />
            {art.categories.map((category) => {
              const width = category.usd / whole * (outer - inner);
              const radius = Math.max(inner, edge - width / 2);
              edge -= width;
              return <CategoryHit art={art} category={category} dim key={category.id}><circle cx={cx} cy={0} fill="none" r={radius} stroke={category.ink} strokeWidth={Math.max(3, width - 1.5)} /></CategoryHit>;
            })}
            <g fill="none" opacity={0.25} pointerEvents="none" stroke="#000">{range(15).map((i) => <circle cx={cx} cy={0} key={i} r={inner + i * 12} />)}</g>
            <circle cx={cx} cy={0} fill="#b5382c" r={inner - 2} /><circle cx={cx} cy={0} fill="#f1e3bd" r={7} />
          </g>
          {art.categories.slice(0, 8).map((category, i) => {
            const x = 12 + i % 4 * 133;
            const y = 294 + Math.floor(i / 4) * 50;
            const on = art.filter === category.id;
            const color = on ? "#fff" : "#2b1c08";
            return (
              <CategoryHit art={art} category={category} key={category.id}>
                <rect fill={on ? category.ink : "#ecd28a"} height={43} rx={5} stroke="#8a6419" strokeWidth={2} width={128} x={x} y={y} />
                <rect fill={on ? "#fff" : category.ink} height={23} rx={2} width={9} x={x + 8} y={y + 10} />
                <T anchor="start" fill={color} max={48} size={16} x={x + 22} y={y + 28}>{category.label}</T>
                <T anchor="end" fill={color} max={52} shrink size={16} weight={700} x={x + 122} y={y + 28}>{category.amount}</T>
              </CategoryHit>
            );
          })}
          <g fill="none" pointerEvents="none">
            <path d="M630 386C560 352 566 236 640 214" stroke="#a97c1e" strokeWidth={30} /><path d="M630 386C560 352 566 236 640 214" stroke="#edc75d" strokeWidth={10} />
            <path d={`M588 300C520 262 470 236 ${cx + 112} ${cy + 30}`} stroke="#edc75d" strokeLinecap="round" strokeWidth={9} />
            <circle cx={cx + 112} cy={cy + 30} fill="#c3251d" r={10} stroke="#fff" strokeWidth={2} />
          </g>
          {range(12).map((i) => {
            const from = i * Math.PI / 6;
            const to = from + Math.PI / 6;
            return <path d={`M666 138L${polar(666, 138, from, 122)}Q${polar(666, 138, (from + to) / 2, 146)} ${polar(666, 138, to, 122)}Z`} fill={i % 2 ? "#d9a93a" : "#efcb68"} key={i} stroke="#9a7018" strokeWidth={2} />;
          })}
          <circle cx={666} cy={138} fill="#fff0c0" r={86} stroke="#a97c1e" strokeWidth={4} />
        </g>
      </svg>
      <Left art={art} color="#2b1c08" size={28} width={142} x={631} y={155} />
    </>
  );
}

function Decks({ art }: { art: DeskArt }) {
  const list = art.categories.slice(0, 9);
  const [cx, cy] = [614, 168];
  const most = Math.max(...art.days.map((day) => day.usd)) || 1;
  const used = art.spent.usd ? Math.min(1, art.spent.usd / Math.max(art.available, art.spent.usd)) : 0;
  const width = list.length ? (780 - (list.length - 1) * 6) / list.length : 0;
  const slice = TURN / art.days.length;
  return (
    <>
      <svg viewBox="0 0 800 400">
        <rect fill="#2a2e36" height={400} rx={12} width={800} /><rect fill="none" height={397} rx={11} stroke="#59606c" strokeWidth={3} width={797} x={1.5} y={1.5} />
        <Disc art={art} cx={186} cy={168} inner={46} label="#d2b15b" outer={128}><Spending art={art} cx={186} cy={168} inner={46} outer={125} /></Disc>
        <T fill="#211a08" max={82} shrink size={18} weight={700} x={186} y={174}>{art.c.where}</T>
        <Arm art={art} cx={186} cy={168} inner={46} length={140} outer={125} x={318} y={46} />
        <Disc art={art} cx={cx} cy={cy} inner={46} label="#5fc3b2" outer={128}>
          {art.days.map((day, i) => {
            const from = -Math.PI / 2 + i * slice;
            const middle = from + slice / 2;
            const on = day.key === art.selectedDate;
            return (
              <g key={day.key}>
                <Hit label={`${day.day} ${day.amount}`} onPress={() => art.onSelectDate(day.key)} pressed={on}>
                  <path d={wedge(cx, cy, from, from + slice, 46, 126)} fill={on ? "#4a4326" : "transparent"} />
                  {day.usd > 0 && <path d={wedge(cx, cy, from + 0.025, from + slice - 0.025, 48, 52 + day.usd / most * 58)} fill={on ? "#ffe08a" : day.today ? "#ff6a4d" : "#5fc3b2"} />}
                  {day.due && <circle cx={cx + 119 * Math.cos(middle)} cy={cy + 119 * Math.sin(middle)} fill="#ff5647" r={5} />}
                </Hit>
              </g>
            );
          })}
        </Disc>
        {art.days.filter(({ day }) => day === 1 || day % 5 === 0).map(({ day }) => {
          const middle = -Math.PI / 2 + (day - 0.5) * slice;
          return <T fill="#c4cad3" key={day} size={15} x={cx + 145 * Math.cos(middle)} y={cy + 145 * Math.sin(middle) + 5}>{String(day)}</T>;
        })}
        <T fill="#0c2521" max={82} shrink size={18} weight={700} x={cx} y={174}>{art.c.which}</T>
        <rect fill="#0d1a17" height={88} rx={8} stroke="#59606c" strokeWidth={2} width={120} x={340} y={92} />
        {[1 - used, used].map((share, side) => (
          <g key={side}>
            {range(10).map((i) => <rect fill={i < Math.round(share * 10) ? (side ? "#ff6a4d" : "#58d08a") : "#3c424d"} height={4.5} key={i} rx={1} width={44} x={352 + side * 52} y={250 - i * 6.5} />)}
            <T fill="#e3e7ec" max={50} shrink size={15} x={374 + side * 52} y={272}>{side ? art.c.spent : art.c.left}</T>
          </g>
        ))}
        <rect fill="#0b0c0f" height={6} rx={3} width={112} x={344} y={294} /><rect fill="#e3e7ec" height={30} rx={4} width={18} x={335 + used * 112} y={282} />
        <path d={`M${344 + used * 112} 286v22`} stroke="#c3251d" strokeWidth={3} />
        {list.map((category, i) => {
          const x = 10 + i * (width + 6);
          return (
            <CategoryHit art={art} category={category} key={category.id}>
              <rect fill={category.ink} height={60} rx={8} stroke={art.filter === category.id ? "#ffe08a" : "#111"} strokeWidth={art.filter === category.id ? 4 : 2} width={width} x={x} y={328} />
              <T max={width - 10} x={x + width / 2} y={352}>{category.label}</T>
              <T max={width - 12} shrink x={x + width / 2} y={376}>{category.amount}</T>
            </CategoryHit>
          );
        })}
      </svg>
      <Left art={art} basis={false} color="#9ff0c0" size={23} width={116} x={400} y={136} />
    </>
  );
}

function WallCd({ art }: { art: DeskArt }) {
  const shown = art.categories.find((category) => category.id === art.filter);
  const count = art.categories.reduce((sum, category) => sum + category.count, 0);
  const next: DeskCategory | undefined = art.categories[shown ? art.categories.indexOf(shown) + 1 : 0];
  return (
    <>
      <svg viewBox="0 0 800 400">
        <defs>
          <linearGradient id="desk-cd" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f4f7fa" /><stop offset=".35" stopColor="#b9c6d3" /><stop offset=".5" stopColor="#e9d9ee" /><stop offset=".65" stopColor="#b4dcd8" /><stop offset="1" stopColor="#eef1f4" /></linearGradient>
        </defs>
        <rect fill="#c8d3cf" height={400} rx={12} width={800} />
        <rect fill="#000" height={316} opacity={0.18} rx={34} width={316} x={88} y={30} /><rect fill="#fbfbf9" height={316} rx={34} width={316} x={80} y={18} />
        <g className={clsx(art.saves > 0 && "desk-spin")} key={art.saves}>
          <circle cx={238} cy={176} fill="url(#desk-cd)" r={140} stroke="#9aa7b3" />
          <Spending art={art} cx={238} cy={176} inner={62} outer={136} />
          <path d={wedge(238, 176, -1.5, -1.12, 62, 138)} fill="#fff" opacity={0.4} pointerEvents="none" />
          <circle cx={238} cy={176} fill="#fbfbf9" r={60} stroke="#c4ccd3" />
        </g>
        {art.categories.length > 0 && (
          <>
            <Hit className="desk-cord" label={art.c.pull} onPress={() => art.onFilter(next?.id ?? null)}>
              <rect fill="transparent" height={66} width={64} x={206} y={332} /><path d="M238 334V366" stroke="#5f6a70" strokeWidth={3} /><circle cx={238} cy={376} fill="#d2691e" r={12} />
            </Hit>
            <T anchor="start" fill="#26332f" max={500} x={264} y={382}>{art.c.pull}</T>
          </>
        )}
        {shown && <><rect fill={shown.ink} height={58} rx={10} width={58} x={440} y={58} /><shown.Icon aria-hidden="true" color="#fff" height={36} width={36} x={451} y={69} /></>}
        <T anchor="start" fill="#18231f" max={shown ? 276 : 340} size={shown ? 32 : 26} weight={700} x={shown ? 512 : 440} y={98}>{shown ? shown.label : art.c.monthSpent}</T>
        <T anchor="start" fill="#18231f" max={340} shrink size={58} weight={700} x={440} y={172}>{shown ? shown.amount : art.spent.amount}</T>
        <T anchor="start" fill="#33423d" max={340} shrink size={19} x={440} y={206}>{shown ? art.c.share(Math.round(shown.usd / art.spent.usd * 100), shown.count) : art.c.ofBudget(art.left.basis, count)}</T>
        {art.categories.slice(0, 10).map((category, i) => {
          const x = 440 + i % 5 * 70;
          const y = 238 + Math.floor(i / 5) * 68;
          const on = art.filter === category.id;
          return (
            <CategoryHit art={art} category={category} key={category.id}>
              <rect fill={on ? category.ink : "#fbfbf9"} height={60} rx={8} width={62} x={x} y={y} />
              <category.Icon aria-hidden="true" color={on ? "#fff" : category.ink} height={23} width={23} x={x + 19.5} y={y + 9.5} />
              <T fill={on ? "#fff" : "#26332f"} max={60} size={15} x={x + 31} y={y + 51}>{category.label}</T>
            </CategoryHit>
          );
        })}
      </svg>
      <Left art={art} basis={false} color="#18231f" size={25} width={118} x={238} y={176} />
    </>
  );
}

const players: Record<RecordPlayer, { Scene: (props: { art: DeskArt }) => React.ReactNode; button: [back: string, text: string, edge: string]; label: string }> = {
  walnut: { Scene: Walnut, button: ["#4a2c12", "#f7e3bd", "#c0935a"], label: "#f3e4b5" },
  suitcase: { Scene: Suitcase, button: ["#27636b", "#fff", "#d2a93e"], label: "#e06a4f" },
  gramophone: { Scene: Gramophone, button: ["#edc75d", "#3a2408", "#8f6714"], label: "#edc75d" },
  decks: { Scene: Decks, button: ["#12181b", "#9ff0c0", "#5fc3b2"], label: "#5fc3b2" },
  wallcd: { Scene: WallCd, button: ["#fbfbf9", "#26332f", "#9fb0aa"], label: "#fbfbf9" },
};

export function RecordPlayerScene({ art, player, onPlayer }: { art: DeskArt; player: RecordPlayer; onPlayer: (player: RecordPlayer) => void }) {
  const { Scene, button } = players[player];
  return (
    <section aria-label={art.c.players[player]} className="desk-player">
      <Scene art={art} />
      <PlayerSwap button={button} c={art.c} player={player} onPlayer={onPlayer} />
    </section>
  );
}

function PlayerSwap({ button: [back, text, edge], c, player, onPlayer }: { button: [string, string, string]; c: DeskCopy; player: RecordPlayer; onPlayer: (player: RecordPlayer) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={ref}>
      <button aria-expanded={open} aria-label={c.choosePlayer} className="focus-ring desk-swap" onClick={() => setOpen(!open)} style={{ background: back, borderColor: edge, color: text }} title={c.choosePlayer} type="button">
        {c.swap ?? <Repeat2 aria-hidden="true" size={16} />}
      </button>
      {open && (
        <div aria-label={c.choosePlayer} className="desk-swap__menu" role="group">
          {recordPlayers.map((item) => (
            <button aria-pressed={item === player} className="focus-ring" key={item} onClick={() => { onPlayer(item); setOpen(false); }} type="button">
              <span aria-hidden="true" className={clsx("desk-swap__disc", item === "wallcd" && "is-cd")} style={{ "--label": players[item].label } as React.CSSProperties} />
              {c.players[item]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
