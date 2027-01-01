"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowUpRight } from "lucide-react";
import type { CryptoTopic, NewsItem } from "@/lib/market/news";
import type { EnrichedHolding, Locale } from "@/lib/types";

type Copy = {
  all: string; allTitle: string; crypto: string; cryptoTitle: string; title: (name: string) => string; range: string;
  noSource: (name: string) => string; more: string; loading: string; empty: string; none: string; failed: string;
  topics: Record<CryptoTopic, string>;
};
const copy: Record<Locale, Copy> = {
  en: {
    all: "All", allTitle: "News on your holdings", crypto: "Crypto", cryptoTitle: "Major crypto news", title: (name) => `${name} news`, range: "News range",
    noSource: (name) => `No news source covers ${name} yet, so this shows everything.`, more: "Show more", loading: "Loading news…",
    empty: "Add US stocks or crypto to see news here.", none: "Nothing notable in the past few days.", failed: "News is unavailable right now.",
    topics: { policy: "Policy", institution: "Institutions", market: "Headline" },
  },
  zh: {
    all: "全部", allTitle: "持股與加密貨幣新聞", crypto: "加密貨幣", cryptoTitle: "加密貨幣重要新聞", title: (name) => `${name} 新聞`, range: "新聞範圍",
    noSource: (name) => `${name}目前沒有新聞來源，先顯示全部`, more: "顯示更多", loading: "正在載入新聞…",
    empty: "新增美股或加密貨幣後，這裡會顯示相關新聞。", none: "最近幾天沒有重要新聞。", failed: "目前無法取得新聞。",
    topics: { policy: "政策", institution: "機構", market: "頭條" },
  },
  ja: {
    all: "すべて", allTitle: "保有資産のニュース", crypto: "暗号資産", cryptoTitle: "暗号資産の重要ニュース", title: (name) => `${name} のニュース`, range: "ニュースの範囲",
    noSource: (name) => `${name} のニュース提供元がないため、すべて表示しています`, more: "さらに表示", loading: "ニュースを読み込み中…",
    empty: "米国株または暗号資産を追加すると、ここにニュースが表示されます。", none: "ここ数日、重要なニュースはありません。", failed: "現在ニュースを取得できません。",
    topics: { policy: "政策", institution: "機関", market: "注目" },
  },
  ko: {
    all: "전체", allTitle: "보유 자산 뉴스", crypto: "암호화폐", cryptoTitle: "암호화폐 주요 뉴스", title: (name) => `${name} 뉴스`, range: "뉴스 범위",
    noSource: (name) => `${name} 뉴스 제공처가 없어 전체를 표시합니다`, more: "더 보기", loading: "뉴스를 불러오는 중…",
    empty: "미국 주식이나 암호화폐를 추가하면 여기에 뉴스가 표시됩니다.", none: "최근 며칠 동안 주요 뉴스가 없습니다.", failed: "지금은 뉴스를 불러올 수 없습니다.",
    topics: { policy: "정책", institution: "기관", market: "헤드라인" },
  },
  es: {
    all: "Todas", allTitle: "Noticias de tus activos", crypto: "Cripto", cryptoTitle: "Noticias cripto importantes", title: (name) => `Noticias de ${name}`, range: "Alcance de las noticias",
    noSource: (name) => `Aún no hay fuente de noticias para ${name}; se muestran todas`, more: "Ver más", loading: "Cargando noticias…",
    empty: "Añade acciones de EE. UU. o criptomonedas para ver noticias aquí.", none: "Nada destacable en los últimos días.", failed: "Las noticias no están disponibles ahora.",
    topics: { policy: "Regulación", institution: "Instituciones", market: "Titular" },
  },
};

const PAGE = 6;

/** Follows the card picked in the wallet. Coins share one list, because the crypto feed is not split by coin. */
export function HoldingsNews({ holdings, locale, selected }: { holdings: EnrichedHolding[]; locale: Locale; selected: EnrichedHolding }) {
  const c = copy[locale];
  const stocks = useMemo(
    () => holdings
      .filter((holding) => holding.asset_type === "us_stock")
      .sort((a, b) => b.valueUsd - a.valueUsd)
      .map((holding) => ({ symbol: holding.symbol.toUpperCase(), name: holding.name })),
    [holdings],
  );
  const crypto = holdings.some((holding) => holding.asset_type === "crypto");
  const signature = [...stocks.map((stock) => stock.symbol).sort(), ...(crypto ? ["+crypto"] : [])].join(",");

  const [state, setState] = useState<{ signature: string; items: NewsItem[] | null } | null>(null);
  // Remembers which card the reader widened to "All" or paged through; picking another card starts over.
  const [view, setView] = useState({ id: selected.id, all: false, limit: PAGE });
  const { all: showAll, limit } = view.id === selected.id ? view : { all: false, limit: PAGE };

  useEffect(() => {
    if (!signature) return;
    let cancelled = false;
    fetch("/api/market/news", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stocks, crypto }),
    })
      .then((response) => response.ok ? response.json() as Promise<{ items: NewsItem[] }> : Promise.reject(new Error(String(response.status))))
      .then(({ items }) => { if (!cancelled) setState({ signature, items }); })
      .catch(() => { if (!cancelled) setState({ signature, items: null }); });
    return () => { cancelled = true; };
    // `signature` changes exactly when the set of symbols does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const isCrypto = selected.asset_type === "crypto";
  const covered = isCrypto || selected.asset_type === "us_stock";
  const all = showAll || !covered;
  const own = isCrypto ? c.crypto : selected.symbol.toUpperCase();
  const current = state?.signature === signature ? state : null;
  const visible = (current?.items ?? []).filter((item) => all || (isCrypto ? item.topic : item.symbol === selected.symbol.toUpperCase()));
  const status = !signature ? c.empty : !current ? c.loading : !current.items ? c.failed : !visible.length ? c.none : null;
  const time = new Intl.RelativeTimeFormat(locale === "zh" ? "zh-TW" : locale, { numeric: "auto" });

  return (
    <section className="border-t border-line px-2 pt-5">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-ink">{all ? c.allTitle : isCrypto ? c.cryptoTitle : c.title(selected.name)}</h3>
        {covered ? (
          <div aria-label={c.range} className="flex gap-1 rounded-full border border-line bg-[var(--surface-muted)] p-1" role="group">
            {[false, true].map((value) => (
              <button
                aria-pressed={all === value}
                className={clsx("focus-ring min-h-9 rounded-full px-4 text-sm font-semibold transition", all === value ? "bg-[var(--surface-raised)] text-ink shadow-sm" : "text-titanium hover:text-ink")}
                key={String(value)}
                onClick={() => setView({ id: selected.id, all: value, limit: PAGE })}
                type="button"
              >
                {value ? c.all : own}
              </button>
            ))}
          </div>
        ) : signature && <p className="text-sm text-titanium">{c.noSource(selected.name)}</p>}
      </div>

      {status ? (
        <p className="mt-3 border-t border-line pt-4 text-sm text-titanium">{status}</p>
      ) : (
        <ul className="mt-3 grid grid-cols-1 gap-x-9 md:grid-cols-2 xl:grid-cols-3">
          {visible.slice(0, limit).map((item) => (
            <li className="border-t border-line" key={`${item.symbol}-${item.id}`}>
              <a className="focus-ring group block h-full rounded-lg py-3.5" href={item.url} rel="noopener noreferrer" target="_blank">
                <span className="block text-xs text-titanium">
                  <b className="font-semibold text-ink">{item.topic ? c.topics[item.topic] : item.symbol}</b> · {item.source} · {relative(time, item.datetime)}
                </span>
                <span className="mt-1 block text-[15px] font-medium leading-[1.45] text-ink group-hover:underline group-hover:underline-offset-4">
                  {item.headline}
                  <ArrowUpRight aria-hidden="true" className="ml-1 inline text-titanium" size={14} />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {!status && visible.length > limit && (
        <button className="focus-ring mt-2 min-h-11 w-full rounded-xl text-sm font-semibold text-[var(--accent)]" type="button" onClick={() => setView({ id: selected.id, all: showAll, limit: limit + PAGE })}>
          {c.more}
        </button>
      )}
    </section>
  );
}

function relative(format: Intl.RelativeTimeFormat, unixSeconds: number) {
  const minutes = Math.round((unixSeconds * 1000 - Date.now()) / 60000);
  if (minutes > -60) return format.format(minutes, "minute");
  if (minutes > -60 * 24) return format.format(Math.round(minutes / 60), "hour");
  return format.format(Math.round(minutes / 1440), "day");
}
