"use client";

import { ChevronRight } from "lucide-react";
import clsx from "clsx";
import { useMoney } from "@/components/money-context";
import { currencyAmountToUsd, formatPercent } from "@/lib/calculations";
import type { Currency, EnrichedHolding, Locale } from "@/lib/types";

export type UpcomingPayment = { id: string; name: string; amount: number; currency: Currency; daysAway: number; date: Date };

const MAX_PAYMENTS = 4;
const MAX_MOVERS = 5;

type HomeCopy = {
  upcoming: string; next30: string; noPayments: string; today: string; tomorrow: string; inDays: (days: number) => string; more: (count: number) => string;
  movers: string; up: (count: number) => string; down: (count: number) => string;
};
const copy: Record<Locale, HomeCopy> = {
  en: {
    upcoming: "Coming up", next30: "Next 30 days", noPayments: "No payments due in the next 30 days.", today: "Today", tomorrow: "Tomorrow", inDays: (days) => `In ${days} days`, more: (count) => `${count} more in the ledger`,
    movers: "Today's movers", up: (count) => `${count} up`, down: (count) => `${count} down`,
  },
  es: {
    upcoming: "Próximos pagos", next30: "Próximos 30 días", noPayments: "No hay pagos en los próximos 30 días.", today: "Hoy", tomorrow: "Mañana", inDays: (days) => `En ${days} días`, more: (count) => `${count} más en el registro`,
    movers: "Movimientos de hoy", up: (count) => `${count} suben`, down: (count) => `${count} bajan`,
  },
  ja: {
    upcoming: "これからの支払い", next30: "今後30日間", noPayments: "今後30日間の支払いはありません。", today: "今日", tomorrow: "明日", inDays: (days) => `${days}日後`, more: (count) => `ほか ${count} 件は家計簿で`,
    movers: "今日の値動き", up: (count) => `上昇 ${count}`, down: (count) => `下落 ${count}`,
  },
  ko: {
    upcoming: "다가오는 결제", next30: "앞으로 30일", noPayments: "앞으로 30일간 결제가 없습니다.", today: "오늘", tomorrow: "내일", inDays: (days) => `${days}일 후`, more: (count) => `가계부에 ${count}건 더`,
    movers: "오늘의 변동", up: (count) => `상승 ${count}`, down: (count) => `하락 ${count}`,
  },
  zh: {
    upcoming: "接下來要付", next30: "未來 30 天", noPayments: "未來 30 天沒有要付的款項。", today: "今天", tomorrow: "明天", inDays: (days) => `${days} 天後`, more: (count) => `還有 ${count} 筆，到記帳看`,
    movers: "今天的漲跌", up: (count) => `${count} 檔漲`, down: (count) => `${count} 檔跌`,
  },
};
export const dateLocales: Record<Locale, string> = { en: "en-US", es: "es-ES", ja: "ja-JP", ko: "ko-KR", zh: "zh-TW" };

/** `plain` drops the card: the desktop home separates its columns with lines instead. */
export function Section({ action, children, plain, title }: { action?: React.ReactNode; children: React.ReactNode; plain?: boolean; title: string }) {
  return (
    <section className={plain ? undefined : "rounded-[24px] border border-line bg-[var(--surface-raised)] p-4 shadow-[var(--shadow-soft)]"}>
      <div className="flex items-center justify-between gap-3">
        <h2 className={clsx("font-semibold text-ink", plain ? "text-lg" : "text-[15px]")}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Recurring charges and debt payments falling due in the next 30 days, soonest first. */
export function UpcomingPayments({ locale, payments, plain, onOpenLedger }: { locale: Locale; payments: UpcomingPayment[]; plain?: boolean; onOpenLedger: () => void }) {
  const money = useMoney();
  const c = copy[locale];
  const total = payments.reduce((sum, item) => sum + currencyAmountToUsd(item.amount, item.currency, money.fx), 0);
  const hidden = payments.length - MAX_PAYMENTS;
  const when = (days: number) => days === 0 ? c.today : days === 1 ? c.tomorrow : c.inDays(days);
  return (
    <Section action={payments.length > 0 && <span className="text-xs text-titanium">{c.next30} <b className="font-semibold text-ink">{money.fmtUsd(total)}</b></span>} plain={plain} title={c.upcoming}>
      {payments.length ? (
        <ul className="mt-1.5 divide-y divide-line">
          {payments.slice(0, MAX_PAYMENTS).map((item) => (
            <li className="flex items-center gap-3 py-2.5" key={item.id}>
              {plain ? (
                <span className="w-10 shrink-0 text-sm tabular-nums text-titanium">{item.date.getMonth() + 1}/{item.date.getDate()}</span>
              ) : (
                <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-[var(--accent-soft)] leading-none text-[var(--accent)]">
                  <span className="text-[10px] font-medium">{item.date.toLocaleDateString(dateLocales[locale], { month: "short" })}</span>
                  <span className="mt-1 text-sm font-semibold">{item.date.getDate()}</span>
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{item.name}</span>
                <span className="mt-0.5 block text-xs text-titanium">{when(item.daysAway)}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">{item.amount > 0 && money.fmtAmountFull(item.amount, item.currency)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-xs text-titanium">{c.noPayments}</p>}
      {hidden > 0 && (
        <button className="focus-ring -mb-2 flex min-h-11 w-full items-center justify-center gap-0.5 text-xs font-semibold text-[var(--accent)]" onClick={onOpenLedger} type="button">
          {c.more(hidden)}
          <ChevronRight size={13} />
        </button>
      )}
    </Section>
  );
}

/** Which holdings moved the total today. The wallet cards show gain since purchase instead. */
export function TodayMovers({ holdings, locale, plain }: { holdings: EnrichedHolding[]; locale: Locale; plain?: boolean }) {
  const money = useMoney();
  const c = copy[locale];
  const moved = holdings.filter((holding) => Math.abs(holding.dayChangeUsd) >= 0.01).sort((a, b) => Math.abs(b.dayChangeUsd) - Math.abs(a.dayChangeUsd));
  if (!moved.length) return null;
  const largest = Math.abs(moved[0].dayChangeUsd);
  const up = moved.filter((holding) => holding.dayChangeUsd > 0).length;
  return (
    <Section action={<span className="text-xs font-medium"><span className="text-mint">{c.up(up)}</span> <span className="ml-1 text-rose">{c.down(moved.length - up)}</span></span>} plain={plain} title={c.movers}>
      <ul className="mt-2 space-y-1">
        {moved.slice(0, MAX_MOVERS).map((holding) => {
          const gain = holding.dayChangeUsd > 0;
          const previous = holding.valueUsd - holding.dayChangeUsd;
          return (
            <li className="grid min-h-10 grid-cols-[3.25rem_minmax(0,1fr)_8.25rem] items-center gap-3 text-xs" key={holding.id}>
              <span className="truncate text-sm font-semibold text-ink">{holding.symbol.replace(/\..*$/, "")}</span>
              {/* Losses grow left of the centre line, gains grow right. */}
              <span aria-hidden="true" className={clsx("relative h-2 rounded-full", plain ? "bg-line" : "bg-[var(--surface-muted)]")}>
                <span
                  className={clsx("absolute inset-y-0 rounded-full", gain ? "left-1/2 bg-mint" : "right-1/2 bg-rose")}
                  style={{ width: `${Math.max(3, (Math.abs(holding.dayChangeUsd) / largest) * 50)}%` }}
                />
              </span>
              <span className={clsx("text-right font-semibold tabular-nums", gain ? "text-mint" : "text-rose")}>
                {gain && "+"}{money.fmtUsd(holding.dayChangeUsd)}
                <span className="ml-1.5 font-medium">{previous > 0 ? formatPercent((holding.dayChangeUsd / previous) * 100) : ""}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
