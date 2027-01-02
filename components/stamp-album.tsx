"use client";

import { useMemo, useState } from "react";
import { quantityParts, quantityText, type QuantityPart } from "@/lib/quantity-parts";
import type { AssetType, EnrichedHolding, InvestmentTransaction, Locale } from "@/lib/types";

const copy: Record<Locale, { album: string; history: string; opening: string; none: string; wallet: string; older: (count: number) => string; next: string; first: string }> = {
  en: { album: "Quantities", history: "Trades", opening: "Opening", none: "No trades recorded yet", wallet: "Synced from your wallet", older: (count) => `${count} older in Holdings`, next: "Room for the next one", first: "Record your first holding" },
  es: { album: "Cantidades", history: "Operaciones", opening: "Inicial", none: "Aún no hay operaciones", wallet: "Sincronizado desde tu cartera", older: (count) => `${count} anteriores en Posiciones`, next: "Sitio para la próxima", first: "Registra tu primera posición" },
  ja: { album: "保有数量", history: "売買履歴", opening: "期首", none: "売買履歴はまだありません", wallet: "ウォレットから同期", older: (count) => `ほか ${count} 件は保有銘柄ページ`, next: "次の銘柄のために", first: "最初の銘柄を記録する" },
  ko: { album: "보유 수량", history: "매매 내역", opening: "기초", none: "아직 매매 내역이 없습니다", wallet: "지갑에서 동기화됨", older: (count) => `이전 ${count}건은 보유 페이지에서`, next: "다음 종목 자리", first: "첫 종목 기록하기" },
  zh: { album: "持有數量", history: "買賣紀錄", opening: "期初", none: "還沒有買賣紀錄", wallet: "由錢包自動同步", older: (count) => `還有 ${count} 筆，在持倉頁看`, next: "留給下一檔", first: "記下第一檔" },
};

const typeOrder: AssetType[] = ["tw_stock", "us_stock", "stock", "crypto"];
const historyLimit = 5;

/** One stamp per asset with the quantity as its face value. The latest purchase is postmarked; the back lists its trades. */
export function StampAlbum({ holdings, locale, transactions, onRecord }: {
  holdings: EnrichedHolding[];
  locale: Locale;
  /** Newest first, as loaded. */
  transactions: InvestmentTransaction[];
  onRecord: () => void;
}) {
  const c = copy[locale];
  const [flipped, setFlipped] = useState("");
  const stamps = useMemo(() => holdings
    .filter((holding) => holding.quantity > 0)
    .sort((a, b) => typeOrder.indexOf(a.asset_type) - typeOrder.indexOf(b.asset_type))
    .map((holding) => ({
      holding,
      trades: transactions.filter((trade) =>
        trade.symbol.toUpperCase() === holding.symbol.toUpperCase() &&
        (trade.asset_type === "crypto") === (holding.asset_type === "crypto")),
    })), [holdings, transactions]);
  const latest = transactions.find((trade) => trade.transaction_type === "buy" && stamps.some((stamp) => stamp.trades.includes(trade)));

  return (
    <div aria-label={c.album} className="stamp-album" role="group">
      {stamps.map(({ holding, trades }) => {
        const parts = quantityParts(holding.quantity, holding.asset_type, locale);
        const open = flipped === holding.id;
        const rows = trades.slice(0, historyLimit).map((trade) => ({
          id: trade.id,
          date: shortDate(trade.transaction_date),
          amount: `${trade.transaction_type === "buy" ? "+" : trade.transaction_type === "sell" ? "−" : `${c.opening} `}${quantityText(trade.quantity, trade.asset_type, locale)}`,
        }));
        const empty = holding.source_kind === "wallet" ? c.wallet : c.none;
        const label = `${holding.symbol} ${holding.name} ${quantityText(holding.quantity, holding.asset_type, locale)}`;
        return (
          <button
            aria-label={open ? `${label}. ${c.history}: ${rows.map((row) => `${row.date} ${row.amount}`).join(", ") || empty}` : label}
            aria-pressed={open}
            className={`stamp stamp--${holding.asset_type} focus-ring`}
            key={holding.id}
            onClick={() => setFlipped(open ? "" : holding.id)}
            type="button"
          >
            <span className="stamp__turn">
              <span className="stamp__face">
                <span className="stamp__print">
                  <Rosette symbol={holding.symbol} />
                  <span className="min-w-0">
                    <b className="block truncate text-[19px] font-semibold leading-6">{holding.symbol}</b>
                    {holding.name !== holding.symbol && <span className="block truncate text-[13px] leading-5">{holding.name}</span>}
                  </span>
                  <span className="stamp__value" style={{ fontSize: fitSize(parts) }}>
                    {parts.map((part) => <span key={part.unit}>{part.value}{part.unit && <small>{part.unit}</small>}</span>)}
                  </span>
                  {latest && trades.includes(latest) && <Postmark amount={`+${quantityText(latest.quantity, latest.asset_type, locale)}`} date={latest.transaction_date} />}
                </span>
              </span>
              <span className="stamp__face stamp__face--back">
                <b className="block truncate px-2 pb-1.5 pt-2 text-base font-semibold">{holding.symbol} {c.history}</b>
                {rows.map((row) => <span className="stamp__trade" key={row.id}><span>{row.date}</span><span className="text-right">{row.amount}</span></span>)}
                {!rows.length && <span className="stamp__trade">{empty}</span>}
                {trades.length > historyLimit && <span className="stamp__trade">{c.older(trades.length - historyLimit)}</span>}
              </span>
            </span>
          </button>
        );
      })}
      <button className="stamp-slot focus-ring" onClick={onRecord} type="button">{stamps.length ? c.next : c.first}</button>
    </div>
  );
}

function shortDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${year}/${Number(month)}/${Number(day)}`;
}

/** Largest size at which the longest line still fits the 178px print area. */
function fitSize(parts: QuantityPart[]) {
  const widths = parts.map(({ value, unit }) => value.length * 0.6 + (/[a-z]/i.test(unit) ? unit.length * 0.3 : unit.length * 0.52));
  return Math.min(42, Math.floor(174 / Math.max(...widths)));
}

/** Banknote-style rosette. Petals and twist come from the symbol, so each asset keeps its own pattern. */
function Rosette({ symbol }: { symbol: string }) {
  const paths = useMemo(() => {
    const seed = [...symbol].reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) % 9973, 7);
    const petals = 4 + seed % 12;
    const twist = (seed % 7 - 3) * 0.24;
    return Array.from({ length: 15 }, (_, ring) => Array.from({ length: 241 }, (_, step) => {
      const angle = step / 240 * Math.PI * 2;
      const radius = 12 + ring * 6.2
        + (3 + ring * 0.75) * Math.sin(petals * angle + ring * twist)
        + (1 + ring * 0.25) * Math.cos((petals + 4) * angle);
      return `${step ? "L" : "M"}${(110 + radius * Math.cos(angle)).toFixed(1)} ${(110 + radius * Math.sin(angle)).toFixed(1)}`;
    }).join(""));
  }, [symbol]);

  return (
    <svg aria-hidden="true" className="stamp__rosette" fill="none" stroke="currentColor" strokeWidth=".8" viewBox="0 0 220 220">
      {paths.map((path, ring) => <path d={path} key={ring} />)}
    </svg>
  );
}

function Postmark({ amount, date }: { amount: string; date: string }) {
  return (
    <svg aria-hidden="true" className="stamp__postmark" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 116 116">
      <circle cx="50" cy="58" r="37" />
      <circle cx="50" cy="58" r="30" strokeWidth="1.2" />
      <path d="M88 42q7-6 14 0t14 0M90 53q7-6 13 0t13 0M90 64q7-6 13 0t13 0M88 75q7-6 14 0t14 0" />
      <g fill="currentColor" fontWeight="700" stroke="none" textAnchor="middle">
        <text fontSize="13" x="50" y="55">{shortDate(date).slice(5)}</text>
        <text fontSize={Math.min(13, 84 / amount.length)} x="50" y="71">{amount}</text>
      </g>
    </svg>
  );
}
