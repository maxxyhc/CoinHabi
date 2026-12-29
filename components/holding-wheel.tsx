"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import clsx from "clsx";
import { cardColor } from "@/components/card-wallet";
import { HoldingFacts } from "@/components/holding-facts";
import { InvestmentTransactionRows } from "@/components/investment-ledger";
import { useMoney } from "@/components/money-context";
import { formatPercent } from "@/lib/calculations";
import { tapLight } from "@/lib/haptics";
import { tx } from "@/lib/i18n";
import type { AssetType, EnrichedHolding, InvestmentTransaction, Locale } from "@/lib/types";

const RADIUS = 170;
const STEP_DEGREES = 45;
const STEP_PIXELS = 115;
/** With one or two holdings the wheel has ends; otherwise it turns forever. */
const MIN_ENDLESS = 3;
/** Five coins fit in view. With fewer, the outer two would repeat a holding, so they fade out. */
const VISIBLE = 5;
/** Slots mounted on each side. Past two they are out of sight, ready to turn into view. */
const SLOTS = 4;
const MAX_FLICK = 2;

const copy: Record<Locale, { wheel: string; hint: string; share: string; today: string; trades: string; noTrades: string }> = {
  en: { wheel: "Holdings wheel", hint: "Swipe to turn", share: "Share", today: "Today", trades: "Trades", noTrades: "No trades recorded yet" },
  es: { wheel: "Rueda de activos", hint: "Desliza para girar", share: "Peso", today: "Hoy", trades: "Operaciones", noTrades: "Aún no hay operaciones" },
  ja: { wheel: "保有資産ホイール", hint: "左右にスワイプして回す", share: "構成比", today: "今日", trades: "取引履歴", noTrades: "取引履歴はまだありません" },
  ko: { wheel: "보유 자산 휠", hint: "좌우로 밀어 돌리기", share: "비중", today: "오늘", trades: "거래 내역", noTrades: "아직 거래 내역이 없어요" },
  zh: { wheel: "持倉轉盤", hint: "左右滑動來轉", share: "佔比", today: "今天", trades: "交易紀錄", noTrades: "還沒有交易紀錄" },
};

const wrap = (value: number, count: number) => ((value % count) + count) % count;

export function HoldingWheel({
  groups,
  holdings,
  locale,
  renderActions,
  transactions,
}: {
  groups: Array<{ label: string; type: AssetType }>;
  holdings: EnrichedHolding[];
  locale: Locale;
  renderActions: (holding: EnrichedHolding) => ReactNode;
  transactions?: InvestmentTransaction[];
}) {
  const money = useMoney();
  const c = copy[locale];
  const [filter, setFilter] = useState<AssetType | "all">("all");
  const total = holdings.reduce((sum, holding) => sum + holding.valueUsd, 0);
  const types = groups
    .map((group) => {
      const own = holdings.filter((holding) => holding.asset_type === group.type);
      return { ...group, count: own.length, value: own.reduce((sum, holding) => sum + holding.valueUsd, 0) };
    })
    .filter((group) => group.count > 0);
  // Falls back to everything when the last holding of the chosen type is removed.
  const activeFilter = types.some((type) => type.type === filter) ? filter : "all";
  const items = holdings
    .filter((holding) => activeFilter === "all" || holding.asset_type === activeFilter)
    .sort((a, b) => b.valueUsd - a.valueUsd);
  const count = items.length;
  const endless = count >= MIN_ENDLESS;

  const [position, setPosition] = useState(0);
  const [currentId, setCurrentId] = useState(items[0]?.id);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ from: number; lastTime: number; lastX: number; speed: number; startX: number } | null>(null);
  const moved = useRef(false);

  if (count === 0) {
    return <p className="py-10 text-center text-sm text-titanium">{tx(locale, "No holdings yet.")}</p>;
  }

  // New prices can reorder the list, so follow the selected holding instead of its place.
  if (items[wrap(Math.round(position), count)].id !== currentId) {
    const next = Math.max(0, items.findIndex((holding) => holding.id === currentId));
    setPosition(next);
    setCurrentId(items[next].id);
  }

  const center = Math.round(position);
  const current = items[wrap(center, count)];
  const day = current.quote?.dayChangePercent;
  const trades = transactions?.filter((transaction) =>
    transaction.holding_id
      ? transaction.holding_id === current.id
      : transaction.asset_type === current.asset_type && transaction.symbol === current.symbol,
  );

  function moveTo(next: number) {
    const id = items[wrap(Math.round(next), count)].id;
    if (id !== currentId) tapLight();
    setPosition(next);
    setCurrentId(id);
  }

  const limit = (value: number, slack = 0) => (endless ? value : Math.min(count - 1 + slack, Math.max(-slack, value)));

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    moved.current = false;
    drag.current = { from: position, lastTime: event.timeStamp, lastX: event.clientX, speed: 0, startX: event.clientX };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || !event.isPrimary) return;
    const distance = event.clientX - start.startX;
    if (!moved.current) {
      if (Math.abs(distance) < 6) return;
      moved.current = true;
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    start.speed = (event.clientX - start.lastX) / Math.max(1, event.timeStamp - start.lastTime);
    start.lastX = event.clientX;
    start.lastTime = event.timeStamp;
    moveTo(limit(start.from - distance / STEP_PIXELS, 0.35));
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || !event.isPrimary) return;
    drag.current = null;
    if (!moved.current) return;
    setDragging(false);
    // A finger that paused before lifting is placing the wheel, not flicking it.
    const flick = event.type === "pointerup" && event.timeStamp - start.lastTime < 80 ? (-start.speed * 160) / STEP_PIXELS : 0;
    moveTo(limit(Math.round(position + Math.min(MAX_FLICK, Math.max(-MAX_FLICK, flick)))));
  }

  const slots = Array.from({ length: SLOTS * 2 + 1 }, (_, index) => center - SLOTS + index)
    .filter((slot) => endless || (slot >= 0 && slot < count));

  return (
    <div className="space-y-4">
      {types.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          {[{ count: holdings.length, label: tx(locale, "All"), type: "all" as const }, ...types].map((chip) => (
            <button
              aria-pressed={activeFilter === chip.type}
              className={clsx(
                "focus-ring min-h-11 shrink-0 rounded-full border px-4 text-[13px] font-semibold transition",
                activeFilter === chip.type
                  ? "border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)]"
                  : "border-line bg-[var(--surface-muted)] text-titanium",
              )}
              key={chip.type}
              onClick={() => {
                tapLight();
                setFilter(chip.type);
              }}
              type="button"
            >
              {chip.label} {chip.count}
            </button>
          ))}
        </div>
      )}

      <div
        aria-label={c.wheel}
        className={clsx("holding-wheel", dragging && "is-dragging")}
        onPointerCancel={onPointerEnd}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        role="group"
      >
        {slots.map((slot) => {
          const holding = items[wrap(slot, count)];
          const offset = slot - position;
          const angle = offset * STEP_DEGREES;
          const scale = 1 + 0.3 * Math.max(0, 1 - Math.abs(offset));
          const label = holding.symbol.replace(/\..*$/, "").slice(0, 6);
          const reachable = Math.abs(slot - center) <= (count < VISIBLE ? 1 : 2);
          return (
            <button
              aria-hidden={!reachable}
              aria-label={holding.name}
              aria-pressed={slot === center}
              className={clsx("holding-wheel__coin", label.length > 4 ? "text-[11px]" : "text-sm")}
              key={slot}
              onClick={(event) => {
                // Lifting the finger after a turn also ends in a click; keyboard clicks have no detail.
                if (moved.current && event.detail > 0) return;
                moveTo(slot);
              }}
              style={{
                background: cardColor(holding.asset_type),
                opacity: count < VISIBLE ? Math.min(1, Math.max(0, 2 - Math.abs(offset))) : 1,
                pointerEvents: reachable ? undefined : "none",
                transform: `rotate(${angle}deg) translateY(${-RADIUS}px) rotate(${-angle}deg) scale(${scale})`,
              }}
              tabIndex={reachable ? 0 : -1}
              type="button"
            >
              {label}
            </button>
          );
        })}
        <div className="pointer-events-none absolute inset-x-[88px] top-[140px] text-center">
          <p className="truncate text-sm text-titanium">{current.name}</p>
          <p className="mt-0.5 truncate text-[1.75rem] font-semibold leading-tight tracking-[-0.04em] text-ink">{money.fmtUsd(current.valueUsd)}</p>
          {typeof day === "number" && (
            <p className={clsx("mt-0.5 text-sm font-semibold", day >= 0 ? "text-mint" : "text-rose")}>{c.today} {formatPercent(day)}</p>
          )}
          <p className="mt-0.5 text-xs text-titanium">{c.share} {current.allocationPercent.toFixed(1)}%</p>
        </div>
      </div>
      {count > 1 && <p className="!mt-1 text-center text-xs text-titanium">{c.hint} · {wrap(center, count) + 1} / {count}</p>}

      <section className="rounded-[22px] border border-line bg-[var(--surface-raised)] p-4 shadow-[var(--shadow-soft)]">
        <HoldingFacts holding={current} locale={locale} />
        {trades && (
          <div className="mt-4 border-t border-line pt-3">
            <h2 className="text-sm font-semibold text-ink">{c.trades}</h2>
            {trades.length
              ? <InvestmentTransactionRows locale={locale} transactions={trades} />
              : <p className="mt-2 text-sm text-titanium">{c.noTrades}</p>}
          </div>
        )}
        {renderActions(current)}
      </section>

      {types.length > 1 && (
        <dl className="grid grid-cols-3 gap-x-2 gap-y-3 px-1">
          {types.map((type) => (
            <div className="min-w-0" key={type.type}>
              <dt className="flex items-center gap-1.5 text-xs text-titanium">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: cardColor(type.type) }} />
                <span className="truncate">{type.label}</span>
              </dt>
              <dd className="mt-0.5 truncate text-[15px] font-semibold text-ink">{money.fmtUsd(type.value)}</dd>
              <dd className="text-xs text-titanium">{total ? ((type.value / total) * 100).toFixed(1) : "0.0"}%</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
