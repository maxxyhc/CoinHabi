"use client";

import clsx from "clsx";
import { Check, ChevronDown, ChevronLeft, Delete, LoaderCircle, Search, WalletCards, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cardColor } from "@/components/card-wallet";
import { GainCalculationModeSelector } from "@/components/gain-calculation-mode-selector";
import { CryptoSearch, cleanDecimal, formatExact } from "@/components/holding-form";
import { fillFromHolding } from "@/components/holdings-record";
import { StockSymbolSearch } from "@/components/stock-symbol-search";
import { usePadKeys } from "@/components/use-pad-keys";
import { WalletTracker } from "@/components/wallet-tracker";
import { groupAmount, typeAmount, type AmountKey } from "@/lib/amount-keys";
import { getHoldingUnits } from "@/lib/calculations";
import { getDictionary, tx } from "@/lib/i18n";
import { findPosition, previewPurchase } from "@/lib/trade-preview";
import { supportedCurrencies } from "@/lib/types";
import type { Currency, EnrichedHolding, HoldingInput, Locale } from "@/lib/types";

type Copy = {
  find: string; pickFirst: string; quantity: string; lots: string; cost: string; lot: string; share: string; coin: string; shares: (count: string) => string;
  per: (unit: string) => string; forgot: string; noCost: string; needAsset: string; needQuantity: string; needCost: string; needBreakEven: string;
  fees: string; feeNames: Record<HoldingInput["gain_calculation_mode"], string>; done: string; back: string; saving: string; useTyped: (symbol: string) => string;
  wallet: string; walletHelp: string; after: (quantity: string, average: string) => string; added: (what: string) => string; again: string; close: string; erase: string; clear: string; times: string; failed: string;
};
const copy: Record<Locale, Copy> = {
  en: { find: "Find", pickFirst: "Pick an asset, then type the numbers", quantity: "How many?", lots: "How many lots? 0.05 is 50 shares", cost: "Average price you paid?", lot: "lots", share: "share", coin: "coin", shares: (count) => `${count} shares`, per: (unit) => `per ${unit}`, forgot: "Unknown", noCost: "Cost not recorded", needAsset: "Pick an asset", needQuantity: "Enter a quantity", needCost: "Enter a cost", needBreakEven: "Enter the break-even price", fees: "Fees", feeNames: { average_cost: "No extra fees", break_even: "Broker break-even", estimated: "Fees unconfirmed" }, done: "Done", back: "Back", saving: "Saving…", useTyped: (symbol) => `Use “${symbol}” as typed`, wallet: "Track a wallet address", walletHelp: "Crypto updates by itself", after: (quantity, average) => `Then you hold ${quantity}, average ${average}`, added: (what) => `${what} added to your holdings.`, again: "Add another", close: "Done", erase: "Delete last digit", clear: "Clear this number", times: "Times: go to cost", failed: "Not saved. Try again." },
  es: { find: "Buscar", pickFirst: "Elige un activo y escribe los números", quantity: "¿Cuántas?", lots: "¿Cuántos lotes? 0,05 son 50 acciones", cost: "¿Precio medio de compra?", lot: "lotes", share: "acción", coin: "moneda", shares: (count) => `${count} acciones`, per: (unit) => `por ${unit}`, forgot: "No sé", noCost: "Coste sin registrar", needAsset: "Elige un activo", needQuantity: "Escribe la cantidad", needCost: "Escribe el coste", needBreakEven: "Escribe el precio de equilibrio", fees: "Comisiones", feeNames: { average_cost: "Sin comisiones extra", break_even: "Equilibrio del bróker", estimated: "Sin confirmar" }, done: "Listo", back: "Volver", saving: "Guardando…", useTyped: (symbol) => `Usar «${symbol}» tal cual`, wallet: "Seguir una dirección", walletHelp: "Las criptos se actualizan solas", after: (quantity, average) => `Tendrás ${quantity}, media ${average}`, added: (what) => `${what} ya está en tus posiciones.`, again: "Añadir otra", close: "Listo", erase: "Borrar último dígito", clear: "Borrar este número", times: "Por: ir al coste", failed: "No se guardó. Inténtalo otra vez." },
  ja: { find: "探す", pickFirst: "銘柄を選んで数字を入力", quantity: "数量は？", lots: "何単元？ 50株は 0.05", cost: "平均取得単価は？", lot: "単元", share: "株", coin: "枚", shares: (count) => `${count}株`, per: (unit) => `1${unit}あたり`, forgot: "不明", noCost: "取得額は未記録", needAsset: "銘柄を選んでください", needQuantity: "数量を入力してください", needCost: "単価を入力してください", needBreakEven: "損益分岐点価格を入力", fees: "手数料", feeNames: { average_cost: "追加手数料なし", break_even: "証券会社の分岐点", estimated: "手数料未確認" }, done: "完了", back: "戻る", saving: "保存中…", useTyped: (symbol) => `「${symbol}」をそのまま使う`, wallet: "ウォレットアドレスを追跡", walletHelp: "暗号資産は自動更新", after: (quantity, average) => `追加後 ${quantity}、平均 ${average}`, added: (what) => `${what} を保有資産に追加しました。`, again: "続けて追加", close: "完了", erase: "1文字削除", clear: "この数字を消去", times: "掛ける：単価へ", failed: "保存できませんでした。もう一度お試しください。" },
  ko: { find: "찾기", pickFirst: "종목을 고르고 숫자를 입력하세요", quantity: "몇 개인가요?", lots: "몇 로트인가요? 0.05는 50주", cost: "평균 매입가는?", lot: "로트", share: "주", coin: "개", shares: (count) => `${count}주`, per: (unit) => `1${unit}당`, forgot: "모름", noCost: "매입가 기록 없음", needAsset: "종목을 고르세요", needQuantity: "수량을 입력하세요", needCost: "매입가를 입력하세요", needBreakEven: "손익분기 가격을 입력하세요", fees: "수수료", feeNames: { average_cost: "추가 수수료 없음", break_even: "증권사 손익분기", estimated: "수수료 미확인" }, done: "완료", back: "뒤로", saving: "저장 중…", useTyped: (symbol) => `‘${symbol}’ 그대로 사용`, wallet: "지갑 주소 추적", walletHelp: "암호화폐는 자동 업데이트", after: (quantity, average) => `추가 후 ${quantity}, 평균 ${average}`, added: (what) => `${what} 보유 자산에 추가했습니다.`, again: "하나 더 추가", close: "완료", erase: "한 자리 지우기", clear: "이 숫자 지우기", times: "곱하기: 매입가로", failed: "저장하지 못했습니다. 다시 시도하세요." },
  zh: { find: "找別檔", pickFirst: "先點一檔，再打數字", quantity: "持有多少？", lots: "幾張？零股 50 股打 0.05", cost: "平均買在多少錢？", lot: "張", share: "股", coin: "顆", shares: (count) => `${count} 股`, per: (unit) => `每${unit}`, forgot: "不記得", noCost: "成本未記錄", needAsset: "還沒選哪一檔", needQuantity: "還沒填數量", needCost: "還沒填成本", needBreakEven: "還沒填兩平價", fees: "手續費", feeNames: { average_cost: "不另外算手續費", break_even: "用券商兩平價", estimated: "手續費還不確定" }, done: "完成", back: "返回", saving: "儲存中…", useTyped: (symbol) => `直接用「${symbol}」`, wallet: "用錢包地址追蹤", walletHelp: "加密貨幣會自動更新", after: (quantity, average) => `加上後共 ${quantity}，平均 ${average}`, added: (what) => `${what}，已經加進持倉。`, again: "再加一檔", close: "完成", erase: "刪除一位", clear: "清除這一格", times: "乘，換填成本", failed: "沒有存成功，請再試一次。" },
};

// A crypto amount can need eight decimals.
const maxDigits = 14;
type View = "numbers" | "search" | "fees" | "wallet";
type Slot = "quantity" | "average_cost";

const ticker = (symbol: string) => symbol.replace(/\..*$/, "").toUpperCase();

/** Quantity × cost on one pad. Every screen opened from here has a way back that keeps what was typed. */
export function MobileAddHoldingSheet({ demo, error, form, holdings, locale, saving, userId, onClose, onHoldingsChanged, onReset, onSave, onUpdate }: {
  demo: boolean;
  error: string;
  form: HoldingInput;
  holdings: EnrichedHolding[];
  locale: Locale;
  saving: boolean;
  userId: string;
  onClose: () => void;
  onHoldingsChanged: () => Promise<void>;
  onReset: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => Promise<boolean>;
  onUpdate: <K extends keyof HoldingInput>(key: K, value: HoldingInput[K]) => void;
}) {
  const t = getDictionary(locale);
  const c = copy[locale];
  const [view, setView] = useState<View>("numbers");
  const [slot, setSlot] = useState<Slot>("quantity");
  const [searchCrypto, setSearchCrypto] = useState(false);
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);
  const [added, setAdded] = useState("");
  const sheetRef = useRef<HTMLElement>(null);

  const costKnown = form.cost_known !== false;
  const crypto = form.asset_type === "crypto";
  const lots = form.asset_type === "tw_stock";
  const unit = crypto ? c.coin : c.share;
  const quantity = Number(form.quantity) || 0;
  const cost = Number(form.average_cost) || 0;
  const units = getHoldingUnits({ asset_type: form.asset_type, quantity, lot_size: form.lot_size });

  const held = useMemo(() => {
    const largest = [...holdings].sort((a, b) => b.valueUsd - a.valueUsd);
    return largest.filter((item, index) => largest.findIndex((other) => other.symbol === item.symbol && other.asset_type === item.asset_type) === index).slice(0, 4);
  }, [holdings]);
  const isPicked = (item: EnrichedHolding) => item.symbol === form.symbol && item.asset_type === form.asset_type;
  const elsewhere = form.symbol && !held.some(isPicked);

  const missing = !form.symbol ? c.needAsset
    : quantity <= 0 ? c.needQuantity
      : costKnown && form.average_cost === "" ? c.needCost
        : form.gain_calculation_mode === "break_even" && !(Number(form.break_even_price) > 0) ? c.needBreakEven : null;
  const position = form.symbol ? findPosition(holdings, form.symbol, form.asset_type, form.cost_currency) : undefined;
  const after = position && !missing ? previewPurchase(position, quantity, costKnown ? cost : null) : null;
  const describe = (amount: number) => `${amount.toLocaleString("en-US", { maximumFractionDigits: 8 })} ${lots ? c.lot : ""}`.trim();

  function press(key: AmountKey) {
    if (view !== "numbers" || saving || added) return;
    setFailed(false);
    if (slot === "average_cost") onUpdate("cost_known", true);
    onUpdate(slot, typeAmount(form[slot], key, maxDigits));
  }
  const goBack = () => setView(view === "wallet" ? "search" : "numbers");
  usePadKeys((key) => { if (key !== "+" && key !== "−") press(key as AmountKey); }, view === "numbers" ? onClose : goBack);
  useEffect(() => sheetRef.current?.focus(), []);

  function pick(fill: () => void) {
    // The break-even price belongs to the asset that was picked before.
    onUpdate("break_even_price", "");
    fill();
    setQuery("");
    setFailed(false);
    setView("numbers");
    setSlot(quantity > 0 ? "average_cost" : "quantity");
  }
  /** A position already held keeps its own currency and way of calculating gains. */
  function adopt(symbol: string, assetType: HoldingInput["asset_type"]) {
    const match = findPosition(holdings, symbol, assetType);
    if (match) fillFromHolding(match, onUpdate);
    else onUpdate("gain_calculation_mode", "average_cost");
  }
  function fillFromListing(listing: Partial<HoldingInput> & Pick<HoldingInput, "asset_type" | "symbol">) {
    const next = { name: "", market_data_id: null, market_code: null, exchange_code: null, lot_size: 1, quote_currency: null, cost_currency: "USD" as Currency, ...listing };
    for (const key of Object.keys(next) as Array<keyof HoldingInput>) onUpdate(key, next[key] as never);
    adopt(listing.symbol, listing.asset_type);
  }

  const title = view === "search" ? c.find : view === "fees" ? c.fees : view === "wallet" ? c.wallet : t.addHolding;
  const quantityText = groupAmount(form.quantity) || "0";
  const symbol = new Intl.NumberFormat("en-US", { style: "currency", currency: form.cost_currency }).formatToParts(0).find((part) => part.type === "currency")?.value ?? form.cost_currency;
  const costText = costKnown ? `${symbol}${groupAmount(form.average_cost) || "0"}` : c.forgot;
  const size = (text: string) => text.length > 11 ? "text-[1.6rem]" : text.length > 7 ? "text-[2.2rem]" : "text-[2.9rem]";

  return (
    <section
      aria-label={t.addHolding}
      aria-modal="true"
      className="record-sheet"
      ref={sheetRef}
      role="dialog"
      tabIndex={-1}
    >
      <div className="add-holding__bar">
        {view === "numbers" ? <h2 className="text-lg font-semibold">{title}</h2> : (
          <button aria-label={`${c.back}: ${title}`} className="focus-ring -ml-2 flex min-h-11 items-center gap-1 rounded pr-3 text-lg font-semibold" onClick={goBack} type="button">
            <ChevronLeft aria-hidden="true" size={24} />{title}
          </button>
        )}
        <button aria-label={tx(locale, "Close")} className="focus-ring -mr-2.5 grid h-11 w-11 shrink-0 place-items-center rounded-full text-titanium" onClick={onClose} type="button"><X size={22} /></button>
      </div>

      {added ? (
        <div className="my-auto">
          <Check aria-hidden="true" className="mb-3 text-mint" size={40} />
          <p className="mb-7 text-2xl font-semibold leading-normal" role="status">{c.added(added)}</p>
          <button className="primary-button focus-ring min-h-12 w-full rounded-full font-semibold" onClick={() => { onReset(); setAdded(""); setSlot("quantity"); }} type="button">{c.again}</button>
          <button className="focus-ring mt-2.5 min-h-12 w-full rounded-full bg-[var(--surface-muted)] font-semibold" onClick={onClose} type="button">{c.close}</button>
        </div>
      ) : view === "search" ? (
        <>
          <div className="mb-4 flex gap-5" role="group">
            {[false, true].map((option) => (
              <button aria-pressed={searchCrypto === option} className="record-sheet__tab focus-ring" key={String(option)} onClick={() => { setSearchCrypto(option); setQuery(""); }} type="button">
                {option ? t.crypto : t.stock}
              </button>
            ))}
          </div>
          {searchCrypto ? (
            <CryptoSearch locale={locale} onChange={setQuery} onSelect={(coin) => pick(() => fillFromListing({ asset_type: "crypto", symbol: coin.symbol, name: coin.name, market_data_id: coin.id, quote_currency: "USD" }))} value={query} />
          ) : (
            <StockSymbolSearch
              locale={locale}
              onChange={setQuery}
              onSelect={(result) => pick(() => fillFromListing({
                asset_type: result.assetType, symbol: result.symbol, name: result.description, market_code: result.market, exchange_code: result.exchange,
                quote_currency: result.currency, lot_size: result.lotSize, cost_currency: result.currency,
              }))}
              value={query}
            />
          )}
          <div className="mt-auto pt-80">
            {/* Keeps adding possible when the symbol lookup is down or does not list the stock. */}
            {!searchCrypto && query.trim() && (
              <button className="focus-ring min-h-12 w-full text-left font-semibold text-[var(--accent)]" onClick={() => pick(() => fillFromListing({ asset_type: "stock", symbol: query.trim().toUpperCase() }))} type="button">{c.useTyped(query.trim().toUpperCase())}</button>
            )}
            <button className="focus-ring flex min-h-14 w-full items-center gap-3 border-t border-line text-left font-semibold" onClick={() => setView("wallet")} type="button">
              <WalletCards aria-hidden="true" className="shrink-0 text-[var(--accent)]" size={20} />
              <span>{c.wallet}<span className="ml-2 text-sm font-normal text-titanium">{c.walletHelp}</span></span>
            </button>
          </div>
        </>
      ) : view === "wallet" ? (
        <WalletTracker demo={demo} locale={locale} onHoldingsChanged={onHoldingsChanged} userId={userId} />
      ) : view === "fees" ? (
        <>
          <div className="space-y-5 pt-2">
            <GainCalculationModeSelector
              locale={locale}
              onChange={(mode) => {
                onUpdate("gain_calculation_mode", mode);
                if (mode !== "break_even") onUpdate("break_even_price", "");
              }}
              value={form.gain_calculation_mode}
            />
            {form.gain_calculation_mode === "break_even" && (
              <label className="block">
                <span className="mb-2 block text-sm font-medium">{t.breakEvenPrice}</span>
                <span className="money-field">
                  <input inputMode="decimal" onChange={(event) => { const next = cleanDecimal(event.target.value); if (next !== null) onUpdate("break_even_price", next); }} type="text" value={form.break_even_price} />
                  <span className="shrink-0 pr-4 text-sm text-titanium">{form.cost_currency}</span>
                </span>
                <span className="mt-1.5 block text-xs leading-5 text-titanium">{t.breakEvenHelp}</span>
              </label>
            )}
            {lots && form.gain_calculation_mode !== "break_even" && <p className="text-xs leading-5 text-titanium">{t.twStockBreakEvenSuggestion}</p>}
            <label className="block">
              <span className="mb-2 block text-sm font-medium">{t.name}</span>
              <input className="input-control focus-ring w-full px-4 text-ink" onChange={(event) => onUpdate("name", event.target.value)} placeholder={form.symbol} value={form.name} />
            </label>
          </div>
          <button className="primary-button focus-ring mt-auto min-h-12 w-full shrink-0 rounded-full font-semibold" onClick={goBack} type="button">{c.done}</button>
        </>
      ) : (
        <form
          className="flex flex-1 flex-col"
          onSubmit={async (event) => {
            event.preventDefault();
            if (missing) return;
            const what = `${describe(quantity)} ${ticker(form.symbol)}${form.name && form.name !== form.symbol ? ` ${form.name}` : ""}`;
            setFailed(false);
            if (await onSave(event)) setAdded(what);
            else setFailed(true);
          }}
        >
          <div className="add-holding__assets">
            {held.map((item) => (
              <button aria-pressed={isPicked(item)} className="focus-ring" key={item.id} onClick={() => pick(() => fillFromHolding(item, onUpdate))} type="button">
                <span style={{ background: cardColor(item.asset_type) }}>{ticker(item.symbol).slice(0, 5)}</span>
                <span className="w-full truncate">{item.name}</span>
              </button>
            ))}
            {/* Something found by searching takes the search spot, so the row stays at five. */}
            <button aria-label={elsewhere ? `${ticker(form.symbol)}, ${c.find}` : undefined} aria-pressed={Boolean(elsewhere)} className="focus-ring" onClick={() => { setSearchCrypto(crypto); setView("search"); }} type="button">
              {elsewhere ? <span style={{ background: cardColor(form.asset_type) }}>{ticker(form.symbol).slice(0, 5)}</span> : <span className="add-holding__find"><Search aria-hidden="true" size={20} /></span>}
              <span className="w-full truncate">{elsewhere ? form.name || ticker(form.symbol) : c.find}</span>
            </button>
          </div>

          <div className="add-holding__sum">
            <button aria-pressed={slot === "quantity"} className="focus-ring" onClick={() => setSlot("quantity")} type="button">
              <span className="add-holding__sign" />
              <span className={clsx("add-holding__number", size(quantityText), !form.quantity && "text-titanium")}>{quantityText}</span>
              {form.symbol && <span className="add-holding__unit">{lots ? <>{c.lot}{quantity > 0 && <small>{c.shares(units.toLocaleString("en-US", { maximumFractionDigits: 3 }))}</small>}</> : unit}</span>}
            </button>
            <button aria-pressed={slot === "average_cost"} className="focus-ring" onClick={() => setSlot("average_cost")} type="button">
              <span className="add-holding__sign">×</span>
              <span className={clsx("add-holding__number", size(costText), costKnown && !form.average_cost && "text-titanium")}>{costText}</span>
              {form.symbol && costKnown && <span className="add-holding__unit">{c.per(unit)}</span>}
            </button>
            <p aria-live="polite" className="add-holding__total"><span className="add-holding__sign">=</span>{costKnown ? formatExact(units * cost, form.cost_currency) : c.noCost}</p>
          </div>

          <div className="min-h-6 text-sm" role="status">
            {failed ? <span className="text-rose">{error || c.failed}</span>
              : after?.averageCost != null && <span className="text-titanium">{c.after(describe(after.quantity), formatExact(after.averageCost, form.cost_currency))}</span>}
          </div>
          <div className="flex min-h-12 items-center justify-between gap-3 text-[15px] text-titanium">
            <span>{!form.symbol ? c.pickFirst : slot === "average_cost" ? c.cost : lots ? c.lots : c.quantity}</span>
            {slot === "average_cost" && form.symbol ? (
              <select aria-label={t.currency} className="focus-ring min-h-11 shrink-0 rounded-lg bg-transparent font-semibold text-[var(--accent)]" onChange={(event) => onUpdate("cost_currency", event.target.value as Currency)} value={form.cost_currency}>
                {supportedCurrencies.map((currency) => <option key={currency}>{currency}</option>)}
              </select>
            ) : (
              <button className="focus-ring flex min-h-11 shrink-0 items-center gap-1 rounded" onClick={() => setView("fees")} type="button">{c.feeNames[form.gain_calculation_mode]}<ChevronDown aria-hidden="true" size={15} /></button>
            )}
          </div>

          <div className="record-sheet__pad">
            {(["7", "8", "9", "delete", "4", "5", "6", "times", "1", "2", "3", "forgot", ".", "0", "00", "clear"] as const).map((key) => key === "times" ? (
              <button aria-label={c.times} className="focus-ring text-[var(--accent)]" key={key} onClick={() => setSlot("average_cost")} type="button">×</button>
            ) : key === "forgot" ? (
              <button aria-pressed={!costKnown} className="add-holding__forgot focus-ring" key={key} onClick={() => { onUpdate("cost_known", !costKnown); onUpdate("average_cost", ""); setSlot(costKnown && !quantity ? "quantity" : "average_cost"); }} type="button">{c.forgot}</button>
            ) : (
              <button aria-label={key === "delete" ? c.erase : key === "clear" ? c.clear : undefined} className={clsx("focus-ring", (key === "delete" || key === "clear") && "text-[var(--accent)]")} key={key} onClick={() => press(key)} type="button">
                {key === "delete" ? <Delete aria-hidden="true" size={22} /> : key === "clear" ? "C" : key}
              </button>
            ))}
          </div>
          {missing === c.needBreakEven ? (
            <button className="primary-button focus-ring mt-3 min-h-12 shrink-0 rounded-full font-semibold" key="fees" onClick={() => setView("fees")} type="button">{missing}</button>
          ) : (
            <button className={clsx("focus-ring mt-3 flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full font-semibold", missing ? "bg-[var(--surface-muted)] text-titanium" : "primary-button")} disabled={Boolean(missing) || saving} key="save" type="submit">
              {saving && <LoaderCircle aria-hidden="true" className="animate-spin" size={17} />}
              {saving ? c.saving : missing ?? t.addHolding}
            </button>
          )}
        </form>
      )}
    </section>
  );
}
