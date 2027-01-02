"use client";

import clsx from "clsx";
import {
  Bus, ChevronLeft, ChevronRight, Coins, Ellipsis, GraduationCap, Heart, House, Pencil, Plus, ShoppingBag, Soup, Ticket, Trash2, TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { financialCopy } from "@/components/financial-summary-copy";
import { useMoney } from "@/components/money-context";
import { currencyAmountToUsd } from "@/lib/calculations";
import { expenseInks } from "@/lib/expense-categories";
import { tx } from "@/lib/i18n";
import { ledgerCopy, ledgerStyles, type LedgerStyle } from "@/lib/ledger-copy";
import { buildPaymentSchedule, localDateKey, nextPayment } from "@/lib/payment-schedule";
import type { CashflowTransaction, Debt, Locale, RecurringExpense } from "@/lib/types";

export type LedgerSection = "transactions" | "recurring" | "debts";

type SceneProps = {
  assetValue: number;
  currencySelect: React.ReactNode;
  debts: Debt[];
  demo: boolean;
  left: { label: string; amount: string; over: boolean; spent: string; basis: string };
  locale: Locale;
  month: Date;
  receipt: React.ReactNode;
  recurringExpenses: RecurringExpense[];
  section: LedgerSection;
  selectedDate: string;
  styleSwitch: React.ReactNode;
  transactions: CashflowTransaction[];
  onAdd: () => void;
  onAddDebt: () => void;
  onAddRecurring: () => void;
  onDeleteDebt: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
  onEditDebt: (debt: Debt) => void;
  onEditRecurring: (expense: RecurringExpense) => void;
  onMonth: (offset: number) => void;
  onOpenHistory: () => void;
  onSection: (section: LedgerSection) => void;
  onSelectDate: (date: string) => void;
};

export const categoryIcons: Record<string, LucideIcon> = {
  food: Soup, transport: Bus, housing: House, shopping: ShoppingBag, entertainment: Ticket, health: Heart, education: GraduationCap, investment: TrendingUp,
};
export const dateLocale = (locale: Locale) => locale === "zh" ? "zh-TW" : locale;
export const shortDate = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

/** Two little objects; the chosen one is picked up. */
export function LedgerStyleSwitch({ locale, style, onChange }: { locale: Locale; style: LedgerStyle; onChange: (style: LedgerStyle) => void }) {
  const c = ledgerCopy[locale];
  const objects: Record<LedgerStyle, React.ReactNode> = {
    fridge: (
      <>
        <rect fill="#cfdadb" height="46" rx="5" width="34" x="15" y="4" />
        <path d="M15 19h34" stroke="#8b999b" strokeWidth="2" />
        <path d="M44 9v6m0 9v12" stroke="#7e8c8f" strokeLinecap="round" strokeWidth="3" />
        <path d="M20 25h11v14l-2-1.5-2 1.5-2-1.5-2 1.5-3-1.5z" fill="#fffdf5" /><path d="M33 24h7v8h-7z" fill="#fbe38a" />
        <circle cx="25.5" cy="25" fill="#c3251d" r="2.5" /><circle cx="36.5" cy="24" fill="#2b62b8" r="2" />
      </>
    ),
    planner: (
      <>
        <path d="M47 11h7v9h-7z" fill="#b3261e" /><path d="M47 22h7v9h-7z" fill="#47705f" /><path d="M47 33h7v9h-7z" fill="#4b5fb8" />
        <rect fill="#fdfaf1" height="44" rx="3" width="37" x="12" y="5" />
        <path d="M17 11v.1M17 18v.1M17 25v.1M17 32v.1M17 39v.1" stroke="#3a3f48" strokeLinecap="round" strokeWidth="3.5" />
        <path d="M23 13h12" stroke="#b3261e" strokeWidth="3" />
        <path d="M23 20h5v5h-5zm8 0h5v5h-5zm8 0h5v5h-5zM23 29h5v5h-5zm16 0h5v5h-5zM23 38h5v5h-5zm8 0h5v5h-5z" fill="#dcd3bc" />
        <circle cx="33.5" cy="31.5" fill="none" r="4" stroke="#c3251d" strokeWidth="2" />
      </>
    ),
  };
  return (
    <div aria-label={c.chooseStyle} className="earnings-switch ledger-switch" role="group">
      {ledgerStyles.map((item) => (
        <button aria-pressed={item === style} className="focus-ring" key={item} onClick={(event) => {
          // The switch sits at the bottom; the new look starts at the top.
          event.currentTarget.closest(".mobile-app-scroll")?.scrollTo({ top: 0 });
          onChange(item);
        }} type="button">
          <svg aria-hidden="true" viewBox="0 0 64 54">{objects[item]}</svg>
          <span>{c.styles[item]}</span>
        </button>
      ))}
    </div>
  );
}

/** Receipt, calendar and bills, held on a fridge door by magnets. */
export function LedgerFridge(props: SceneProps) {
  const { currencySelect, debts, left, locale, receipt, recurringExpenses, section, selectedDate, styleSwitch, onAdd, onOpenHistory, onSection } = props;
  const c = ledgerCopy[locale];
  const notes = [
    { id: "recurring" as const, label: c.recurring, count: recurringExpenses.filter((item) => item.is_active).length, next: nextPayment(selectedDate, recurringExpenses, []) },
    { id: "debts" as const, label: c.debts, count: debts.filter((item) => item.is_active).length, next: nextPayment(selectedDate, [], debts) },
  ];
  return (
    <div className="ledger-scene ledger-fridge" lang={locale}>
      <div className="ledger-board">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 text-sm">{left.label}{currencySelect}</p>
          <button className="focus-ring block w-full text-left" onClick={onOpenHistory} type="button">
            <span className={clsx("ledger-hand ledger-board__amount", left.over && "is-over")}>{left.amount}</span>
            <span className="block text-[13px] leading-5">{left.spent}<br />{left.basis}</span>
          </button>
        </div>
        <button className="focus-ring ledger-board__pen" onClick={onAdd} type="button"><Plus aria-hidden="true" size={17} />{c.add}</button>
      </div>
      <span aria-hidden="true" className="ledger-fridge__seam"><i className="ledger-fridge__handle" /></span>

      {section === "transactions" ? (
        <div className="ledger-fridge__notes">
          <section aria-label={c.calendar} className="ledger-sheet">
            <i aria-hidden="true" className="ledger-magnet" />
            <MonthGrid {...props} />
          </section>
          {notes.map(({ id, label, count, next }) => (
            <button className={clsx("focus-ring ledger-pin", `is-${id}`)} key={id} onClick={() => onSection(id)} type="button">
              <i aria-hidden="true" className="ledger-magnet" />
              <span className="block">{label}</span>
              {next ? <><b>{shortDate(next.date)}</b><PinAmount item={next.item} /><span className="block break-words">{next.item.name}</span></> : <b>{c.empty}</b>}
              {count > 1 && <span className="block">{c.more(count - 1)}</span>}
            </button>
          ))}
        </div>
      ) : (
        <section className={clsx("ledger-bills", `is-${section}`)}>
          <i aria-hidden="true" className="ledger-magnet" />
          <Bills {...props} section={section} />
          <button className="focus-ring mt-3 min-h-11 w-full text-center font-semibold underline underline-offset-4" onClick={() => onSection("transactions")} type="button">{c.close}</button>
        </section>
      )}

      <div className="ledger-held"><i aria-hidden="true" className="ledger-magnet" />{receipt}</div>
      {styleSwitch}
    </div>
  );
}

function PinAmount({ item }: { item: RecurringExpense | Debt }) {
  const money = useMoney();
  const amount = "amount" in item ? item.amount : item.minimum_payment;
  return amount > 0 && <b>{money.fmtAmountFull(amount, item.currency)}</b>;
}

/** A ring-bound planner: each day shows what most of its money went to. */
export function LedgerPlanner(props: SceneProps) {
  const { currencySelect, left, locale, receipt, section, styleSwitch, onAdd, onOpenHistory, onSection } = props;
  const c = ledgerCopy[locale];
  const tabs: Array<{ id: LedgerSection; label: string }> = [
    { id: "transactions", label: c.calendar },
    { id: "recurring", label: c.recurring },
    { id: "debts", label: c.debts },
  ];
  return (
    <div className="ledger-scene ledger-planner" lang={locale}>
      <section className="ledger-page">
        <div className="ledger-page__tabs">
          {tabs.map(({ id, label }) => (
            <button aria-pressed={id === section} className={clsx("focus-ring", `is-${id}`)} key={id} onClick={() => onSection(id)} type="button">{label}</button>
          ))}
        </div>
        <p className="flex flex-wrap items-center gap-x-2 text-sm">{left.label}{currencySelect}</p>
        <button className="focus-ring mb-2 flex w-full flex-wrap items-end justify-between gap-x-3 text-left" onClick={onOpenHistory} type="button">
          <span className={clsx("ledger-hand ledger-page__amount", left.over && "is-over")}>{left.amount}</span>
          <span className="text-right text-[13px] leading-5">{left.spent}<br />{left.basis}</span>
        </button>
        {section === "transactions" ? <MonthGrid {...props} pictures /> : <Bills {...props} section={section} />}
        {section === "transactions" && <button className="focus-ring ledger-hand ledger-page__write" onClick={onAdd} type="button">{c.add}</button>}
      </section>
      <div className="ledger-held"><i aria-hidden="true" className="ledger-clip" />{receipt}</div>
      {styleSwitch}
    </div>
  );
}

export function MonthGrid({ debts, locale, month, pictures = false, recurringExpenses, selectedDate, transactions, onMonth, onSelectDate }: Pick<SceneProps, "debts" | "locale" | "month" | "recurringExpenses" | "selectedDate" | "transactions" | "onMonth" | "onSelectDate"> & { pictures?: boolean }) {
  const money = useMoney();
  const c = ledgerCopy[locale];
  const ink = expenseInks(transactions);
  const now = new Date();
  const today = localDateKey(now);
  const days = Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1));
  const schedule = buildPaymentSchedule(days, recurringExpenses, debts);
  const due = schedule.get(selectedDate);
  const isThisMonth = today.startsWith(localDateKey(month).slice(0, 7));
  const monthName = month.toLocaleDateString(dateLocale(locale), month.getFullYear() === now.getFullYear() ? { month: "long" } : { month: "short", year: "numeric" });
  // 2023-01-01 was a Sunday.
  const weekdays = Array.from({ length: 7 }, (_, index) => new Date(2023, 0, index + 1).toLocaleDateString(dateLocale(locale), { weekday: "narrow" }));

  return (
    <div className={clsx("ledger-month", pictures && "has-pictures")}>
      <div className="flex items-center justify-between">
        <button aria-label={tx(locale, "Previous month")} className="focus-ring ledger-month__step" onClick={() => onMonth(-1)} type="button"><ChevronLeft size={18} /></button>
        <h2 aria-live="polite">{monthName}</h2>
        <button aria-label={tx(locale, "Next month")} className="focus-ring ledger-month__step" onClick={() => onMonth(1)} type="button"><ChevronRight size={18} /></button>
      </div>
      <div className="ledger-month__grid">
        {weekdays.map((name, index) => <span aria-hidden="true" key={index}>{name}</span>)}
        {days.map((day, index) => {
          const key = localDateKey(day);
          const rows = transactions.filter((row) => row.transaction_date === key);
          const expenses = rows.filter((row) => row.transaction_type === "expense");
          const income = rows.length > expenses.length;
          const usd = (row: CashflowTransaction) => currencyAmountToUsd(row.amount, row.currency, money.fx);
          const top = expenses.length ? expenses.reduce((a, b) => usd(b) > usd(a) ? b : a) : null;
          const Icon = top ? categoryIcons[top.category] ?? Ellipsis : Coins;
          const isDue = schedule.has(key);
          const label = [day.toLocaleDateString(dateLocale(locale), { month: "short", day: "numeric" }), expenses.length && tx(locale, "Expense"), income && tx(locale, "Income"), isDue && c.due].filter(Boolean).join(", ");
          return (
            <button
              aria-current={key === today ? "date" : undefined}
              aria-label={label}
              aria-pressed={key === selectedDate}
              className={clsx("ledger-day", isDue && "is-due")}
              key={key}
              onClick={() => onSelectDate(key)}
              style={index ? undefined : { gridColumnStart: day.getDay() + 1 }}
              type="button"
            >
              <span>{index + 1}</span>
              {pictures
                ? rows.length > 0 && <Icon aria-hidden="true" color={top ? ink(top.category) : "#166534"} size={19} />
                : <small aria-hidden="true">{expenses.length > 0 && <i />}{income && <i className="is-income" />}</small>}
            </button>
          );
        })}
      </div>
      {!isThisMonth && <button className="focus-ring ledger-month__today" onClick={() => onSelectDate(today)} type="button">{tx(locale, "Today")}</button>}
      <p className="ledger-month__note" aria-live="polite">
        {pictures && due
          ? `${c.due} ${[...due.recurring.map((item) => `${item.name} ${money.fmtAmountFull(item.amount, item.currency)}`), ...due.debts.map((item) => item.minimum_payment > 0 ? `${item.name} ${money.fmtAmountFull(item.minimum_payment, item.currency)}` : item.name)].join(" · ")}`
          : schedule.size > 0 && c.circled}
      </p>
    </div>
  );
}

function Bills({ assetValue, debts, demo, locale, recurringExpenses, section, onAddDebt, onAddRecurring, onDeleteDebt, onDeleteRecurring, onEditDebt, onEditRecurring }: SceneProps & { section: "recurring" | "debts" }) {
  const money = useMoney();
  const c = ledgerCopy[locale];
  const balances = financialCopy(locale);
  const today = localDateKey(new Date());
  const isDebts = section === "debts";
  const owed = debts.filter((debt) => debt.is_active).reduce((sum, debt) => sum + currencyAmountToUsd(debt.remaining_principal, debt.currency, money.fx), 0);
  const rows = isDebts
    ? debts.map((debt) => ({
      id: debt.id, name: debt.name, active: debt.is_active, amount: debt.minimum_payment > 0 ? money.fmtAmountFull(debt.minimum_payment, debt.currency) : "", next: nextPayment(today, [], [debt])?.date,
      details: [debt.lender, debt.remaining_principal > 0 && c.remaining(money.fmtAmountFull(debt.remaining_principal, debt.currency)), debt.interest_rate > 0 && `${debt.interest_rate.toFixed(2)}%`],
      onDelete: () => onDeleteDebt(debt.id), onEdit: () => onEditDebt(debt),
    }))
    : recurringExpenses.map((expense) => ({
      id: expense.id, name: expense.name, active: expense.is_active, amount: money.fmtAmountFull(expense.amount, expense.currency), next: nextPayment(today, [expense], [])?.date,
      details: [expense.is_subscription && c.subscription, expense.frequency === "monthly" ? c.monthly : c.yearly],
      onDelete: () => onDeleteRecurring(expense.id), onEdit: () => onEditRecurring(expense),
    }));

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 className="ledger-hand text-[22px] font-bold">{isDebts ? c.debts : c.recurring}</h2>
        <button className="focus-ring flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold" onClick={isDebts ? onAddDebt : onAddRecurring} type="button">
          <Plus aria-hidden="true" size={17} />{isDebts ? c.addDebt : c.addRecurring}
        </button>
      </div>
      {isDebts && (
        <dl className="my-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
          {[[balances.assets, assetValue], [balances.debt, owed], [balances.worth, assetValue - owed]].map(([label, value]) => (
            <div key={label}><dt className="text-[13px]">{label}</dt><dd className="font-semibold">{money.fmtUsd(Number(value))}</dd></div>
          ))}
        </dl>
      )}
      {rows.length ? (
        <ul className="mt-1 space-y-3">
          {rows.map((row) => (
            <li className={clsx("flex items-center gap-2", !row.active && "opacity-60")} key={row.id}>
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-3 text-[15px] font-semibold"><span className="truncate">{row.name}</span><span className="shrink-0">{row.amount}</span></p>
                <p className="text-[13px] leading-5">{[row.active ? row.next && `${c.next} ${shortDate(row.next)}` : c.inactive, ...row.details].filter(Boolean).join(" · ")}</p>
              </div>
              {!demo && (
                <div className="-mr-2 flex shrink-0">
                  <button aria-label={`${tx(locale, "Edit")} ${row.name}`} className="focus-ring grid h-11 w-9 place-items-center rounded-lg" onClick={row.onEdit} type="button"><Pencil size={15} /></button>
                  <button aria-label={`${tx(locale, "Delete")} ${row.name}`} className="focus-ring grid h-11 w-9 place-items-center rounded-lg text-[#a3211a]" onClick={row.onDelete} type="button"><Trash2 size={15} /></button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="py-5 text-center text-sm">{isDebts ? c.noDebts : c.noRecurring}</p>}
    </>
  );
}
