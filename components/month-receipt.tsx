"use client";

import { useEffect, useRef } from "react";
import clsx from "clsx";
import { useMoney } from "@/components/money-context";
import { currencyAmountToUsd } from "@/lib/calculations";
import { expenseCategoryLabel, expenseInks, otherExpense } from "@/lib/expense-categories";
import { tx } from "@/lib/i18n";
import { deskCopy } from "@/lib/ledger-desk-copy";
import { getMonthSubscriptions } from "@/lib/subscriptions";
import type { CashflowTransaction, CashflowType, Locale, RecurringExpense } from "@/lib/types";

const copy: Record<Locale, { title: (month: string) => string; spent: string; count: (count: number) => string; tag: string; subscriptions: string; separate: string }> = {
  en: { title: (month) => `${month} receipt`, spent: "Total spent", count: (count) => `${count} records`, tag: " (subscription)", subscriptions: "Subscriptions", separate: "Not included in the total above" },
  es: { title: (month) => `Recibo de ${month}`, spent: "Total gastado", count: (count) => `${count} registros`, tag: " (suscripción)", subscriptions: "Suscripciones", separate: "No incluidas en el total de arriba" },
  ja: { title: (month) => `${month}のレシート`, spent: "支出合計", count: (count) => `${count} 件`, tag: "（サブスク）", subscriptions: "サブスク小計", separate: "上の合計には含みません" },
  ko: { title: (month) => `${month} 영수증`, spent: "지출 합계", count: (count) => `${count}건`, tag: " (구독)", subscriptions: "구독 소계", separate: "위 합계에는 포함되지 않습니다" },
  zh: { title: (month) => `${month}收據`, spent: "支出合計", count: (count) => `共 ${count} 筆`, tag: "（訂閱制）", subscriptions: "訂閱小計", separate: "沒有算進上面的支出合計" },
};
const dateLocales: Record<Locale, string> = { en: "en-US", es: "es-ES", ja: "ja-JP", ko: "ko-KR", zh: "zh-TW" };

/** The month's records as a paper receipt. The list scrolls past about seven rows and follows the selected day. */
export function MonthReceipt({
  category,
  chart = true,
  children,
  locale,
  month,
  recurringExpenses,
  selectedDate,
  transactions,
  onEdit,
  onShowAll,
}: {
  /** Show one expense category only. */
  category?: string | null;
  chart?: boolean;
  /** The line being typed. With it, the receipt prints downwards: oldest first and no totals. */
  children?: React.ReactNode;
  locale: Locale;
  month: Date;
  recurringExpenses: RecurringExpense[];
  selectedDate: string;
  transactions: CashflowTransaction[];
  onEdit?: (transaction: CashflowTransaction) => void;
  onShowAll?: () => void;
}) {
  const money = useMoney();
  const c = copy[locale];
  const listRef = useRef<HTMLUListElement>(null);
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const rows = transactions
    .filter((row) => row.transaction_date.startsWith(monthKey) && (!category || (row.transaction_type === "expense" && row.category === category)))
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.created_at.localeCompare(a.created_at));
  const typed = children !== undefined;
  if (typed) rows.reverse();
  const totalOf = (type: CashflowType) => rows
    .filter((row) => row.transaction_type === type)
    .reduce((sum, row) => sum + currencyAmountToUsd(row.amount, row.currency, money.fx), 0);
  const income = totalOf("income");
  const { logged, unlogged } = getMonthSubscriptions(recurringExpenses, rows, monthKey);
  const title = c.title(category ? expenseCategoryLabel(category, locale) : month.toLocaleDateString(dateLocales[locale], { month: "long" }));

  // Scroll only the list: scrollIntoView would also move the page away from the calendar.
  useEffect(() => {
    const list = listRef.current;
    const rows = list?.querySelectorAll<HTMLElement>(`[data-date="${selectedDate}"]`) ?? [];
    if (!list) return;
    // While typing, the day's newest line sits right above the one being typed.
    const last = rows[rows.length - 1];
    if (typed) list.scrollTo({ top: last ? last.offsetTop + last.offsetHeight - list.clientHeight : list.scrollHeight });
    else if (rows[0]) list.scrollTo({ behavior: "smooth", top: rows[0].offsetTop });
  }, [selectedDate, typed, transactions]);

  const subscriptions = unlogged.length > 0 && (
    <>
      <div className="month-receipt__rule" />
      <ul aria-label={c.subscriptions}>
        {unlogged.map(({ expense, date }) => (
          <li className={clsx("month-receipt__row", date === selectedDate && "is-selected")} key={expense.id}>
            <span className="month-receipt__muted w-10 shrink-0 text-xs">{Number(date.slice(5, 7))}/{Number(date.slice(8, 10))}</span>
            <span className="flex min-w-0 flex-1"><span className="truncate">{expense.name}</span><span className="month-receipt__muted shrink-0 whitespace-pre">{c.tag}</span></span>
            <span className="shrink-0 font-medium">{money.fmtAmountFull(expense.amount, expense.currency)}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between pt-1 text-sm font-semibold">
        <span>{c.subscriptions}</span>
        <span>{money.fmtUsd(unlogged.reduce((sum, { expense }) => sum + currencyAmountToUsd(expense.amount, expense.currency, money.fx), 0))}</span>
      </p>
      <p className="month-receipt__muted text-xs">{c.separate}</p>
    </>
  );

  return (
    <section aria-label={title} className="month-receipt">
      <div className="month-receipt__paper">
        <h2 className="text-center text-base font-semibold">{title}</h2>
        <p className="month-receipt__muted text-center text-xs">{c.count(rows.length)}{category && onShowAll && <button className="focus-ring ml-2 min-h-6 rounded font-semibold underline underline-offset-4" onClick={onShowAll} type="button">{deskCopy[locale].showAll}</button>}</p>
        {typed && subscriptions}
        <div className="month-receipt__rule" />
        {rows.length ? (
          // Keyed by month so a new month starts at the top of the list.
          <ul aria-label={title} className="month-receipt__list" key={monthKey} ref={listRef} tabIndex={0}>
            {rows.map((row) => {
              const isIncome = row.transaction_type === "income";
              const rowClass = clsx("month-receipt__row", row.transaction_date === selectedDate && "is-selected");
              const line = (
                <>
                  <span className="month-receipt__muted w-10 shrink-0 text-xs">
                    {Number(row.transaction_date.slice(5, 7))}/{Number(row.transaction_date.slice(8, 10))}
                  </span>
                  <span className="flex min-w-0 flex-1"><span className="truncate">{row.description}</span>{logged.has(row.id) && <span className="month-receipt__muted shrink-0 whitespace-pre">{c.tag}</span>}</span>
                  <span className={clsx("shrink-0 font-medium", isIncome && "month-receipt__income")}>{isIncome && "+"}{money.fmtAmountFull(row.amount, row.currency)}</span>
                </>
              );
              return (
                <li data-date={row.transaction_date} key={row.id}>
                  {onEdit ? (
                    <button aria-label={`${tx(locale, "Edit")} ${row.description}`} className={clsx(rowClass, "focus-ring")} onClick={() => onEdit(row)} type="button">{line}</button>
                  ) : (
                    <div className={rowClass}>{line}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="month-receipt__muted py-6 text-center text-sm">{tx(locale, "There are no income or expense records for this month.")}</p>
        )}
        {children}
        {!typed && <>
        <div className="month-receipt__rule" />
        {income > 0 && (
          <p className="flex items-baseline justify-between pb-1 text-sm font-medium">
            <span>{tx(locale, "Income")}</span>
            <span className="month-receipt__income">+{money.fmtUsd(income)}</span>
          </p>
        )}
        <p className="flex items-baseline justify-between text-lg font-semibold">
          <span>{c.spent}</span>
          <span>{money.fmtUsd(totalOf("expense"))}</span>
        </p>
        {!category && subscriptions}
        </>}
        {chart && !category && !typed && <SpendingByCategory ink={expenseInks(transactions)} expenses={rows.filter((row) => row.transaction_type === "expense")} locale={locale} />}
      </div>
      <div aria-hidden="true" className="month-receipt__edge" />
    </section>
  );
}

const RING = 2 * Math.PI * 40;

/** Printed under the total, as part of the receipt: the five largest categories and the rest. */
export function SpendingByCategory({ expenses, ink, locale }: { expenses: CashflowTransaction[]; ink: (category: string) => string; locale: Locale }) {
  const money = useMoney();
  const sums = new Map<string, number>();
  for (const row of expenses) {
    sums.set(row.category, (sums.get(row.category) ?? 0) + currencyAmountToUsd(row.amount, row.currency, money.fx));
  }
  const total = [...sums.values()].reduce((sum, value) => sum + value, 0);
  if (!total) return null;
  const unnamed = sums.get(otherExpense) ?? 0;
  sums.delete(otherExpense);
  const sorted = [...sums].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  const rest = unnamed + sorted.slice(5).reduce((sum, [, value]) => sum + value, 0);
  const shares = [...sorted.slice(0, 5).map(([category, value]) => ({ name: expenseCategoryLabel(category, locale), value, color: ink(category) })), ...(rest ? [{ name: tx(locale, "Others"), value: rest, color: ink(otherExpense) }] : [])];
  const percent = (value: number) => `${Math.round(value / total * 100)}%`;
  let start = 0;

  return (
    <>
      <div className="month-receipt__rule" />
      <h3 className="text-sm font-semibold">{tx(locale, "Spending by category")}</h3>
      <div className="mt-2 flex items-center gap-4">
        <svg aria-hidden="true" className="h-[104px] w-[104px] shrink-0 -rotate-90" viewBox="0 0 100 100">
          {shares.map(({ name, value, color }) => {
            const length = value / total * RING;
            const offset = -start;
            start += length;
            return <circle cx="50" cy="50" fill="none" key={name} r="40" stroke={color} strokeDasharray={`${Math.max(length - (shares.length > 1 ? 1.5 : 0), 0.5)} ${RING}`} strokeDashoffset={offset} strokeWidth="18" />;
          })}
        </svg>
        <ul className="min-w-0 flex-1 text-sm">
          {shares.map(({ name, value, color }) => (
            <li className="flex min-h-6 items-center gap-2" key={name}>
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <span className="shrink-0 font-medium">{percent(value)}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
