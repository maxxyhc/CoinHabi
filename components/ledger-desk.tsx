"use client";

import clsx from "clsx";
import { Coins, Ellipsis, Mail, Plus } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Cluster, SpendingWheel } from "@/components/ledger-cluster";
import type { DeskArt } from "@/components/ledger-desk-art";
import { RecordPlayerScene } from "@/components/ledger-players";
import { MonthGrid, categoryIcons, dateLocale, shortDate } from "@/components/ledger-scenes";
import { Bills, KindTabs, PlanFields, planArt } from "@/components/ledger-plan";
import { LedgerCurrencySelect } from "@/components/ledger-ui";
import { moneyLeftCopy } from "@/components/mobile-portfolio-app";
import { MoneyProvider, useMoney } from "@/components/money-context";
import { MonthReceipt, SpendingByCategory } from "@/components/month-receipt";
import { OtherCategoryInput } from "@/components/other-category-input";
import { currencyAmountToUsd } from "@/lib/calculations";
import { expenseCategories, expenseCategoryLabel, expenseInks, isOtherExpense, otherExpense } from "@/lib/expense-categories";
import { getMoneyLeft } from "@/lib/financial-summary";
import { tx } from "@/lib/i18n";
import { deskCopy, deskStyles, recordPlayers, type DeskStyle, type RecordPlayer } from "@/lib/ledger-desk-copy";
import { emptyPlan, isDebt, missingFrom, planFrom, recurringKinds, toDebtInput, toRecurringInput, type Plan, type PlanKind } from "@/lib/ledger-plan";
import { planCopy } from "@/lib/ledger-plan-copy";
import { createWholeMoney } from "@/lib/money";
import { buildPaymentSchedule, localDateKey, nextPayment } from "@/lib/payment-schedule";
import { guessCategory, parseQuickEntry } from "@/lib/quick-entry";
import type { CashflowTransaction, CashflowTransactionInput, Currency, Debt, DebtInput, Locale, MonthlyBudget, RecurringExpense, RecurringExpenseInput } from "@/lib/types";
import { totalBudgetCategory } from "@/lib/types";

const inkOf = expenseInks([]);
const INCOME_INK = "#166534";

const styleArt: Record<DeskStyle, React.ReactNode> = {
  typewriter: <><path d="M10 3h12v11H10z" fill="#fffdf5" /><path d="M12.5 6h7M12.5 9h5" stroke="#8b8570" strokeWidth="1.5" /><rect fill="#23262c" height="4" rx="2" width="26" x="3" y="12" /><path d="M6 16h20l3 12H3z" fill="#37766e" /><path d="M8 20.5h.1M12 20.5h.1M16 20.5h.1M20 20.5h.1M24 20.5h.1M10 24.5h12" stroke="#fdfaf1" strokeLinecap="round" strokeWidth="2.4" /></>,
  jar: <><rect fill="#b8923a" height="5" rx="1.5" width="16" x="8" y="2" /><rect fill="#a9c6d2" height="22" rx="6" width="22" x="5" y="7" /><g fill="#e2b53c" stroke="#8f6714"><circle cx="11" cy="24" r="3.5" /><circle cx="18" cy="24.5" r="3.5" /><circle cx="14.5" cy="18.5" r="3.5" /><circle cx="21.5" cy="19" r="3.5" /></g></>,
  record: <><rect fill="#8a5a31" height="26" rx="3" width="30" x="1" y="3" /><circle cx="13.5" cy="16" fill="#17181c" r="11" /><path d="M13.5 16V5a11 11 0 0 1 10.5 7.700z" fill="#b4532f" /><circle cx="13.5" cy="16" fill="#f3e4b5" r="3.6" /><path d="M27 7v10l-4 5" fill="none" stroke="#e3e7ec" strokeLinecap="round" strokeWidth="2" /></>,
  cluster: <><circle cx="16" cy="16" fill="#101317" r="13.5" stroke="#a3abb5" strokeWidth="2" /><path d="M7.5 22.5A11 11 0 0 1 16 5.5" fill="none" stroke="#fff" strokeDasharray="1.5 2.5" strokeWidth="2.5" /><path d="M16 5.5a10.5 10.5 0 0 1 8.5 17" fill="none" stroke="#ef4a3c" strokeWidth="2.5" /><path d="M16 16l6-7" stroke="#ff6a4d" strokeLinecap="round" strokeWidth="2.5" /><circle cx="16" cy="16" fill="#8b929d" r="2.5" /></>,
};

/** Small objects in the page's own toolbar; the chosen one is lit. */
export function DeskStyleSwitch({ locale, style, onChange }: { locale: Locale; style: DeskStyle; onChange: (style: DeskStyle) => void }) {
  const c = deskCopy[locale];
  return (
    <div aria-label={c.chooseStyle} className="desk-switch" role="group">
      {deskStyles.map((item) => (
        <button aria-pressed={item === style} className="focus-ring" key={item} onClick={() => onChange(item)} type="button">
          <svg aria-hidden="true" viewBox="0 0 32 32">{styleArt[item]}</svg>{c.styles[item]}
        </button>
      ))}
    </div>
  );
}

type EntryProps = {
  demo: boolean;
  editingId: string | null;
  form: CashflowTransactionInput;
  ledgerCurrency: Currency;
  locale: Locale;
  /** Envelopes the user named, offered as categories so spending reaches them. */
  ownCategories: string[];
  /** Counts how often a bill or debt was opened in the form, which then comes into view. */
  opens: number;
  plan: Plan;
  saves: number;
  saving: boolean;
  onDelete: () => void;
  onPlan: (change: Partial<Plan>) => void;
  onReset: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => Promise<void>;
  onUpdateForm: <K extends keyof CashflowTransactionInput>(key: K, value: CashflowTransactionInput[K]) => void;
};

/** The desktop ledger drawn as one of four objects. Entry, receipt, calendar and bills are the same in all of them. */
export function LedgerDesk(props: Omit<EntryProps, "opens" | "ownCategories" | "plan" | "saves" | "onDelete" | "onPlan" | "onSave"> & {
  budgets: MonthlyBudget[];
  debts: Debt[];
  recurringExpenses: RecurringExpense[];
  style: DeskStyle;
  transactions: CashflowTransaction[];
  onDelete: (id: string) => void;
  onDeleteDebt: (id: string) => Promise<void>;
  onDeleteRecurring: (id: string) => Promise<void>;
  onEdit: (transaction: CashflowTransaction) => void;
  onLedgerCurrencyChange: (currency: Currency) => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => Promise<boolean>;
  onSaveDebt: (record: DebtInput, id: string | null) => Promise<boolean>;
  onSaveRecurring: (record: RecurringExpenseInput, id: string | null) => Promise<boolean>;
}) {
  const ledgerMoney = useMoney();
  const money = useMemo(() => createWholeMoney(ledgerMoney), [ledgerMoney]);
  return <MoneyProvider money={money}><Desk {...props} /></MoneyProvider>;
}

function Desk({ budgets, debts, recurringExpenses, style, transactions, onDelete, onDeleteDebt, onDeleteRecurring, onEdit, onLedgerCurrencyChange, onSave, onSaveDebt, onSaveRecurring, ...entry }: React.ComponentProps<typeof LedgerDesk>) {
  const { demo, editingId, form, ledgerCurrency, locale, onUpdateForm } = entry;
  const money = useMoney();
  const c = deskCopy[locale];
  const leftCopy = moneyLeftCopy[locale];
  const todayKey = localDateKey(new Date());
  const [selectedDate, setSelectedDate] = useState(editingId ? form.transaction_date : todayKey);
  const [month, setMonth] = useState(() => monthOf(selectedDate));
  const [filter, setFilter] = useState<string | null>(null);
  const [saves, setSaves] = useState(0);
  const [plan, setPlan] = useState(emptyPlan);
  const [opens, setOpens] = useState(0);
  const [player, setPlayer] = useState<RecordPlayer>(() => recordPlayers.find((item) => item === window.localStorage.getItem("recordPlayer")) ?? "walnut");

  // The record being written always belongs to the day picked on the calendar.
  useEffect(() => {
    if (form.transaction_date !== selectedDate) onUpdateForm("transaction_date", selectedDate);
  }, [form.transaction_date, onUpdateForm, selectedDate]);

  const monthKey = localDateKey(month).slice(0, 7);
  const expenses = transactions.filter((row) => row.transaction_type === "expense" && row.transaction_date.startsWith(monthKey));
  const usd = (row: CashflowTransaction) => currencyAmountToUsd(row.amount, row.currency, money.fx);
  // The drawings have little room, and the currency is written beside them.
  const short = (value: number) => money.fmtUsd(value).replace(/^(-?)[A-Z]+(?=[^\dA-Z])/, "$1");
  const ink = expenseInks(transactions);
  const sums = new Map<string, { usd: number; count: number }>();
  for (const row of expenses) {
    const sum = sums.get(row.category) ?? { usd: 0, count: 0 };
    sums.set(row.category, { usd: sum.usd + usd(row), count: sum.count + 1 });
  }
  const categories = [...sums].filter(([, sum]) => sum.usd > 0).sort((a, b) => b[1].usd - a[1].usd).map(([id, sum]) => ({
    id, ...sum, amount: short(sum.usd), ink: ink(id), Icon: categoryIcons[id] ?? Ellipsis, label: id === otherExpense ? c.other : expenseCategoryLabel(id, locale),
  }));
  const moneyLeft = getMoneyLeft(transactions, budgets, monthKey, money.fx);
  const dates = Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1));
  const schedule = buildPaymentSchedule(dates, recurringExpenses, debts);
  const isCurrentMonth = todayKey.startsWith(monthKey);

  function selectDate(date: string) {
    setSelectedDate(date);
    setMonth(monthOf(date));
    setFilter(null);
  }

  function changeMonth(offset: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setFilter(null);
    setMonth(next);
    // Looking at another month must not move the record being edited.
    if (editingId) return;
    const key = localDateKey(next);
    setSelectedDate(todayKey.startsWith(key.slice(0, 7)) ? todayKey : key);
  }

  const art: DeskArt = {
    available: moneyLeft.available,
    c,
    categories,
    currencySelect: <LedgerCurrencySelect inline locale={locale} value={ledgerCurrency} onChange={onLedgerCurrencyChange} />,
    days: dates.map((date, index) => {
      const key = localDateKey(date);
      const spent = expenses.filter((row) => row.transaction_date === key).reduce((sum, row) => sum + usd(row), 0);
      return { amount: short(spent), day: index + 1, due: schedule.has(key), key, today: key === todayKey, usd: spent };
    }),
    daysPassed: isCurrentMonth ? Number(todayKey.slice(8)) : monthKey < todayKey ? dates.length : 0,
    filter,
    left: {
      amount: short(Math.abs(moneyLeft.left)),
      basis: `${moneyLeft.basis === "budget" ? leftCopy.budget : leftCopy.income} ${short(moneyLeft.available)}`,
      label: moneyLeft.left < 0 ? c.over : c.left,
      over: moneyLeft.left < 0,
    },
    monthName: month.toLocaleDateString(dateLocale(locale), { month: "long" }),
    saves,
    selectedDate,
    spent: { amount: short(moneyLeft.spent), usd: moneyLeft.spent },
    onFilter: setFilter,
    onSelectDate: selectDate,
  };

  function closePlan() {
    entry.onReset();
    setPlan(emptyPlan);
    setOpens(0);
    selectDate(todayKey);
  }

  /** Puts a saved bill or debt in the form, or an empty one of that kind. */
  function openPlan(target: RecurringExpense | Debt | PlanKind) {
    entry.onReset();
    setOpens((count) => count + 1);
    if (typeof target === "string") {
      setPlan({ ...emptyPlan, kind: target });
      return;
    }
    const due = { ...target, is_active: true };
    const date = (isDebt(due) ? nextPayment(todayKey, [], [due]) : nextPayment(todayKey, [due], []))?.date ?? todayKey;
    const amount = isDebt(target) ? target.minimum_payment : target.amount;
    setPlan(planFrom(target, date));
    onUpdateForm("description", target.name);
    onUpdateForm("amount", amount ? String(amount) : "");
    onUpdateForm("currency", target.currency);
    onUpdateForm("notes", target.notes ?? "");
    selectDate(date);
  }

  const ownCategories = budgets
    .filter((budget) => budget.month.slice(0, 7) === form.transaction_date.slice(0, 7) && budget.category !== totalBudgetCategory && budget.category !== otherExpense && isOtherExpense(budget.category))
    .map((budget) => budget.category);
  const entryProps: EntryProps = {
    ...entry,
    opens,
    ownCategories,
    plan,
    saves,
    onDelete: async () => {
      if (editingId) onDelete(editingId);
      else if (plan.source && window.confirm(planCopy[locale].ask(plan.source.name))) {
        await (isDebt(plan.source) ? onDeleteDebt : onDeleteRecurring)(plan.source.id);
        closePlan();
      }
    },
    onPlan: (change) => setPlan((current) => ({ ...current, ...change })),
    onSave: async (event) => {
      if (plan.kind !== "once") {
        const id = plan.source?.id ?? null;
        if (!await (plan.kind === "debt" ? onSaveDebt(toDebtInput(form, plan), id) : onSaveRecurring(toRecurringInput(form, plan), id))) return;
        closePlan();
      } else {
        if (!await onSave(event)) return;
        // Back to the day's own month, in case another one was being looked at.
        selectDate(selectedDate);
        setOpens(0);
      }
      setSaves((count) => count + 1);
    },
    onReset: () => {
      if (plan.source) return closePlan();
      selectDate(selectedDate);
      entry.onReset();
    },
  };
  // A fresh form after every save, and when another record is opened for editing.
  const entryKey = `${editingId}-${opens}-${saves}`;
  const calendar = (
    <section className="desk-calendar">
      <MonthGrid debts={debts} locale={locale} month={month} recurringExpenses={recurringExpenses} selectedDate={selectedDate} transactions={transactions} onMonth={changeMonth} onSelectDate={selectDate} />
    </section>
  );
  const activeBills = recurringExpenses.filter((item) => item.is_active);
  const perMonth = activeBills.reduce((sum, item) => sum + currencyAmountToUsd(item.amount, item.currency, money.fx) / (item.frequency === "yearly" ? 12 : 1), 0);
  const owed = debts.filter((item) => item.is_active).reduce((sum, item) => sum + currencyAmountToUsd(item.remaining_principal, item.currency, money.fx), 0);
  const p = planCopy[locale];
  const bills = (
    <>
      <Bills
        editingId={plan.source?.id}
        items={recurringExpenses.map((item) => ({
          active: item.is_active, amount: money.fmtAmountFull(item.amount, item.currency), date: nextPayment(todayKey, [item], [])?.date, id: item.id, name: item.name,
          detail: [item.frequency === "yearly" && p.yearly, item.is_subscription && p.categories.subscription, item.is_subscription && item.usage_status && item.usage_status !== "active" && p.usage[item.usage_status]].filter(Boolean).join("・"),
          onEdit: () => openPlan(item),
        }))}
        kind="recurring" locale={locale} total={p.perMonth(money.fmtUsd(perMonth))} onAdd={() => openPlan("monthly")}
      />
      <Bills
        editingId={plan.source?.id}
        items={debts.map((item) => ({
          active: item.is_active, amount: item.minimum_payment > 0 ? money.fmtAmountFull(item.minimum_payment, item.currency) : "", date: nextPayment(todayKey, [], [item])?.date, id: item.id, name: item.name,
          detail: [item.remaining_principal > 0 && p.owed(money.fmtAmountFull(item.remaining_principal, item.currency)), item.interest_rate > 0 && `${item.interest_rate}%`].filter(Boolean).join("・"),
          paid: item.original_principal > item.remaining_principal && item.remaining_principal > 0 ? 1 - item.remaining_principal / item.original_principal : undefined,
          onEdit: () => openPlan(item),
        }))}
        kind="debts" locale={locale} total={owed > 0 ? p.owed(money.fmtUsd(owed)) : ""} onAdd={() => openPlan("debt")}
      />
    </>
  );
  const receiptProps = {
    locale, month, recurringExpenses, selectedDate, transactions,
    onEdit: demo ? undefined : (row: CashflowTransaction) => {
      selectDate(row.transaction_date);
      setPlan(emptyPlan);
      onEdit(row);
    },
  };
  const receipt = (chart: boolean) => <MonthReceipt {...receiptProps} category={filter} chart={chart} onShowAll={() => setFilter(null)} />;
  const slip = (
    <section className="desk-slip">
      <h2>{style === "jar" ? c.titles.jar : c.titles.record}</h2>
      <Entry {...entryProps} action={c.actions[style]} key={entryKey} />
    </section>
  );

  return (
    <div className="desk" lang={locale}>
      {/* Only Chinese uses the handwriting font. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {locale === "zh" && <link href="https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@400;700&display=swap" rel="stylesheet" />}

      {style === "typewriter" && (
        <div className="desk-type">
          <div className="desk-type__calendar">{calendar}</div>
          <div className="desk-type__machine">
            <section className="desk-sheet">
              <div className="desk-sheet__sums">
                <p>{art.left.label} {art.currencySelect}</p>
                <b className={clsx("desk-hand", art.left.over && "is-over")}>{art.left.amount}</b>
                <p className="month-receipt__muted text-[13px]">{art.left.basis}</p>
                <div className="month-receipt__rule" />
                <p className="flex justify-between text-sm"><span>{tx(locale, "Income")}</span><span className="month-receipt__income">+{money.fmtUsd(transactions.filter((row) => row.transaction_type === "income" && row.transaction_date.startsWith(monthKey)).reduce((sum, row) => sum + usd(row), 0))}</span></p>
                <p className="flex justify-between text-lg font-semibold"><span>{c.spent}</span><span>{money.fmtUsd(moneyLeft.spent)}</span></p>
                <SpendingByCategory expenses={expenses} ink={ink} locale={locale} />
              </div>
              <MonthReceipt {...receiptProps}><TypedLine form={form} locale={locale} /></MonthReceipt>
            </section>
            <div aria-hidden="true" className="desk-roller" />
            <TypeMachine {...entryProps} key={entryKey} />
          </div>
          <div className="desk-type__bills">{bills}</div>
        </div>
      )}

      {(style === "jar" || style === "record") && (
        <SplitDesk receipt={receipt(style === "jar" || player === "gramophone")} resetKey={`${style}-${player}`}>
          {style === "jar" ? <Jar art={art} /> : (
            <RecordPlayerScene art={art} player={player} onPlayer={(next) => {
              setPlayer(next);
              setFilter(null);
              window.localStorage.setItem("recordPlayer", next);
            }} />
          )}
          <div className={clsx("desk-below", `is-${style === "jar" ? style : player}`)}>{slip}{calendar}</div>
          <div className="desk-bills">{bills}</div>
        </SplitDesk>
      )}

      {style === "cluster" && (
        <>
          <Cluster art={art} isCurrentMonth={isCurrentMonth} />
          <div className="desk-drive">
            <div>
              <section className="desk-console">
                <h2>{c.titles.cluster}</h2>
                <Entry {...entryProps} action={<>START<br />{c.actions.cluster}</>} key={entryKey} />
              </section>
              {calendar}
            </div>
            <div className="desk-drive__receipt">{receipt(false)}</div>
            <div className="desk-drive__side">{bills}<SpendingWheel art={art} /></div>
          </div>
        </>
      )}
    </div>
  );
}

function monthOf(date: string) {
  return new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, 1);
}

/** The receipt stays in view on the right while the left side scrolls on its own. */
function SplitDesk({ children, receipt, resetKey }: { children: React.ReactNode; receipt: React.ReactNode; resetKey: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const desk = ref.current;
    if (!desk) return;
    const fit = () => {
      desk.style.removeProperty("height");
      desk.style.removeProperty("--rows");
      // A narrow page is a single column and scrolls as a whole.
      if (getComputedStyle(desk).gridTemplateColumns.split(" ").length < 2) return;
      const height = Math.max(420, window.innerHeight - desk.getBoundingClientRect().top - window.scrollY - 24);
      desk.style.height = `${height}px`;
      // The list takes the spare height in whole rows.
      desk.style.setProperty("--rows", "0px");
      const rest = desk.querySelector(".month-receipt")?.scrollHeight ?? 0;
      desk.style.setProperty("--rows", `${Math.max(136, Math.floor((height - rest - 20) / 34) * 34)}px`);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  });
  useEffect(() => { paneRef.current?.scrollTo({ top: 0 }); }, [resetKey]);
  return (
    <div className="desk-split" ref={ref}>
      <div className="desk-split__pane" ref={paneRef}>{children}</div>
      <div className="desk-split__receipt">{receipt}</div>
    </div>
  );
}

/** What is left as coins in the jar, what is spent as stacks beside it. */
function Jar({ art }: { art: DeskArt }) {
  const coins = art.available > 0 ? Math.max(0, Math.round((1 - art.spent.usd / art.available) * 54)) : 0;
  const stacks = art.categories.slice(0, 9);
  // Nine stacks of long amounts would otherwise run into each other.
  const amountSize = Math.max(11, Math.min(13, 760 / (stacks.length * Math.max(...stacks.map((category) => category.amount.length)))));
  return (
    <section className="desk-shelf">
      <div className="desk-jar">
        <i aria-hidden="true" className="desk-jar__lid" />
        <div aria-hidden="true" className="desk-jar__glass">{Array.from({ length: coins }, (_, index) => <i key={index} />)}</div>
        <div className="desk-jar__label">
          <span>{art.left.label} {art.currencySelect}</span>
          <b className={clsx("desk-hand", art.left.over && "is-over")} style={{ fontSize: Math.min(27, 210 / art.left.amount.length) }}>{art.left.amount}</b>
          <span className="month-receipt__muted">{art.left.basis}</span>
        </div>
      </div>
      <div className="desk-stacks">
        {stacks.map((category) => (
          <button aria-pressed={art.filter === category.id} className="focus-ring" key={category.id} onClick={() => art.onFilter(art.filter === category.id ? null : category.id)} style={{ "--hue": category.ink } as React.CSSProperties} type="button">
            <span style={{ fontSize: amountSize }}>{category.amount}</span>
            <span aria-hidden="true" className="desk-stacks__pile">{Array.from({ length: Math.max(1, Math.round(category.usd / stacks[0].usd * 15)) }, (_, index) => <i key={index} />)}</span>
            <span className="desk-stacks__name">{category.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** One key per category, income last. A repeating bill has its own set, and a debt picks its type from a list. */
function CategoryKeys({ form, locale, ownCategories, plan, round = false, onPick, onPlan, onUpdateForm }: Pick<EntryProps, "form" | "locale" | "ownCategories" | "plan" | "onPlan" | "onUpdateForm"> & { round?: boolean; onPick?: () => void }) {
  const c = deskCopy[locale];
  const income = form.transaction_type === "income";
  if (plan.kind === "debt") return null;
  if (plan.kind !== "once") {
    return (
      <div aria-label={tx(locale, "Category")} className={round ? "desk-keys is-round" : "desk-keys"} role="group">
        {recurringKinds.map((id) => {
          const { Icon, ink } = planArt[id];
          return <button aria-pressed={plan.category === id} className="focus-ring" key={id} onClick={() => onPlan({ category: id })} style={{ "--hue": ink } as React.CSSProperties} type="button"><em><Icon aria-hidden="true" size={round ? 23 : 17} /></em>{planCopy[locale].categories[id]}</button>;
        })}
      </div>
    );
  }
  const keys = [
    ...expenseCategories.map(({ id }) => ({ id: id as string, Icon: categoryIcons[id] ?? Ellipsis, ink: inkOf(id), label: id === otherExpense ? c.other : expenseCategoryLabel(id, locale), on: !income && (form.category === id || (id === otherExpense && isOtherExpense(form.category) && !ownCategories.includes(form.category))) })),
    ...ownCategories.map((id) => ({ id, Icon: Mail, ink: inkOf(id), label: id, on: !income && form.category === id })),
    { id: "income", Icon: Coins, ink: INCOME_INK, label: tx(locale, "Income"), on: income },
  ];
  return (
    <div aria-label={tx(locale, "Category")} className={round ? "desk-keys is-round" : "desk-keys"} role="group">
      {keys.map(({ id, Icon, ink, label, on }) => (
        <button
          aria-pressed={on}
          className="focus-ring"
          key={id}
          onClick={() => {
            onPick?.();
            if (on) return;
            if (id === "income") onUpdateForm("transaction_type", "income");
            else {
              if (income) onUpdateForm("transaction_type", "expense");
              onUpdateForm("category", id);
            }
          }}
          style={{ "--hue": ink } as React.CSSProperties}
          type="button"
        >
          <em><Icon aria-hidden="true" size={round ? 23 : 17} /></em>{label}
        </button>
      ))}
    </div>
  );
}

/** What a category still needs: which income, or a name typed under "Other". */
function CategoryDetail({ form, locale, ownCategories, onUpdateForm }: Pick<EntryProps, "form" | "locale" | "ownCategories" | "onUpdateForm">) {
  const c = deskCopy[locale];
  if (form.transaction_type === "income") {
    return (
      <select aria-label={tx(locale, "Category")} className="input-control focus-ring w-full px-3" onChange={(event) => onUpdateForm("category", event.target.value)} value={form.category}>
        {Object.entries(c.incomes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    );
  }
  return isOtherExpense(form.category) && !ownCategories.includes(form.category) ? <OtherCategoryInput category={form.category} locale={locale} onChange={(category) => onUpdateForm("category", category)} /> : null;
}

function NoteAndEdit({ demo, editingId, form, locale, plan, onDelete, onReset, onUpdateForm }: EntryProps) {
  const c = deskCopy[locale];
  const editing = Boolean(editingId || plan.source);
  const [open, setOpen] = useState(Boolean(form.notes));
  return (
    <>
      {open && <input aria-label={tx(locale, "Notes")} autoFocus={!form.notes} className="input-control focus-ring w-full px-3" onChange={(event) => onUpdateForm("notes", event.target.value)} placeholder={tx(locale, "Notes")} value={form.notes} />}
      <div className="desk-entry__links">
        {!open && <button className="focus-ring desk-link" onClick={() => setOpen(true)} type="button"><Plus aria-hidden="true" size={14} />{c.note}</button>}
        {editing && <button className="focus-ring desk-link" onClick={onReset} type="button">{c.cancel}</button>}
        {editing && !demo && <button className="focus-ring desk-link" onClick={onDelete} type="button">{c.remove}</button>}
      </div>
    </>
  );
}

/** Brings the form into view for an edit, and back under the cursor after a save. */
function useEntryFocus(ref: React.RefObject<HTMLInputElement | null>, opened: boolean, saves: number) {
  useEffect(() => {
    if (!opened && !saves) return;
    ref.current?.focus({ preventScroll: true });
    if (opened) ref.current?.closest("form")?.scrollIntoView({ behavior: "smooth", block: "center" });
    // Runs once for each form: the parent gives every record its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function Hint({ form, locale, missing, plan }: Pick<EntryProps, "form" | "locale" | "plan"> & { missing: ReturnType<typeof missingFrom> }) {
  const date = shortDate(form.transaction_date);
  return (
    <p className={clsx("desk-entry__hint", missing && "is-missing")} role="status">
      {missing === "name" ? planCopy[locale].needName
        : missing ? deskCopy[locale].needAmount
          : plan.kind === "once" ? deskCopy[locale].onDate(date) : planCopy[locale].due[plan.kind](date, Number(form.transaction_date.slice(8)))}
    </p>
  );
}

function Entry(props: EntryProps & { action: React.ReactNode }) {
  const { action, editingId, form, ledgerCurrency, locale, opens, plan, saves, saving, onPlan, onSave, onUpdateForm } = props;
  const c = deskCopy[locale];
  const [tried, setTried] = useState(false);
  const what = plan.kind === "once" ? c.what : planCopy[locale].name;
  const amountLabel = plan.kind === "debt" ? planCopy[locale].payment : c.amount;
  const nameRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  useEntryFocus(nameRef, Boolean(editingId || opens), saves);
  return (
    <form
      className="desk-entry"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const lacks = missingFrom(form, plan.kind);
        setTried(true);
        if (!lacks) void onSave(event);
        else (lacks === "name" ? nameRef : amountRef).current?.focus();
      }}
    >
      {!editingId && <KindTabs income={form.transaction_type === "income"} locale={locale} plan={plan} onPlan={onPlan} />}
      <Hint form={form} locale={locale} missing={tried ? missingFrom(form, plan.kind) : null} plan={plan} />
      <div className="desk-entry__line">
        <input aria-label={what} className="input-control focus-ring" onChange={(event) => onUpdateForm("description", event.target.value)} placeholder={what} ref={nameRef} value={form.description} />
        <label>
          <input
            aria-label={`${amountLabel} ${form.currency}`}
            className="input-control focus-ring"
            inputMode="decimal"
            onChange={(event) => {
              const amount = event.target.value.replaceAll(",", "").trim();
              if (/^\d*\.?\d*$/.test(amount)) onUpdateForm("amount", amount);
            }}
            placeholder={amountLabel}
            ref={amountRef}
            value={form.amount}
          />
          {form.currency !== ledgerCurrency && <small>{form.currency}</small>}
        </label>
      </div>
      <CategoryKeys form={form} locale={locale} ownCategories={props.ownCategories} plan={plan} onPlan={onPlan} onUpdateForm={onUpdateForm} />
      {plan.kind === "once" ? <CategoryDetail form={form} locale={locale} ownCategories={props.ownCategories} onUpdateForm={onUpdateForm} /> : <PlanFields locale={locale} plan={plan} onPlan={onPlan} />}
      <NoteAndEdit {...props} />
      <button className="focus-ring desk-entry__save" disabled={saving} type="submit">{editingId || plan.source ? c.update : plan.kind === "once" ? action : planCopy[locale].save}</button>
    </form>
  );
}

/** The line on the paper, as it is being typed. */
function TypedLine({ form, locale }: { form: CashflowTransactionInput; locale: Locale }) {
  const money = useMoney();
  const c = deskCopy[locale];
  return (
    <p aria-hidden="true" className="desk-typed">
      <span>{form.description || (form.amount ? "" : c.typeHere)}<i /></span>
      <span>{Number(form.amount) > 0 && money.fmtAmountFull(Number(form.amount), form.currency)}</span>
    </p>
  );
}

/** "Lunch 120" and Enter. The category is guessed until a key is pressed. */
function TypeMachine(props: EntryProps) {
  const { editingId, form, ledgerCurrency, locale, opens, plan, saves, saving, onPlan, onSave, onUpdateForm } = props;
  const c = deskCopy[locale];
  const [line, setLine] = useState(() => `${form.description} ${form.amount}`.trim());
  const [picked, setPicked] = useState(Boolean(editingId));
  const [tried, setTried] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEntryFocus(ref, Boolean(editingId || opens), saves);
  return (
    <form
      className="desk-machine"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const lacks = missingFrom(form, plan.kind);
        setTried(true);
        if (!lacks) void onSave(event);
        else ref.current?.focus();
      }}
    >
      {!editingId && <KindTabs income={form.transaction_type === "income"} locale={locale} plan={plan} onPlan={onPlan} />}
      <div className="desk-machine__line">
        <input
          aria-label={`${c.what} ${c.amount} ${form.currency}`}
          autoComplete="off"
          className="focus-ring"
          onChange={(event) => {
            setLine(event.target.value);
            const { amount, description } = parseQuickEntry(event.target.value);
            onUpdateForm("description", description);
            onUpdateForm("amount", amount);
            const guess = picked || form.transaction_type === "income" ? null : guessCategory(description);
            if (guess && guess !== form.category) onUpdateForm("category", guess);
          }}
          placeholder={plan.kind === "once" ? c.typeExample : planCopy[locale].examples[plan.kind]}
          ref={ref}
          value={line}
        />
        {form.currency !== ledgerCurrency && <small>{form.currency}</small>}
      </div>
      <Hint form={form} locale={locale} missing={tried ? missingFrom(form, plan.kind) : null} plan={plan} />
      <CategoryKeys form={form} locale={locale} ownCategories={props.ownCategories} onPick={() => setPicked(true)} plan={plan} onPlan={onPlan} onUpdateForm={onUpdateForm} round />
      {plan.kind === "once" ? <CategoryDetail form={form} locale={locale} ownCategories={props.ownCategories} onUpdateForm={onUpdateForm} /> : <PlanFields locale={locale} plan={plan} onPlan={onPlan} />}
      <NoteAndEdit {...props} />
      <button className="focus-ring desk-machine__bar" disabled={saving} type="submit">{editingId || plan.source ? c.update : plan.kind === "once" ? c.actions.typewriter : planCopy[locale].save}</button>
    </form>
  );
}
