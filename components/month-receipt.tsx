"use client";

import { useEffect, useRef } from "react";
import clsx from "clsx";
import { useMoney } from "@/components/money-context";
import { currencyAmountToUsd } from "@/lib/calculations";
import { tx } from "@/lib/i18n";
import type { CashflowTransaction, CashflowType, Locale } from "@/lib/types";

const copy: Record<Locale, { title: (month: string) => string; spent: string; count: (count: number) => string }> = {
  en: { title: (month) => `${month} receipt`, spent: "Total spent", count: (count) => `${count} records` },
  es: { title: (month) => `Recibo de ${month}`, spent: "Total gastado", count: (count) => `${count} registros` },
  ja: { title: (month) => `${month}のレシート`, spent: "支出合計", count: (count) => `${count} 件` },
  ko: { title: (month) => `${month} 영수증`, spent: "지출 합계", count: (count) => `${count}건` },
  zh: { title: (month) => `${month}收據`, spent: "支出合計", count: (count) => `共 ${count} 筆` },
};
const dateLocales: Record<Locale, string> = { en: "en-US", es: "es-ES", ja: "ja-JP", ko: "ko-KR", zh: "zh-TW" };

/** The month's records as a paper receipt. The list scrolls past about seven rows and follows the selected day. */
export function MonthReceipt({
  locale,
  month,
  selectedDate,
  transactions,
  onEdit,
}: {
  locale: Locale;
  month: Date;
  selectedDate: string;
  transactions: CashflowTransaction[];
  onEdit?: (transaction: CashflowTransaction) => void;
}) {
  const money = useMoney();
  const c = copy[locale];
  const listRef = useRef<HTMLUListElement>(null);
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const rows = transactions
    .filter((row) => row.transaction_date.startsWith(monthKey))
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.created_at.localeCompare(a.created_at));
  const totalOf = (type: CashflowType) => rows
    .filter((row) => row.transaction_type === type)
    .reduce((sum, row) => sum + currencyAmountToUsd(row.amount, row.currency, money.fx), 0);
  const income = totalOf("income");
  const title = c.title(month.toLocaleDateString(dateLocales[locale], { month: "long" }));

  // Scroll only the list: scrollIntoView would also move the page away from the calendar.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-date="${selectedDate}"]`);
    if (list && row) list.scrollTo({ behavior: "smooth", top: row.offsetTop });
  }, [selectedDate]);

  return (
    <section aria-label={title} className="month-receipt">
      <div className="month-receipt__paper">
        <h2 className="text-center text-base font-semibold">{title}</h2>
        <p className="month-receipt__muted text-center text-xs">{c.count(rows.length)}</p>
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
                  <span className="min-w-0 flex-1 truncate">{row.description}</span>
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
      </div>
      <div aria-hidden="true" className="month-receipt__edge" />
    </section>
  );
}
