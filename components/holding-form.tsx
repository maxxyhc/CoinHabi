"use client";

import clsx from "clsx";
import { Bitcoin, ChevronDown, LineChart, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { GainCalculationModeSelector } from "@/components/gain-calculation-mode-selector";
import { StockSymbolSearch } from "@/components/stock-symbol-search";
import { getHoldingUnits } from "@/lib/calculations";
import { getDictionary, tx } from "@/lib/i18n";
import { supportedCurrencies } from "@/lib/types";
import type { CryptoSearchResult, Currency, EnrichedHolding, HoldingInput, Locale } from "@/lib/types";

const copy = {
  en: { change: "Change", forgotCost: "I don't know my cost", costUnknown: "Not recorded", total: "Total cost", more: "More settings", fees: "Fees", noFees: "No extra fees", brokerPrice: "Broker break-even", unconfirmed: "Unconfirmed", shares: "shares", pick: "Pick an asset to start", saving: "Saving…", balance: "Balance" },
  zh: { change: "更換", forgotCost: "我不記得買入成本", costUnknown: "未記錄", total: "投入成本", more: "更多設定", fees: "手續費", noFees: "無額外費用", brokerPrice: "依券商兩平價", unconfirmed: "未確認", shares: "股", pick: "先選一個標的", saving: "儲存中…", balance: "餘額" },
  ja: { change: "変更", forgotCost: "取得単価がわからない", costUnknown: "未記録", total: "投資額", more: "詳細設定", fees: "手数料", noFees: "追加手数料なし", brokerPrice: "証券会社の損益分岐点", unconfirmed: "未確認", shares: "株", pick: "銘柄を選んでください", saving: "保存中…", balance: "残高" },
  ko: { change: "변경", forgotCost: "매입가를 모르겠어요", costUnknown: "기록 없음", total: "투자 원금", more: "추가 설정", fees: "수수료", noFees: "추가 수수료 없음", brokerPrice: "증권사 손익분기", unconfirmed: "미확인", shares: "주", pick: "먼저 종목을 선택하세요", saving: "저장 중…", balance: "잔액" },
  es: { change: "Cambiar", forgotCost: "No recuerdo mi coste", costUnknown: "Sin registrar", total: "Coste total", more: "Más opciones", fees: "Comisiones", noFees: "Sin comisiones extra", brokerPrice: "Equilibrio del bróker", unconfirmed: "Sin confirmar", shares: "acciones", pick: "Elige primero un activo", saving: "Guardando…", balance: "Saldo" },
} satisfies Record<Locale, Record<string, string>>;

/** formatCurrency shortens large values to K/M, which hides typos while someone is entering a cost. */
function formatExact(value: number, currency: Currency) {
  const maximumFractionDigits = currency === "JPY" || currency === "KRW" ? 0 : value !== 0 && value < 1 ? 8 : 2;
  return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits }).format(value);
}

function cleanDecimal(value: string) {
  const normalized = value.replace(/,/g, "").trim();
  if (!/^\d*(?:\.\d*)?$/.test(normalized)) return null;
  return normalized.replace(/^0+(?=\d)/, "");
}

export function HoldingForm({
  cashOnly = false,
  editing,
  error,
  form,
  layout,
  locale,
  saving,
  walletHolding = null,
  onCancel,
  onSave,
  onUpdate,
}: {
  cashOnly?: boolean;
  editing: boolean;
  error?: string;
  form: HoldingInput;
  /** "page" puts the summary beside the fields; "sheet" pins it to the bottom of a mobile sheet. */
  layout: "page" | "sheet";
  locale: Locale;
  saving: boolean;
  /** Set when editing an on-chain asset: only its cost can be changed. */
  walletHolding?: EnrichedHolding | null;
  onCancel?: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => void;
  onUpdate: <K extends keyof HoldingInput>(key: K, value: HoldingInput[K]) => void;
}) {
  const t = getDictionary(locale);
  const c = copy[locale];
  const [changingSymbol, setChangingSymbol] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const isCash = cashOnly || form.asset_type === "cash";
  const isCrypto = form.asset_type === "crypto";
  const costKnown = form.cost_known !== false;
  const picked = Boolean(form.symbol) && !changingSymbol &&
    (editing || Boolean(form.market_data_id) || Boolean(form.market_code));
  // The break-even price is required in this mode, so its field must stay reachable.
  const showMore = moreOpen || form.gain_calculation_mode === "break_even";

  const quantity = Number(form.quantity) || 0;
  const units = getHoldingUnits({ asset_type: form.asset_type, quantity, lot_size: form.lot_size });
  const averageCost = Number(form.average_cost) || 0;
  const feeLabel = form.gain_calculation_mode === "break_even"
    ? c.brokerPrice
    : form.gain_calculation_mode === "estimated" ? c.unconfirmed : c.noFees;
  const submitLabel = saving
    ? c.saving
    : editing
      ? tx(locale, "Save changes")
      : cashOnly ? tx(locale, "Add cash account") : tx(locale, "Add holding");

  function clearListing() {
    onUpdate("market_data_id", null);
    onUpdate("market_code", null);
    onUpdate("exchange_code", null);
    onUpdate("lot_size", 1);
  }

  function selectAssetType(nextType: "stock" | "crypto") {
    if ((nextType === "crypto") === isCrypto) return;
    onUpdate("asset_type", nextType);
    onUpdate("symbol", "");
    onUpdate("name", "");
    clearListing();
    onUpdate("quote_currency", nextType === "crypto" ? "USD" : null);
    onUpdate("average_cost", "");
    onUpdate("cost_currency", "USD");
    setChangingSymbol(false);
  }

  function updateNumber(key: "quantity" | "average_cost" | "break_even_price", value: string) {
    const next = cleanDecimal(value);
    if (next !== null) onUpdate(key, next);
  }

  function changeCurrency(currency: Currency) {
    onUpdate("cost_currency", currency);
    if (isCash) {
      onUpdate("average_cost", "1");
      onUpdate("gain_calculation_mode", "average_cost");
      onUpdate("cost_known", true);
    }
  }

  const currencySelect = (
    <select
      aria-label={t.currency}
      className="money-field__currency"
      value={form.cost_currency}
      onChange={(event) => changeCurrency(event.target.value as Currency)}
    >
      {supportedCurrencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
    </select>
  );

  const total = isCash
    ? formatExact(quantity, form.cost_currency)
    : costKnown ? formatExact(units * averageCost, form.cost_currency) : c.costUnknown;

  const submitButton = (
    <button className="primary-button focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 font-semibold disabled:opacity-60" disabled={saving} type="submit">
      {saving && <LoaderCircle aria-hidden="true" className="animate-spin" size={17} />}
      {submitLabel}
    </button>
  );
  const errorMessage = submitted && error && !saving
    ? <p className="text-sm leading-5 text-rose" role="alert">{error}</p>
    : null;

  return (
    <form
      className={clsx(layout === "page" && "grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10")}
      onSubmit={(event) => {
        setSubmitted(true);
        onSave(event);
      }}
    >
      <div className="min-w-0 space-y-6">
        {!isCash && !walletHolding && (
          <div className="space-y-3">
            <div aria-label={t.type} className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-muted)] p-1" role="group">
              {([
                { type: "stock", label: t.stock, icon: LineChart },
                { type: "crypto", label: tx(locale, "Crypto"), icon: Bitcoin },
              ] as const).map((option) => {
                const active = (option.type === "crypto") === isCrypto;
                return (
                  <button
                    aria-pressed={active}
                    className={clsx(
                      "focus-ring flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors",
                      active ? "bg-[var(--accent-soft)] text-ink" : "text-titanium hover:text-ink",
                    )}
                    key={option.type}
                    onClick={() => selectAssetType(option.type)}
                    type="button"
                  >
                    <option.icon aria-hidden="true" className={active ? "text-[var(--accent)]" : undefined} size={17} />
                    {option.label}
                  </button>
                );
              })}
            </div>

            {picked ? (
              <HoldingIdentity
                action={
                  <button className="focus-ring min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-[var(--accent)]" onClick={() => setChangingSymbol(true)} type="button">
                    {c.change}
                  </button>
                }
                detail={[form.name !== form.symbol && form.name, form.exchange_code || form.market_code].filter(Boolean).join(" · ")}
                symbol={form.symbol}
              />
            ) : (
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-ink">{t.symbol}</span>
                {isCrypto ? (
                  <CryptoSearch
                    locale={locale}
                    value={form.symbol}
                    onChange={(value) => {
                      onUpdate("symbol", value);
                      onUpdate("market_data_id", null);
                    }}
                    onSelect={(coin) => {
                      onUpdate("symbol", coin.symbol);
                      onUpdate("name", coin.name);
                      onUpdate("market_data_id", coin.id);
                      setChangingSymbol(false);
                    }}
                  />
                ) : (
                  <StockSymbolSearch
                    locale={locale}
                    value={form.symbol}
                    onChange={(value) => {
                      onUpdate("symbol", value);
                      clearListing();
                      onUpdate("quote_currency", null);
                    }}
                    onSelect={(result) => {
                      onUpdate("asset_type", result.assetType);
                      onUpdate("symbol", result.symbol);
                      if (result.description) onUpdate("name", result.description);
                      onUpdate("market_data_id", null);
                      onUpdate("market_code", result.market);
                      onUpdate("exchange_code", result.exchange);
                      onUpdate("quote_currency", result.currency);
                      onUpdate("lot_size", result.lotSize);
                      onUpdate("cost_currency", result.currency);
                      setChangingSymbol(false);
                    }}
                  />
                )}
              </label>
            )}
          </div>
        )}

        {walletHolding && (
          <HoldingIdentity
            detail={[walletHolding.source_label, walletHolding.quantity.toLocaleString("en-US", { maximumFractionDigits: 8 })].filter(Boolean).join(" · ")}
            symbol={walletHolding.symbol}
          />
        )}

        {isCash ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-ink">{tx(locale, "Bank name")}</span>
              <input className="input-control focus-ring h-14 w-full px-4 text-ink" required value={form.name} onChange={(event) => onUpdate("name", event.target.value)} />
            </label>
            <div>
              <label className="mb-2 block text-sm font-medium text-ink" htmlFor="holding-balance">{tx(locale, "Cash balance")}</label>
              <div className="money-field">
                <input id="holding-balance" inputMode="decimal" placeholder="0" type="text" value={form.quantity} onChange={(event) => updateNumber("quantity", event.target.value)} />
                {currencySelect}
              </div>
            </div>
            <p className="text-xs leading-5 text-titanium sm:col-span-2">{tx(locale, "Cash balances use the selected currency and are converted using live FX rates.")}</p>
          </div>
        ) : (
          <div>
            <div className={clsx("grid gap-3", !walletHolding && "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]")}>
              {!walletHolding && (
                <div>
                  <label className="mb-2 block text-sm font-medium text-ink" htmlFor="holding-quantity">
                    {form.asset_type === "tw_stock" ? tx(locale, "Lots") : tx(locale, "Quantity")}
                  </label>
                  <div className="money-field">
                    <input id="holding-quantity" inputMode="decimal" placeholder="0" required type="text" value={form.quantity} onChange={(event) => updateNumber("quantity", event.target.value)} />
                  </div>
                </div>
              )}
              <div>
                <label className="mb-2 block text-sm font-medium text-ink" htmlFor="holding-cost">{tx(locale, "Average cost")}</label>
                <div className={clsx("money-field", !costKnown && "opacity-50")}>
                  <input disabled={!costKnown} id="holding-cost" inputMode="decimal" placeholder="0" required={costKnown} type="text" value={costKnown ? form.average_cost : ""} onChange={(event) => updateNumber("average_cost", event.target.value)} />
                  {currencySelect}
                </div>
              </div>
            </div>
            <label className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-titanium">
              <input checked={!costKnown} className="h-4 w-4" onChange={(event) => onUpdate("cost_known", !event.target.checked)} type="checkbox" />
              {c.forgotCost}
            </label>
          </div>
        )}

        {!isCash && (
          <div className="border-t border-line pt-2">
            <button
              aria-expanded={showMore}
              className="focus-ring flex min-h-12 w-full items-center gap-3 rounded-xl text-left text-sm"
              onClick={() => setMoreOpen(!showMore)}
              type="button"
            >
              <span className="font-medium text-ink">{c.more}</span>
              <span className="ml-auto truncate text-titanium">{c.fees} · {feeLabel}</span>
              <ChevronDown aria-hidden="true" className={clsx("shrink-0 text-titanium transition-transform duration-200", showMore && "rotate-180")} size={17} />
            </button>
            {showMore && (
              <div className="space-y-5 pb-1 pt-3">
                <GainCalculationModeSelector
                  locale={locale}
                  value={form.gain_calculation_mode}
                  onChange={(mode) => {
                    onUpdate("gain_calculation_mode", mode);
                    if (mode !== "break_even") onUpdate("break_even_price", "");
                    setMoreOpen(true);
                  }}
                />
                {form.gain_calculation_mode === "break_even" && (
                  <div>
                    <label className="mb-2 block text-sm font-medium text-ink" htmlFor="holding-break-even">{t.breakEvenPrice}</label>
                    <div className="money-field">
                      <input aria-describedby="holding-break-even-help" id="holding-break-even" inputMode="decimal" placeholder="0" required type="text" value={form.break_even_price} onChange={(event) => updateNumber("break_even_price", event.target.value)} />
                      <span className="shrink-0 pr-4 text-sm text-titanium">{form.cost_currency}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-titanium" id="holding-break-even-help">{t.breakEvenHelp}</p>
                  </div>
                )}
                {form.asset_type === "tw_stock" && form.gain_calculation_mode !== "break_even" && (
                  <p className="text-xs leading-5 text-titanium">{t.twStockBreakEvenSuggestion}</p>
                )}
                {!walletHolding && (
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-ink">{t.name}</span>
                    <input className="input-control focus-ring w-full px-4 text-ink" placeholder={form.symbol} value={form.name} onChange={(event) => onUpdate("name", event.target.value)} />
                  </label>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {layout === "page" ? (
        <aside className="flex flex-col border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          <p className={clsx("truncate text-lg font-semibold", form.symbol || isCash ? "text-ink" : "text-titanium")}>
            {isCash ? form.name || tx(locale, "Cash accounts") : form.symbol.toUpperCase() || c.pick}
          </p>
          {!isCash && (
            <dl className="mt-4 space-y-3 text-sm">
              <SummaryRow
                label={form.asset_type === "tw_stock" ? tx(locale, "Lots") : tx(locale, "Quantity")}
                value={form.asset_type === "tw_stock" ? `${quantity.toLocaleString("en-US")} (${units.toLocaleString("en-US")} ${c.shares})` : quantity.toLocaleString("en-US", { maximumFractionDigits: 8 })}
              />
              <SummaryRow label={tx(locale, "Average cost")} value={costKnown ? formatExact(averageCost, form.cost_currency) : c.costUnknown} />
              <SummaryRow label={c.fees} value={feeLabel} />
            </dl>
          )}
          <div className="mb-5 mt-5 border-t border-line pt-4">
            <p className="text-sm text-titanium">{isCash ? c.balance : c.total}</p>
            <p aria-live="polite" className="mt-1 break-words text-2xl font-semibold tracking-tight text-ink">{total}</p>
          </div>
          <div className="mt-auto space-y-3">
            {errorMessage}
            {submitButton}
            {onCancel && <button className="focus-ring min-h-11 w-full rounded-full text-sm font-medium text-titanium hover:text-ink" onClick={onCancel} type="button">{t.cancel}</button>}
          </div>
        </aside>
      ) : (
        <div className="sticky bottom-[calc(-1*max(1.25rem,env(safe-area-inset-bottom)))] z-10 -mx-4 mt-5 space-y-3 border-t border-line bg-[var(--surface-raised)] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="shrink-0 text-sm text-titanium">{isCash ? c.balance : c.total}</span>
            <span aria-live="polite" className="min-w-0 break-words text-right text-xl font-semibold text-ink">{total}</span>
          </div>
          {errorMessage}
          {submitButton}
        </div>
      )}
    </form>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-titanium">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-ink">{value}</dd>
    </div>
  );
}

function HoldingIdentity({ action, detail, symbol }: { action?: React.ReactNode; detail: string; symbol: string }) {
  const ticker = symbol.replace(/\..*$/, "").toUpperCase();
  return (
    <div className="holding-picked flex min-h-16 items-center gap-3">
      <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
        {ticker.slice(0, 2)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-semibold leading-6 text-ink">{symbol}</span>
        {detail && <span className="block truncate text-sm text-titanium">{detail}</span>}
      </span>
      {action}
    </div>
  );
}

function CryptoSearch({ value, locale, onChange, onSelect }: { value: string; locale: Locale; onChange: (value: string) => void; onSelect: (coin: CryptoSearchResult) => void }) {
  const [results, setResults] = useState<CryptoSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (value.trim().length < 2 || !open) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/market/crypto-search?q=${encodeURIComponent(value)}`, { signal: controller.signal });
        const data = (await response.json()) as { results?: CryptoSearchResult[] };
        setResults(data.results ?? []);
      } catch (searchError) {
        if (!(searchError instanceof DOMException && searchError.name === "AbortError")) setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, value]);

  return (
    <div className="relative">
      <input className="input-control focus-ring w-full px-4 text-ink" placeholder={tx(locale, "Search coin name or symbol")} value={value} onBlur={() => setOpen(false)} onFocus={() => setOpen(true)} onChange={(event) => { onChange(event.target.value); setOpen(true); }} required />
      {open && value.length >= 2 && (
        <div className="glass-panel apple-card-sm absolute z-20 mt-2 max-h-72 w-full overflow-y-auto p-1">
          {loading && <p className="px-3 py-3 text-sm text-titanium">{tx(locale, "Searching...")}</p>}
          {!loading && results.map((coin) => (
            <button key={coin.id} className="focus-ring flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-white/10" onMouseDown={(event) => event.preventDefault()} onClick={() => { onSelect(coin); setOpen(false); }} type="button">
              <span><span className="font-medium text-ink">{coin.name}</span><span className="ml-2 text-xs text-titanium">{coin.symbol}</span></span>
              <span className="text-xs text-titanium">{coin.marketCapRank ? `#${coin.marketCapRank}` : ""}</span>
            </button>
          ))}
          {!loading && !results.length && <p className="px-3 py-3 text-sm text-titanium">{tx(locale, "No coins found")}</p>}
        </div>
      )}
    </div>
  );
}
