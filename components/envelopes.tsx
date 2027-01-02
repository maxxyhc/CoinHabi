"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { streamStyles } from "@/components/cashflow-flow";
import { useMoney } from "@/components/money-context";
import { moneyLeftCopy } from "@/components/mobile-portfolio-app";
import { currencyAmountToUsd } from "@/lib/calculations";
import { envelopeCopy } from "@/lib/envelope-copy";
import { getEnvelopes, type BudgetItem, type Envelope } from "@/lib/envelopes";
import { expenseCategories, expenseCategoryLabel, isOtherExpense, typedCategory } from "@/lib/expense-categories";
import { tx } from "@/lib/i18n";
import { planCopy } from "@/lib/ledger-plan-copy";
import { createWholeMoney } from "@/lib/money";
import { localDateKey } from "@/lib/payment-schedule";
import { totalBudgetCategory, type CashflowTransaction, type Currency, type Locale, type MonthlyBudget } from "@/lib/types";

const ownPaper = ["#a594e8", "#d9b04f", "#86b06a", "#d2909f", "#7ba9bd"];
/** How each note leans and how far it sticks out. */
const notes = [[-52, -9, 22], [52, 8, 26], [-34, -6, 40], [36, 5, 36], [-18, -3, 30], [20, 3, 46], [-4, -2, 52], [8, 2, 34]];

/** One envelope per spending category; the notes sticking out are what is left. */
export function Envelopes({ budgets, demo, ledgerCurrency, locale, transactions, onRemove, onSave }: {
  budgets: MonthlyBudget[]; demo: boolean; ledgerCurrency: Currency; locale: Locale; transactions: CashflowTransaction[];
  onRemove: (month: string, category: string) => Promise<boolean>;
  onSave: (month: string, items: BudgetItem[]) => Promise<boolean>;
}) {
  const ledgerMoney = useMoney();
  const money = useMemo(() => createWholeMoney(ledgerMoney), [ledgerMoney]);
  const c = envelopeCopy[locale];
  const [month, setMonth] = useState(() => localDateKey(new Date()).slice(0, 7));
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shift = (offset: number) => {
    const [year, index] = month.split("-").map(Number);
    return localDateKey(new Date(year, index - 1 + offset, 1)).slice(0, 7);
  };
  const data = useMemo(() => getEnvelopes(budgets, transactions, month, (amount, currency) => currencyAmountToUsd(amount, currency, money.fx)), [budgets, money.fx, month, transactions]);
  const last = budgets.filter((budget) => budget.month.slice(0, 7) === shift(-1));
  const symbol = new Intl.NumberFormat("en", { style: "currency", currency: ledgerCurrency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((part) => part.type === "currency")?.value;
  const inLedger = (usd: number) => usd / currencyAmountToUsd(1, ledgerCurrency, money.fx);
  // Opening an envelope and saving it untouched must not re-round an amount kept in another currency.
  const shownAmount = (usd: number) => String(Math.round(inLedger(usd) * 100) / 100);
  const own = data.envelopes.filter((item) => isOtherExpense(item.category)).map((item) => item.category);
  const paper = (category: string) => streamStyles[category]?.color ?? ownPaper[Math.max(0, own.indexOf(category)) % ownPaper.length];
  const free = [...expenseCategories.map((item) => item.id as string), ...[...data.loose.keys()].filter((category) => !expenseCategories.some((item) => item.id === category))]
    .filter((category) => !data.envelopes.some((item) => item.category === category));

  async function run(action: () => Promise<boolean>) {
    if (busy) return;
    setBusy(true);
    try {
      if (await action()) setEditing(null);
    } finally {
      setBusy(false);
    }
  }
  const save = (category: string, amount: string) => run(async () => {
    const existing = budgets.find((budget) => budget.month.slice(0, 7) === month && budget.category === category);
    return onSave(month, [{ category, amount: Number(amount), currency: ledgerCurrency, notes: existing?.notes ?? null }]);
  });
  const remove = (category: string, name: string) => {
    if (demo || window.confirm(planCopy[locale].ask(name))) void run(() => onRemove(month, category));
  };
  const close = () => setEditing(null);

  return (
    <section className="envelopes">
      <header>
        <div>
          <h2>{data.total !== null ? moneyLeftCopy[locale][data.left < 0 ? "over" : "left"] : c.inEnvelopes} <b className={clsx(data.left < 0 && "text-rose")}>{money.fmtUsd(data.total !== null ? Math.abs(data.left) : data.left)}</b></h2>
          {editing === totalBudgetCategory ? (
            <AmountForm busy={busy} initial={data.total === null ? "" : shownAmount(data.total)} label={c.totalLabel} locale={locale} onCancel={close} onRemove={data.total === null ? undefined : () => remove(totalBudgetCategory, c.totalLabel)} onSave={(amount) => save(totalBudgetCategory, amount)} removeLabel={c.removeTotal} symbol={symbol} />
          ) : (
            <p>
              <button className="focus-ring desk-link" onClick={() => setEditing(totalBudgetCategory)} type="button">{data.total === null ? c.setTotal : c.total(money.fmtUsd(data.total))}</button>
              {data.unassigned !== null && data.unassigned < -0.5 && <span className="text-rose">{c.overAssigned(money.fmtUsd(-data.unassigned))}</span>}
            </p>
          )}
        </div>
        <div className="cash-river__when">
          <button aria-label={tx(locale, "Previous month")} className="focus-ring" onClick={() => { setMonth(shift(-1)); close(); }} type="button"><ChevronLeft size={18} /></button>
          <span aria-live="polite">{new Intl.DateTimeFormat(locale === "zh" ? "zh-TW" : locale, { year: "numeric", month: "short" }).format(new Date(`${month}-01T00:00:00`))}</span>
          <button aria-label={tx(locale, "Next month")} className="focus-ring" onClick={() => { setMonth(shift(1)); close(); }} type="button"><ChevronRight size={18} /></button>
        </div>
      </header>

      {!data.envelopes.length && (
        <div className="envelopes__empty">
          <p>{c.empty}</p>
          {last.length > 0 && data.total === null && <button className="focus-ring envelopes__save" disabled={busy} onClick={() => void run(() => onSave(month, last.map(({ category, amount, currency, notes: note }) => ({ category, amount, currency, notes: note }))))} type="button">{c.reuse}</button>}
        </div>
      )}

      <div className="envelopes__grid">
        {data.envelopes.map((item) => {
          const name = expenseCategoryLabel(item.category, locale);
          return (
            <article className="envelope" key={item.category} style={{ "--paper": paper(item.category) } as React.CSSProperties}>
              <Drawing item={item} symbol={symbol} />
              {item.left < 0 && <p className="envelope__over">{c.over(money.fmtUsd(-item.left))}</p>}
              {editing === item.category ? (
                <div className="envelope__front is-open">
                  <AmountForm busy={busy} initial={shownAmount(item.amount)} label={`${name}・${c.amount}`} locale={locale} onCancel={close} onRemove={() => remove(item.category, name)} onSave={(amount) => save(item.category, amount)} removeLabel={c.remove} symbol={symbol} />
                </div>
              ) : (
                <button aria-label={`${c.edit(name)}，${item.left < 0 ? c.over(money.fmtUsd(-item.left)) : c.left(money.fmtUsd(item.left))}`} className="envelope__front" onClick={() => setEditing(item.category)} type="button">
                  {item.left >= 0 && <strong>{c.left(money.fmtUsd(item.left))}</strong>}
                  <span><b>{name}</b><small>{c.holds(money.fmtUsd(item.amount))}</small></span>
                </button>
              )}
            </article>
          );
        })}
        {editing === "new" ? (
          <NewEnvelope busy={busy} free={free} loose={data.loose} locale={locale} onCancel={close} onSave={save} symbol={symbol} taken={data.envelopes.map((item) => item.category)} />
        ) : (
          <button className="focus-ring envelopes__add" onClick={() => setEditing("new")} type="button">
            <Plus aria-hidden="true" size={22} /><b>{c.add}</b>
            {data.unassigned !== null && data.unassigned > 0.5 && <span>{c.unassigned(money.fmtUsd(data.unassigned))}</span>}
          </button>
        )}
      </div>
    </section>
  );
}

function Drawing({ item, symbol }: { item: Envelope; symbol: string | undefined }) {
  const count = item.left > 0 && item.amount > 0 ? Math.max(1, Math.ceil(item.left / item.amount * notes.length)) : 0;
  return (
    <svg aria-hidden="true" viewBox="0 0 320 236">
      <path d="M0,94L160,40L320,94Z" fill="var(--paper)" style={{ filter: "brightness(.6)" }} />
      <path d="M0,86H320V160H0Z" fill="var(--paper)" style={{ filter: "brightness(.5)" }} />
      {notes.slice(notes.length - count).map(([x, lean, rise], index) => (
        <g key={index} transform={`translate(${160 + x} ${150 - rise}) rotate(${lean})`}>
          <rect fill={index % 2 ? "#a9c9a2" : "#bcd8b2"} height="112" rx="3" stroke="#56795a" width="150" x="-75" y="-58" />
          <rect fill="none" height="98" opacity=".5" stroke="#56795a" width="136" x="-68" y="-51" />
          <circle cy="-22" fill="none" r="15" stroke="#56795a" />
          <text fill="#33553a" fontSize="14" fontWeight="700" textAnchor="middle" y="-17">{symbol}</text>
        </g>
      ))}
      <path d="M0,86L160,160L320,86V236H0Z" fill="var(--paper)" />
      <path d="M0,236L118,141M320,236L202,141" fill="none" opacity=".13" stroke="#000" strokeWidth="2" />
      <path d="M0,86L160,160L320,86" fill="none" opacity=".6" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

const cleanAmount = (value: string) => value.replaceAll(",", "").trim();

function AmountForm({ busy, initial, label, locale, removeLabel, symbol, onCancel, onRemove, onSave }: {
  busy: boolean; initial: string; label: string; locale: Locale; removeLabel: string; symbol: string | undefined; onCancel: () => void; onRemove?: () => void; onSave: (amount: string) => void;
}) {
  const c = envelopeCopy[locale];
  const [amount, setAmount] = useState(initial);
  return (
    <form
      className="envelopes__form"
      onKeyDown={(event) => { if (event.key === "Escape") onCancel(); }}
      onSubmit={(event) => {
        event.preventDefault();
        if (amount === initial && initial) onCancel();
        else if (Number(amount) > 0) onSave(amount);
      }}
    >
      <label><span>{label}</span><span className="envelopes__amount">{symbol}<input autoFocus className="focus-ring" inputMode="decimal" onChange={(event) => { const next = cleanAmount(event.target.value); if (/^\d{0,10}(\.\d{0,2})?$/.test(next)) setAmount(next); }} onFocus={(event) => event.target.select()} value={amount} /></span></label>
      <div>
        <button className="focus-ring envelopes__save" disabled={busy || !(Number(amount) > 0)} type="submit">{c.save}</button>
        <button className="focus-ring desk-link" onClick={onCancel} type="button">{c.cancel}</button>
        {onRemove && <button className="focus-ring desk-link" disabled={busy} onClick={onRemove} type="button">{removeLabel}</button>}
      </div>
    </form>
  );
}

function NewEnvelope({ busy, free, loose, locale, symbol, taken, onCancel, onSave }: {
  busy: boolean; free: string[]; loose: Map<string, number>; locale: Locale; symbol: string | undefined; taken: string[]; onCancel: () => void; onSave: (category: string, amount: string) => void;
}) {
  const c = envelopeCopy[locale];
  const money = useMoney();
  const ref = useRef<HTMLFormElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [amount, setAmount] = useState("");
  useEffect(() => { ref.current?.scrollIntoView({ block: "nearest" }); }, []);
  // Typing the name of a built-in kind means that kind, so its spending is counted.
  const known = expenseCategories.find((item) => expenseCategoryLabel(item.id, locale).toLowerCase() === text.trim().toLowerCase())?.id;
  const category = text.trim() ? known ?? typedCategory(text) : picked;
  const duplicate = category !== null && taken.includes(category);
  return (
    <form
      className="envelopes__new"
      onKeyDown={(event) => { if (event.key === "Escape") onCancel(); }}
      onSubmit={(event) => {
        event.preventDefault();
        if (category && !duplicate && Number(amount) > 0) onSave(category, amount);
      }}
      ref={ref}
    >
      <p>{c.pick}</p>
      <div className="envelopes__kinds">
        {free.map((id) => {
          const Icon = streamStyles[id]?.icon;
          return (
            <button aria-pressed={category === id} className="focus-ring" key={id} onClick={() => { setPicked(id); setText(""); }} type="button">
              {Icon && <Icon aria-hidden="true" size={17} />}{expenseCategoryLabel(id, locale)}{loose.has(id) && <small>{c.spent(money.fmtUsd(loose.get(id)!))}</small>}
            </button>
          );
        })}
      </div>
      <div className="envelopes__fields">
        <label><span>{c.own}</span><input className="input-control focus-ring" maxLength={20} onChange={(event) => setText(event.target.value)} placeholder={c.ownExample} value={text} /></label>
        <label><span>{c.amount}（{symbol}）</span><input className="input-control focus-ring" inputMode="decimal" onChange={(event) => { const next = cleanAmount(event.target.value); if (/^\d{0,10}(\.\d{0,2})?$/.test(next)) setAmount(next); }} value={amount} /></label>
        <button className="focus-ring envelopes__save" disabled={busy || !category || duplicate || !(Number(amount) > 0)} type="submit">{c.save}</button>
        <button className="focus-ring desk-link" onClick={onCancel} type="button">{c.cancel}</button>
      </div>
      {duplicate && <p className="text-rose" role="status">{c.taken}</p>}
    </form>
  );
}
