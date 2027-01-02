"use client";

import clsx from "clsx";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { cleanDecimal, CryptoSearch, formatExact } from "@/components/holding-form";
import { formatHoldingQuantity } from "@/components/holding-facts";
import { HoldingsImport } from "@/components/holdings-import";
import { useMoney } from "@/components/money-context";
import { StockSymbolSearch } from "@/components/stock-symbol-search";
import { WalletTracker } from "@/components/wallet-tracker";
import { dateLocales } from "@/components/home-summary";
import { getDictionary } from "@/lib/i18n";
import { convertAmount } from "@/lib/calculations";
import { formatWholeUsd, type MoneyFmt } from "@/lib/money";
import { findPosition, previewPurchase, previewSale } from "@/lib/trade-preview";
import { supportedCurrencies } from "@/lib/types";
import type { Currency, EnrichedHolding, GainCalculationMode, Holding, HoldingInput, InvestmentSaleInput, InvestmentTransaction, Locale } from "@/lib/types";

const copy = {
  en: { record: "Record a trade", buy: "Buy", sell: "Sell", more: "Buy more", stock: "Stock", crypto: "Crypto", symbol: "Symbol", change: "Change", lots: "Quantity (lots)", price: "Price per unit", date: "Date", fees: "Fees and tax (optional)", sellAll: "Sell all", forgot: "I don't know my cost", name: "Custom name", pick: "Choose a holding", hint: "Fill this in to see the result first", after: "You'll hold", avgAfter: "Average cost", gain: "This sale", soldOut: "Nothing left", save: "Record trade", saveEdit: "Save changes", saving: "Saving…", cancel: "Cancel", importFile: "Import Excel", wallet: "Track a wallet address", back: "Back to recording", held: "Holdings", empty: "Your first recorded trade will appear here.", edit: "Edit", remove: "Delete", clear: "Clear all holdings", trades: "Trade history", noTrades: "No trades yet", opening: "Opening", unknown: "Unknown", tooMany: (amount: string) => `You hold ${amount}`, confirm: (symbol: string) => `Delete ${symbol}? This cannot be undone. Past trades stay in the history.` },
  zh: { record: "記一筆買賣", buy: "買進", sell: "賣出", more: "加買", stock: "股票", crypto: "加密貨幣", symbol: "代號", change: "更換", lots: "數量（張）", price: "成交價", date: "日期", fees: "手續費／交易稅（選填）", sellAll: "全部賣出", forgot: "我不記得買入成本", name: "自訂名稱", pick: "選擇要賣的持倉", hint: "填完就會先算給你看", after: "記完後持有", avgAfter: "平均成本", gain: "這筆賺賠", soldOut: "已全部賣出", save: "記錄這筆", saveEdit: "儲存修改", saving: "儲存中…", cancel: "取消", importFile: "匯入 Excel", wallet: "追蹤錢包地址", back: "回到記錄", held: "目前持有", empty: "記好第一筆之後，持倉會出現在這裡。", edit: "修改", remove: "刪除", clear: "清空所有持倉", trades: "交易紀錄", noTrades: "還沒有交易紀錄", opening: "期初", unknown: "未知", tooMany: (amount: string) => `目前只持有 ${amount}`, confirm: (symbol: string) => `要刪除 ${symbol} 嗎？刪除後無法復原，過去的交易紀錄會保留。` },
  ja: { record: "売買を記録", buy: "買い", sell: "売り", more: "買い増し", stock: "株式", crypto: "暗号資産", symbol: "銘柄", change: "変更", lots: "数量（単元）", price: "約定価格", date: "日付", fees: "手数料・税金（任意）", sellAll: "すべて売却", forgot: "取得単価がわからない", name: "表示名", pick: "売却する銘柄を選択", hint: "入力すると結果を先に確認できます", after: "記録後の保有数", avgAfter: "平均取得単価", gain: "この売却の損益", soldOut: "すべて売却済み", save: "記録する", saveEdit: "変更を保存", saving: "保存中…", cancel: "キャンセル", importFile: "Excelを取り込む", wallet: "ウォレットを追跡", back: "記録に戻る", held: "保有銘柄", empty: "最初の取引を記録すると、ここに表示されます。", edit: "編集", remove: "削除", clear: "すべての保有銘柄を削除", trades: "取引履歴", noTrades: "取引履歴はまだありません", opening: "期首", unknown: "不明", tooMany: (amount: string) => `保有数は ${amount} です`, confirm: (symbol: string) => `${symbol} を削除しますか？元に戻せません。過去の取引履歴は残ります。` },
  ko: { record: "매매 기록", buy: "매수", sell: "매도", more: "추가 매수", stock: "주식", crypto: "암호화폐", symbol: "종목", change: "변경", lots: "수량(로트)", price: "체결가", date: "날짜", fees: "수수료·세금(선택)", sellAll: "전량 매도", forgot: "매입가를 모르겠어요", name: "표시 이름", pick: "매도할 종목 선택", hint: "입력하면 결과를 먼저 보여드려요", after: "기록 후 보유", avgAfter: "평균 매입가", gain: "이번 매도 손익", soldOut: "전량 매도 완료", save: "기록하기", saveEdit: "변경 저장", saving: "저장 중…", cancel: "취소", importFile: "Excel 가져오기", wallet: "지갑 주소 추적", back: "기록으로 돌아가기", held: "보유 종목", empty: "첫 거래를 기록하면 여기에 표시됩니다.", edit: "수정", remove: "삭제", clear: "보유 종목 모두 삭제", trades: "거래 내역", noTrades: "아직 거래 내역이 없습니다", opening: "기초", unknown: "알 수 없음", tooMany: (amount: string) => `현재 보유량은 ${amount}입니다`, confirm: (symbol: string) => `${symbol}을(를) 삭제할까요? 되돌릴 수 없습니다. 지난 거래 내역은 유지됩니다.` },
  es: { record: "Registrar operación", buy: "Compra", sell: "Venta", more: "Comprar más", stock: "Acciones", crypto: "Cripto", symbol: "Símbolo", change: "Cambiar", lots: "Cantidad (lotes)", price: "Precio por unidad", date: "Fecha", fees: "Comisiones e impuestos (opcional)", sellAll: "Vender todo", forgot: "No recuerdo mi coste", name: "Nombre propio", pick: "Elige una posición", hint: "Rellénalo y verás antes el resultado", after: "Tendrás", avgAfter: "Coste medio", gain: "Esta venta", soldOut: "Todo vendido", save: "Registrar", saveEdit: "Guardar cambios", saving: "Guardando…", cancel: "Cancelar", importFile: "Importar Excel", wallet: "Seguir una cartera", back: "Volver al registro", held: "Posiciones", empty: "Tu primera operación aparecerá aquí.", edit: "Editar", remove: "Eliminar", clear: "Borrar todas las posiciones", trades: "Historial", noTrades: "Aún no hay operaciones", opening: "Inicial", unknown: "Desconocido", tooMany: (amount: string) => `Tienes ${amount}`, confirm: (symbol: string) => `¿Eliminar ${symbol}? No se puede deshacer. El historial se conserva.` },
} satisfies Record<Locale, Record<string, string | ((value: string) => string)>>;

type Copy = (typeof copy)["en"];

const gainModes = [
  { mode: "average_cost", title: "gainModeAverageCost", help: null },
  { mode: "break_even", title: "gainModeBreakEven", help: "gainModeBreakEvenHelp" },
  { mode: "estimated", title: "gainModeEstimated", help: "gainModeEstimatedHelp" },
] as const;

const emptySale = { holdingId: "", quantity: "", price: "", fees: "" };

/** Calendar day on this device; toISOString would give yesterday or tomorrow near midnight. */
export function localToday() {
  return new Date().toLocaleDateString("en-CA");
}

/** Desktop holdings page: record a trade, see what is held, and the trades as one paper receipt. */
export function HoldingsRecord({ demo, editingHolding, form, holdings, locale, saving, transactions, userId, onClearAll, onDelete, onEdit, onHoldingsChanged, onReset, onSave, onSell, onUpdate }: {
  demo: boolean;
  editingHolding: EnrichedHolding | null;
  form: HoldingInput;
  holdings: EnrichedHolding[];
  locale: Locale;
  saving: boolean;
  transactions: InvestmentTransaction[];
  userId: string;
  onClearAll: () => void;
  onDelete: (id: string) => void;
  onEdit: (holding: Holding) => void;
  onHoldingsChanged: () => Promise<void>;
  onReset: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>, purchaseDate?: string) => Promise<boolean>;
  onSell: (input: InvestmentSaleInput) => Promise<void>;
  onUpdate: <K extends keyof HoldingInput>(key: K, value: HoldingInput[K]) => void;
}) {
  const c: Copy = copy[locale];
  const [tool, setTool] = useState<"import" | "wallet" | null>(null);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [sale, setSale] = useState(emptySale);
  const [openId, setOpenId] = useState("");
  const quantityRef = useRef<HTMLInputElement>(null);
  const [focusRequest, setFocusRequest] = useState(0);

  // The quantity field may only mount after the side or the edited holding changes.
  useEffect(() => {
    if (focusRequest) quantityRef.current?.focus();
  }, [focusRequest]);

  function startBuy(holding: EnrichedHolding) {
    onReset();
    fillFromHolding(holding, onUpdate);
    setSide("buy");
    setFocusRequest((count) => count + 1);
  }

  function startSell(holding: EnrichedHolding) {
    onReset();
    setSale({ ...emptySale, holdingId: holding.id });
    setSide("sell");
    setFocusRequest((count) => count + 1);
  }

  if (tool && !editingHolding) {
    return (
      <div>
        <button className="focus-ring mb-5 min-h-11 rounded-full border border-line px-5 text-sm font-semibold text-ink hover:bg-[var(--surface-hover)]" onClick={() => setTool(null)} type="button">{c.back}</button>
        {tool === "wallet"
          ? <WalletTracker demo={demo} locale={locale} userId={userId} onHoldingsChanged={onHoldingsChanged} />
          : <HoldingsImport demo={demo} embedded existingHoldings={holdings} locale={locale} userId={userId} onHoldingsChanged={onHoldingsChanged} />}
      </div>
    );
  }

  return (
    <div className="record-page">
      <section>
        <h2 className="mb-4 text-lg font-semibold text-ink">{editingHolding ? `${c.edit} ${editingHolding.symbol}` : c.record}</h2>
        {!editingHolding && (
          <div aria-label={c.record} className="pill-panel mb-2 flex p-1" role="group">
            {(["buy", "sell"] as const).map((option) => (
              <button
                aria-pressed={side === option}
                className={clsx("focus-ring min-h-10 flex-1 rounded-full text-sm font-semibold", side !== option ? "text-titanium hover:text-ink" : `trade-side--${option}`)}
                key={option}
                onClick={() => setSide(option)}
                type="button"
              >
                {c[option]}
              </button>
            ))}
          </div>
        )}
        {side === "sell" && !editingHolding ? (
          <SellForm c={c} holdings={holdings} locale={locale} quantityRef={quantityRef} sale={sale} onChange={setSale} onSell={onSell} />
        ) : (
          <BuyForm c={c} editing={editingHolding} form={form} holdings={holdings} locale={locale} quantityRef={quantityRef} saving={saving} onCancel={onReset} onSave={onSave} onUpdate={onUpdate} />
        )}
        {!editingHolding && (
          <div className="mt-3 flex flex-wrap gap-x-5">
            <QuietButton onClick={() => setTool("import")}>{c.importFile}</QuietButton>
            <QuietButton onClick={() => setTool("wallet")}>{c.wallet}</QuietButton>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold text-ink">{c.held}</h2>
        <HoldingRows
          c={c}
          holdings={holdings}
          locale={locale}
          openId={openId}
          onBuy={startBuy}
          onDelete={(holding) => { if (window.confirm(c.confirm(holding.symbol))) onDelete(holding.id); }}
          onEdit={onEdit}
          onSell={startSell}
          onToggle={(id) => setOpenId((current) => current === id ? "" : id)}
        />
        {holdings.length > 0 && <div className="mt-5"><QuietButton onClick={onClearAll}>{c.clear}</QuietButton></div>}
      </section>

      <TradeReceipt c={c} locale={locale} transactions={transactions} />
    </div>
  );
}

/** Points the buy form at a position already held, so the purchase merges into it. */
export function fillFromHolding(holding: Holding, onUpdate: <K extends keyof HoldingInput>(key: K, value: HoldingInput[K]) => void) {
  onUpdate("asset_type", holding.asset_type);
  onUpdate("symbol", holding.symbol);
  onUpdate("name", holding.name);
  onUpdate("market_data_id", holding.market_data_id ?? null);
  onUpdate("market_code", holding.market_code ?? null);
  onUpdate("exchange_code", holding.exchange_code ?? null);
  onUpdate("quote_currency", holding.quote_currency ?? holding.cost_currency);
  onUpdate("lot_size", holding.lot_size ?? (holding.asset_type === "tw_stock" ? 1000 : 1));
  onUpdate("cost_currency", holding.cost_currency);
  onUpdate("gain_calculation_mode", holding.gain_calculation_mode);
}

function BuyForm({ c, editing, form, holdings, locale, quantityRef, saving, onCancel, onSave, onUpdate }: {
  c: Copy;
  editing: EnrichedHolding | null;
  form: HoldingInput;
  holdings: EnrichedHolding[];
  locale: Locale;
  quantityRef: React.RefObject<HTMLInputElement | null>;
  saving: boolean;
  onCancel: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>, purchaseDate?: string) => Promise<boolean>;
  onUpdate: <K extends keyof HoldingInput>(key: K, value: HoldingInput[K]) => void;
}) {
  const t = getDictionary(locale);
  const [date, setDate] = useState(localToday);
  const crypto = form.asset_type === "crypto";
  const wallet = editing?.source_kind === "wallet";
  const costKnown = form.cost_known !== false;
  const picked = Boolean(form.symbol) && (Boolean(form.market_data_id) || Boolean(form.market_code) || form.name !== "");
  const mode = gainModes.find((option) => option.mode === form.gain_calculation_mode) ?? gainModes[0];

  const quantity = Number(form.quantity);
  const cost = costKnown ? Number(form.average_cost) : null;
  const ready = Boolean(form.symbol) && quantity > 0 && (cost === null || form.average_cost !== "");
  const after = ready ? previewPurchase(findPosition(holdings, form.symbol, form.asset_type, form.cost_currency), quantity, cost) : null;

  function updateNumber(key: "quantity" | "average_cost" | "break_even_price", value: string) {
    const next = cleanDecimal(value);
    if (next !== null) onUpdate(key, next);
  }

  function clearSymbol(assetType = form.asset_type) {
    onUpdate("asset_type", assetType === "crypto" ? "crypto" : "stock");
    onUpdate("symbol", "");
    onUpdate("name", "");
    onUpdate("market_data_id", null);
    onUpdate("market_code", null);
    onUpdate("exchange_code", null);
    onUpdate("lot_size", 1);
    onUpdate("quote_currency", assetType === "crypto" ? "USD" : null);
    onUpdate("cost_currency", "USD");
  }

  /** A position already held keeps its own currency and way of calculating gains. */
  function adoptHeld(symbol: string, assetType: HoldingInput["asset_type"]) {
    const held = findPosition(holdings, symbol, assetType);
    if (held) fillFromHolding(held, onUpdate);
    quantityRef.current?.focus();
  }

  return (
    <form className="record-form" onSubmit={(event) => void onSave(event, editing ? undefined : date)}>
      {!editing && (
        <div className="line-field">
          <div className="flex items-center justify-between gap-3">
            <span className="line-field__label">{c.symbol}</span>
            <span className="flex gap-3 text-[13px]" role="group">
              {([["stock", c.stock], ["crypto", c.crypto]] as const).map(([type, label]) => (
                <button aria-pressed={crypto === (type === "crypto")} className={clsx("focus-ring min-h-7 rounded", crypto === (type === "crypto") ? "font-semibold text-[var(--accent)]" : "text-titanium hover:text-ink")} key={type} onClick={() => { if (crypto !== (type === "crypto")) clearSymbol(type); }} type="button">{label}</button>
              ))}
            </span>
          </div>
          {picked ? (
            <div className="flex min-h-9 items-center justify-between gap-3">
              <span className="min-w-0 truncate text-[17px] font-semibold text-ink">{form.symbol}{form.name !== form.symbol && <small className="ml-2 text-[13px] font-normal text-titanium">{form.name}</small>}</span>
              <button className="focus-ring min-h-9 shrink-0 rounded text-[13px] text-titanium hover:text-ink" onClick={() => clearSymbol()} type="button">{c.change}</button>
            </div>
          ) : crypto ? (
            <CryptoSearch
              locale={locale}
              value={form.symbol}
              onChange={(value) => { onUpdate("symbol", value); onUpdate("market_data_id", null); }}
              onSelect={(coin) => {
                onUpdate("symbol", coin.symbol);
                onUpdate("name", coin.name);
                onUpdate("market_data_id", coin.id);
                adoptHeld(coin.symbol, "crypto");
              }}
            />
          ) : (
            <StockSymbolSearch
              locale={locale}
              value={form.symbol}
              onChange={(value) => onUpdate("symbol", value)}
              onSelect={(result) => {
                onUpdate("asset_type", result.assetType);
                onUpdate("symbol", result.symbol);
                onUpdate("name", result.description || result.symbol);
                onUpdate("market_code", result.market);
                onUpdate("exchange_code", result.exchange);
                onUpdate("quote_currency", result.currency);
                onUpdate("lot_size", result.lotSize);
                onUpdate("cost_currency", result.currency);
                adoptHeld(result.symbol, result.assetType);
              }}
            />
          )}
        </div>
      )}
      {!wallet && (
        <label className="line-field">
          <span className="line-field__label">{form.asset_type === "tw_stock" ? c.lots : t.quantity}</span>
          <input autoComplete="off" inputMode="decimal" ref={quantityRef} required value={form.quantity} onChange={(event) => updateNumber("quantity", event.target.value)} />
        </label>
      )}
      <div className="line-field">
        <label className="line-field__label" htmlFor="record-cost">{editing ? t.averageCost : c.price}</label>
        <div className="flex items-center gap-2">
          <input autoComplete="off" disabled={!costKnown} id="record-cost" inputMode="decimal" required={costKnown} value={costKnown ? form.average_cost : ""} onChange={(event) => updateNumber("average_cost", event.target.value)} />
          <select aria-label={t.currency} className="line-field__currency" value={form.cost_currency} onChange={(event) => onUpdate("cost_currency", event.target.value as Currency)}>
            {supportedCurrencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
          </select>
        </div>
      </div>
      {!editing && (
        <label className="line-field">
          <span className="line-field__label">{c.date}</span>
          <input max={localToday()} required type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
      )}
      <label className="line-field">
        <span className="line-field__label">{t.gainCalculationMethod}</span>
        <select
          value={mode.mode}
          onChange={(event) => {
            onUpdate("gain_calculation_mode", event.target.value as GainCalculationMode);
            if (event.target.value !== "break_even") onUpdate("break_even_price", "");
          }}
        >
          {gainModes.map((option) => <option key={option.mode} value={option.mode}>{t[option.title]}</option>)}
        </select>
      </label>
      {mode.help && <p className="pt-1.5 text-[13px] leading-5 text-titanium">{t[mode.help]}</p>}
      {mode.mode === "break_even" && (
        <label className="line-field">
          <span className="line-field__label">{t.breakEvenPrice}</span>
          <input autoComplete="off" inputMode="decimal" required value={form.break_even_price} onChange={(event) => updateNumber("break_even_price", event.target.value)} />
        </label>
      )}
      {editing && !wallet && (
        <label className="line-field">
          <span className="line-field__label">{c.name}</span>
          <input autoComplete="off" value={form.name} onChange={(event) => onUpdate("name", event.target.value)} />
        </label>
      )}
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-titanium">
        <input checked={!costKnown} className="h-4 w-4 accent-[var(--accent)]" onChange={(event) => onUpdate("cost_known", !event.target.checked)} type="checkbox" />
        {c.forgot}
      </label>
      {!editing && (
        <Result hint={c.hint} rows={after && [
          [c.after, formatHoldingQuantity(after.quantity, form.asset_type, locale)],
          [c.avgAfter, after.averageCost === null ? c.unknown : formatExact(after.averageCost, form.cost_currency)],
        ]} />
      )}
      <SaveButton busy={saving} className={editing ? "mt-3" : undefined} label={saving ? c.saving : editing ? c.saveEdit : c.save} />
      {editing && <button className="focus-ring mt-1 min-h-11 w-full rounded-full text-sm font-medium text-titanium hover:text-ink" onClick={onCancel} type="button">{c.cancel}</button>}
    </form>
  );
}

function SellForm({ c, holdings, locale, quantityRef, sale, onChange, onSell }: {
  c: Copy;
  holdings: EnrichedHolding[];
  locale: Locale;
  quantityRef: React.RefObject<HTMLInputElement | null>;
  sale: typeof emptySale;
  onChange: (sale: typeof emptySale) => void;
  onSell: (input: InvestmentSaleInput) => Promise<void>;
}) {
  const t = getDictionary(locale);
  const [date, setDate] = useState(localToday);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Wallet balances come from the chain, so only hand-recorded holdings can be sold here.
  const sellable = holdings.filter((holding) => holding.source_kind !== "wallet");
  const holding = sellable.find((item) => item.id === sale.holdingId);
  const quantity = Number(sale.quantity);
  const price = Number(sale.price);
  const fees = Number(sale.fees);
  const tooMany = Boolean(holding) && quantity > (holding?.quantity ?? 0);
  const after = holding && !tooMany && quantity > 0 && price > 0 ? previewSale(holding, quantity, price, fees) : null;

  function updateNumber(key: "quantity" | "price" | "fees", value: string) {
    const next = cleanDecimal(value);
    if (next !== null) onChange({ ...sale, [key]: next });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!holding || !after || saving) return;
    setSaving(true);
    setError("");
    try {
      await onSell({ holdingId: holding.id, quantity, pricePerUnit: price, fees, transactionDate: date, notes: "" });
      onChange(emptySale);
    } catch (saleError) {
      setError(saleError instanceof Error ? saleError.message : String(saleError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="record-form" onSubmit={submit}>
      <label className="line-field">
        <span className="line-field__label">{c.symbol}</span>
        <select required value={holding?.id ?? ""} onChange={(event) => onChange({ ...emptySale, holdingId: event.target.value })}>
          <option disabled value="">{c.pick}</option>
          {sellable.map((item) => <option key={item.id} value={item.id}>{item.name && item.name !== item.symbol ? `${item.symbol}　${item.name}` : item.symbol}</option>)}
        </select>
      </label>
      <div className="line-field">
        <div className="flex items-center justify-between gap-3">
          <label className="line-field__label" htmlFor="record-sell-quantity">{holding?.asset_type === "tw_stock" ? c.lots : t.quantity}</label>
          {holding && <button className="focus-ring min-h-7 rounded text-[13px] font-semibold text-[var(--accent)]" onClick={() => onChange({ ...sale, quantity: String(holding.quantity) })} type="button">{c.sellAll}</button>}
        </div>
        <input aria-invalid={tooMany} autoComplete="off" id="record-sell-quantity" inputMode="decimal" ref={quantityRef} required value={sale.quantity} onChange={(event) => updateNumber("quantity", event.target.value)} />
      </div>
      <label className="line-field">
        <span className="line-field__label">{c.price}{holding && ` (${holding.cost_currency})`}</span>
        <input autoComplete="off" inputMode="decimal" required value={sale.price} onChange={(event) => updateNumber("price", event.target.value)} />
      </label>
      <label className="line-field">
        <span className="line-field__label">{c.fees}</span>
        <input autoComplete="off" inputMode="decimal" value={sale.fees} onChange={(event) => updateNumber("fees", event.target.value)} />
      </label>
      <label className="line-field">
        <span className="line-field__label">{c.date}</span>
        <input max={localToday()} required type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </label>
      <Result
        error={tooMany && holding ? c.tooMany(formatHoldingQuantity(holding.quantity, holding.asset_type, locale)) : error}
        hint={c.hint}
        rows={holding && after ? [
          [c.gain, after.gain === null ? c.unknown : signed(after.gain, formatExact(after.gain, holding.cost_currency)), after.gain],
          [c.after, after.remaining > 0 ? formatHoldingQuantity(after.remaining, holding.asset_type, locale) : c.soldOut],
        ] : null}
      />
      <SaveButton busy={saving} disabled={tooMany} label={saving ? c.saving : c.save} />
    </form>
  );
}

function Result({ error, hint, rows }: { error?: string; hint: string; rows: Array<[string, string, (number | null)?]> | null }) {
  return (
    <div aria-live="polite" className="my-4 min-h-[52px] space-y-1 text-sm">
      {error ? <p className="font-semibold text-rose">{error}</p> : !rows ? <p className="text-titanium">{hint}</p> : rows.map(([label, value, tone]) => (
        <p className="flex items-baseline justify-between gap-3" key={label}>
          <span className="text-titanium">{label}</span>
          <b className={clsx("font-semibold tabular-nums", tone == null ? "text-ink" : tone < 0 ? "text-rose" : "text-mint")}>{value}</b>
        </p>
      ))}
    </div>
  );
}

function SaveButton({ busy, className, disabled, label }: { busy: boolean; className?: string; disabled?: boolean; label: string }) {
  return (
    <button className={clsx("primary-button focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 font-semibold disabled:opacity-50", className)} disabled={busy || disabled} type="submit">
      {busy && <LoaderCircle aria-hidden="true" className="animate-spin" size={17} />}
      {label}
    </button>
  );
}

function QuietButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button className="focus-ring min-h-10 rounded text-sm text-titanium underline decoration-line underline-offset-4 hover:text-ink" onClick={onClick} type="button">{children}</button>;
}

function HoldingRows({ c, holdings, locale, openId, onBuy, onDelete, onEdit, onSell, onToggle }: {
  c: Copy;
  holdings: EnrichedHolding[];
  locale: Locale;
  openId: string;
  onBuy: (holding: EnrichedHolding) => void;
  onDelete: (holding: EnrichedHolding) => void;
  onEdit: (holding: Holding) => void;
  onSell: (holding: EnrichedHolding) => void;
  onToggle: (id: string) => void;
}) {
  const money = useMoney();
  const t = getDictionary(locale);

  if (!holdings.length) return <p className="mt-4 border-t border-line pt-4 text-sm text-titanium">{c.empty}</p>;

  return (
    <div className="mt-2">
      <div aria-hidden="true" className="holding-row min-h-9 text-[13px] text-titanium">
        <span>{c.symbol}</span><span>{t.netGain}</span><span>{t.currentPrice}</span><span>{t.averageCost}</span>
      </div>
      {[...holdings].sort((a, b) => b.valueUsd - a.valueUsd).map((holding) => {
        const open = openId === holding.id;
        const manual = holding.source_kind !== "wallet";
        const price = priceInCostCurrency(holding, money);
        const detail = manual ? holding.name : holding.source_label || holding.name;
        return (
          <div className="border-t border-line" key={holding.id}>
            <button aria-expanded={open} className="holding-row focus-ring min-h-[58px] w-full text-left text-[15px] text-ink hover:bg-[var(--surface-muted)]" onClick={() => onToggle(holding.id)} type="button">
                <span className="min-w-0">
                  <b className="block truncate font-semibold">{holding.symbol}</b>
                  {detail !== holding.symbol && <span className="block truncate text-[13px] text-titanium">{detail}</span>}
                </span>
                <span className={clsx("font-semibold", !holding.gainKnown ? "text-titanium" : holding.gainUsd < 0 ? "text-rose" : "text-mint")}>
                  {holding.gainKnown ? signed(holding.gainUsd, formatWholeUsd(money, holding.gainUsd)) : c.unknown}
                  {holding.gainEstimated && <CircleAlert aria-label={t.gainEstimateWarning} className="ml-1 inline align-[-2px] text-[var(--accent)]" role="img" size={15} />}
                </span>
                <span>{price === null ? "—" : formatExact(price, holding.cost_currency)}</span>
                <span>{holding.cost_known === false ? c.unknown : formatExact(holding.average_cost, holding.cost_currency)}</span>
            </button>
            {open && (
              <div className="flex flex-wrap items-center gap-2 pb-4">
                {manual && <RowButton onClick={() => onBuy(holding)}>{c.more}</RowButton>}
                {manual && <RowButton onClick={() => onSell(holding)}>{c.sell}</RowButton>}
                <RowButton onClick={() => onEdit(holding)}>{c.edit}</RowButton>
                {manual && <RowButton onClick={() => onDelete(holding)}>{c.remove}</RowButton>}
              </div>
            )}
            {holding.gainEstimated && open && <p className="pb-3 text-[13px] text-titanium">{t.gainEstimateWarning}</p>}
          </div>
        );
      })}
    </div>
  );
}

function RowButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button className="focus-ring min-h-10 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-[var(--surface-hover)]" onClick={onClick} type="button">{children}</button>;
}

function TradeReceipt({ c, locale, transactions }: { c: Copy; locale: Locale; transactions: InvestmentTransaction[] }) {
  // Trades already here when the page opened stay still; one recorded now is highlighted.
  const [known] = useState(() => new Set(transactions.map((trade) => trade.id)));
  let month = "";

  return (
    <section aria-label={c.trades} className="month-receipt trade-receipt">
      <div className="month-receipt__paper">
        <h2 className="text-center text-base font-semibold">{c.trades}</h2>
        {transactions.length ? (
          <ul aria-label={c.trades} className="month-receipt__list mt-2" tabIndex={0}>
            {transactions.map((trade) => {
              const tradeMonth = trade.transaction_date.slice(0, 7);
              const heading = tradeMonth !== month;
              month = tradeMonth;
              const selling = trade.transaction_type === "sell";
              const amount = selling ? trade.proceeds : trade.cost_basis;
              return (
                <Fragment key={trade.id}>
                  {heading && <li className="month-receipt__muted pb-1 pt-3 text-[13px]">{new Date(`${tradeMonth}-01T00:00:00`).toLocaleDateString(dateLocales[locale], { year: "numeric", month: "long" })}</li>}
                  <li className={clsx("trade-receipt__row", !known.has(trade.id) && "is-new")}>
                    <span className="month-receipt__muted text-[13px]">{Number(trade.transaction_date.slice(5, 7))}/{Number(trade.transaction_date.slice(8, 10))}</span>
                    <span className="min-w-0">
                      <b className="block break-words font-semibold">{selling ? c.sell : trade.transaction_type === "buy" ? c.buy : c.opening} {trade.symbol}</b>
                      <span className="month-receipt__muted block text-[13px]">{formatHoldingQuantity(trade.quantity, trade.asset_type, locale)}{trade.price_per_unit !== null && ` × ${formatExact(trade.price_per_unit, trade.currency)}`}</span>
                    </span>
                    <span className="text-right">
                      <b className="block font-semibold">{amount === null ? c.unknown : formatExact(amount, trade.currency)}</b>
                      {selling && trade.realized_gain !== null && <b className={clsx("block text-[13px] font-semibold", trade.realized_gain < 0 ? "trade-receipt__loss" : "month-receipt__income")}>{signed(trade.realized_gain, formatExact(trade.realized_gain, trade.currency))}</b>}
                    </span>
                  </li>
                </Fragment>
              );
            })}
          </ul>
        ) : <p className="month-receipt__muted py-6 text-center text-sm">{c.noTrades}</p>}
      </div>
      <div className="month-receipt__edge" />
    </section>
  );
}

/** In the same currency as the average cost, so the two columns can be compared. */
function priceInCostCurrency({ cost_currency, quote }: EnrichedHolding, money: MoneyFmt) {
  if (!quote || !Number.isFinite(quote.price) || !Number.isFinite(quote.priceUsd)) return null;
  return quote.currency.toUpperCase() === cost_currency ? quote.price : convertAmount(quote.priceUsd, "USD", cost_currency, money.fx);
}

function signed(value: number, text: string) {
  return value > 0 ? `+${text}` : text;
}
