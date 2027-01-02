"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { companyName } from "@/lib/company-names";
import { createDemoEarnings } from "@/lib/demo-earnings";
import { earningsCopy, type EarningsStyle, type SessionKey } from "@/lib/earnings-copy";
import { addDays, easternToday, type EarningsDay, type EarningsEntry, type HeldEarnings } from "@/lib/market/earnings";
import type { EnrichedHolding, Locale } from "@/lib/types";

const STYLE_KEY = "earningsStyle";
const styles: EarningsStyle[] = ["desk", "cinema", "board"];
const sessions: SessionKey[] = ["bmo", "amc", ""];
// Finnhub's free plan keeps about a month of history; few dates are set further ahead than a quarter.
const MONTHS_BACK = 1;
const MONTHS_AHEAD = 3;

type Copy = (typeof earningsCopy)[Locale];
type DayMap = Record<string, EarningsEntry[]>;

const asDate = (date: string) => new Date(`${date}T12:00:00Z`);
// Intl's "zh" is Simplified (周一); the app writes Traditional Chinese.
const intlLocale = (locale: Locale) => locale === "zh" ? "zh-TW" : locale;
const weekdayName = (date: string, locale: Locale) => new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", timeZone: "UTC" }).format(asDate(date));
const monthDay = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;
const eps = (value: number | null) => value === null ? "—" : value.toFixed(2);

function mondayOf(date: string) {
  const weekday = asDate(date).getUTCDay();
  // On a weekend the coming week is the useful one.
  return addDays(date, weekday === 0 ? 1 : weekday === 6 ? 2 : 1 - weekday);
}

function shiftMonth(month: string, by: number) {
  const date = asDate(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + by);
  return date.toISOString().slice(0, 7);
}

/** The Mondays of every week with a weekday in this month. */
function monthWeeks(month: string) {
  const mondays = [mondayOf(`${month}-01`)];
  while (addDays(mondays[mondays.length - 1], 7).startsWith(month)) mondays.push(addDays(mondays[mondays.length - 1], 7));
  return mondays;
}

function verdict(entry: EarningsEntry): "beat" | "miss" | "met" | null {
  if (entry.epsActual === null || entry.epsEstimate === null) return null;
  return entry.epsActual > entry.epsEstimate ? "beat" : entry.epsActual < entry.epsEstimate ? "miss" : "met";
}

const tone = (entry: EarningsEntry) => ({ beat: "earnings-good", miss: "earnings-bad", met: "" })[verdict(entry) ?? "met"];

async function post<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(String(response.status));
  return response.json() as Promise<T>;
}

export function EarningsCalendar({ demo, holdings, locale }: { demo: boolean; holdings: EnrichedHolding[]; locale: Locale }) {
  const symbols = [...new Set(holdings.filter((holding) => holding.asset_type === "us_stock").map((holding) => holding.symbol.toUpperCase()))].sort().join(",");
  // Loaded days are marked with the holdings, so a different set starts over.
  return <Calendar demo={demo} key={symbols} locale={locale} symbolList={symbols} />;
}

function Calendar({ demo, locale, symbolList }: { demo: boolean; locale: Locale; symbolList: string }) {
  const c = earningsCopy[locale];
  const today = easternToday();
  const currentMonday = mondayOf(today);
  const firstDay = today < currentMonday ? currentMonday : today;
  const symbols = useMemo(() => symbolList ? symbolList.split(",") : [], [symbolList]);
  const [style, setStyle] = useState<EarningsStyle>(() => {
    const stored = window.localStorage.getItem(STYLE_KEY);
    return styles.find((item) => item === stored) ?? "desk";
  });
  const [date, setDate] = useState(firstDay);
  const [month, setMonth] = useState(firstDay.slice(0, 7));
  const [showHeld, setShowHeld] = useState(true);

  const monday = mondayOf(date);
  const mondays = style === "desk" ? monthWeeks(month) : [monday];
  const { days, failed, retry } = useDays(mondays, symbols, demo);
  const thisMonth = firstDay.slice(0, 7);
  const firstMonth = shiftMonth(thisMonth, -MONTHS_BACK);
  const lastMonth = shiftMonth(thisMonth, MONTHS_AHEAD);

  function chooseStyle(next: EarningsStyle) {
    setStyle(next);
    window.localStorage.setItem(STYLE_KEY, next);
  }

  function goToMonth(by: number) {
    const next = shiftMonth(month, by);
    setMonth(next);
    const first = monthWeeks(next)[0];
    setDate(next === thisMonth ? firstDay : first.startsWith(next) ? first : weekdaysOf(first).find((day) => day.startsWith(next)) ?? first);
  }

  function goToWeek(by: number) {
    const nextMonday = addDays(monday, by * 7);
    const next = nextMonday === currentMonday ? firstDay : nextMonday;
    setDate(next);
    setMonth(next.slice(0, 7));
    setShowHeld(false);
  }

  const needsDays = style !== "board" || !showHeld;
  const view = { c, date, days: days ?? {}, locale, today, onSelect: setDate };
  return (
    <div className="earnings" lang={locale}>
      {/* Only the Chinese sticky note uses the handwriting font. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {locale === "zh" && <link href="https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@400;700&display=swap" rel="stylesheet" />}
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <StyleSwitch c={c} style={style} onChange={chooseStyle} />
        {style === "desk" ? (
          <Stepper
            label={`${new Intl.DateTimeFormat(intlLocale(locale), { year: "numeric", month: "long", timeZone: "UTC" }).format(asDate(`${month}-01`))}`}
            next={month < lastMonth ? () => goToMonth(1) : undefined}
            nextLabel={c.nextMonth}
            previous={month > firstMonth ? () => goToMonth(-1) : undefined}
            previousLabel={c.previousMonth}
          />
        ) : (
          <Stepper
            label={`${monthDay(monday)} – ${monthDay(addDays(monday, 4))}`}
            next={monday.slice(0, 7) <= lastMonth ? () => goToWeek(1) : undefined}
            nextLabel={c.nextWeek}
            previous={monday > `${firstMonth}-07` ? () => goToWeek(-1) : undefined}
            previousLabel={c.previousWeek}
          />
        )}
      </div>
      {needsDays && !days ? (
        <Status c={c} failed={failed} onRetry={retry} />
      ) : style === "desk" ? (
        <DeskCalendar {...view} mondays={mondays} month={month} />
      ) : style === "cinema" ? (
        <Cinema {...view} monday={monday} />
      ) : (
        <DepartureBoard {...view} demo={demo} monday={monday} showHeld={showHeld} symbols={symbols} onShowHeld={setShowHeld} />
      )}
      <p className="mt-6 px-1 text-[13px] leading-5 text-titanium">{style === "cinema" && `${c.reviews} `}{c.footnote}</p>
    </div>
  );
}

const weekdaysOf = (monday: string) => [0, 1, 2, 3, 4].map((offset) => addDays(monday, offset));

/** Days already seen are kept, so moving between styles and back costs nothing. */
function useDays(mondays: string[], symbols: string[], demo: boolean) {
  const [loaded, setLoaded] = useState<DayMap>({});
  const [failedKey, setFailedKey] = useState("");
  const from = mondays[0];
  const weeks = mondays.length;
  const key = `${from}+${weeks}`;
  const ready = mondays.every((monday) => monday in loaded);

  useEffect(() => {
    if (ready || failedKey === key) return;
    let cancelled = false;
    const load = demo
      ? Promise.resolve({ days: demoEarnings(symbols).days(from, weeks) })
      : post<{ days: EarningsDay[] }>("/api/market/earnings", { monday: from, weeks, symbols });
    load
      .then(({ days }) => { if (!cancelled) setLoaded((current) => ({ ...current, ...Object.fromEntries(days.map((day) => [day.date, day.entries])) })); })
      .catch(() => { if (!cancelled) setFailedKey(key); });
    return () => { cancelled = true; };
  }, [demo, failedKey, from, key, ready, symbols, weeks]);

  return { days: ready ? loaded : null, failed: failedKey === key, retry: () => setFailedKey("") };
}

const demoEarnings = (symbols: string[]) => createDemoEarnings(easternToday(), mondayOf(easternToday()), symbols);

function Status({ c, failed, onRetry }: { c: Copy; failed: boolean; onRetry: () => void }) {
  return (
    <p className="grid min-h-[360px] place-items-center text-titanium" role="status">
      <span>
        {failed ? c.failed : c.loading}
        {failed && <button className="focus-ring ml-3 font-semibold text-ink underline underline-offset-4" onClick={onRetry} type="button">{c.retry}</button>}
      </span>
    </p>
  );
}

/** Three little objects on the desk; the chosen one is picked up. */
function StyleSwitch({ c, style, onChange }: { c: Copy; style: EarningsStyle; onChange: (style: EarningsStyle) => void }) {
  const objects: Record<EarningsStyle, React.ReactNode> = {
    desk: (
      <>
        <path d="M9 10h46v38H9z" fill="#fdfaf1" />
        <path d="M9 10h46v10H9z" fill="#b3261e" />
        <path d="M17 6v8m10-8v8m10-8v8m10-8v8" stroke="#9aa1ac" strokeLinecap="round" strokeWidth="3" />
        <path d="M15 26h6v5h-6zm10 0h6v5h-6zm10 0h6v5h-6zm10 0h6v5h-6zM15 36h6v5h-6zm10 0h6v5h-6zm20 0h6v5h-6z" fill="#dcd3bc" />
        <circle cx="38" cy="38.5" fill="none" r="5.5" stroke="#c3251d" strokeWidth="2.5" />
      </>
    ),
    cinema: (
      <>
        <path d="M6 15h34a4 4 0 0 0 8 0h10v28H48a4 4 0 0 0-8 0H6z" fill="#f0c650" />
        <path d="M44 22v14" stroke="#7a5c0c" strokeDasharray="3 3" strokeWidth="2" />
        <path d="m22 20 2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z" fill="#7d1420" />
      </>
    ),
    board: (
      <>
        <rect fill="#15181d" height="34" rx="4" width="54" x="5" y="11" />
        <rect fill="none" height="33" rx="3.5" stroke="#7d8593" width="53" x="5.5" y="11.5" />
        <path d="M11 17h8v9h-8zm10 0h8v9h-8zm10 0h8v9h-8zm14 0h8v9h-8zM11 30h8v9h-8zm10 0h8v9h-8zm10 0h8v9h-8zm14 0h8v9h-8z" fill="#3a3f48" />
        <path d="M13 21.5h4m6 0h4m6 0h4M13 34.5h4m6 0h4m6 0h4" stroke="#ffd65c" strokeWidth="3" />
        <path d="M47 21.5h4" stroke="#69dd8d" strokeWidth="3" /><path d="M47 34.5h4" stroke="#ff8b83" strokeWidth="3" />
      </>
    ),
  };
  return (
    <div aria-label={c.chooseStyle} className="earnings-switch" role="group">
      {styles.map((item) => (
        <button aria-pressed={item === style} className="focus-ring" key={item} onClick={() => onChange(item)} type="button">
          <svg aria-hidden="true" viewBox="0 0 64 54">{objects[item]}</svg>
          <span>{c.styles[item]}</span>
        </button>
      ))}
    </div>
  );
}

function Stepper({ label, next, nextLabel, previous, previousLabel }: { label: string; next?: () => void; nextLabel: string; previous?: () => void; previousLabel: string }) {
  const button = "focus-ring grid h-11 w-11 place-items-center rounded-full text-titanium transition hover:bg-[var(--hover)] hover:text-ink disabled:pointer-events-none disabled:opacity-30";
  return (
    <div className="flex items-center gap-1">
      <button aria-label={previousLabel} className={button} disabled={!previous} onClick={previous} title={previousLabel} type="button"><ChevronLeft size={20} /></button>
      <b aria-live="polite" className="min-w-[132px] text-center font-semibold text-ink">{label}</b>
      <button aria-label={nextLabel} className={button} disabled={!next} onClick={next} title={nextLabel} type="button"><ChevronRight size={20} /></button>
    </div>
  );
}

type ViewProps = { c: Copy; date: string; days: DayMap; locale: Locale; today: string; onSelect: (date: string) => void };

function DeskCalendar({ c, date, days, locale, mondays, month, today, onSelect }: ViewProps & { mondays: string[]; month: string }) {
  return (
    <div className="earnings-desk">
      <section className="earnings-pad">
        <div aria-hidden="true" className="earnings-rings" />
        <div className="mx-1 mb-2.5 flex items-baseline gap-3.5">
          <h2>{new Intl.DateTimeFormat(intlLocale(locale), { month: "long", timeZone: "UTC" }).format(asDate(`${month}-01`))}</h2>
          <span className="text-lg">{month.slice(0, 4)}</span>
          <span className="ml-auto text-right text-sm">{c.circled}</span>
        </div>
        <div className="earnings-grid">
          {weekdaysOf(mondays[0]).map((day) => <p key={day}>{weekdayName(day, locale)}</p>)}
          {mondays.flatMap(weekdaysOf).map((day) => {
            const entries = days[day] ?? [];
            const shown = entries.slice(0, entries.length > 4 ? 3 : 4);
            return (
              <button
                aria-label={`${monthDay(day)} ${weekdayName(day, locale)}, ${c.count(entries.length)}`}
                aria-pressed={day === date}
                className={clsx("earnings-day", day === today && "is-today", day < today && "is-past", !day.startsWith(month) && "is-outside")}
                key={day}
                onClick={() => onSelect(day)}
                type="button"
              >
                <span className="earnings-number">{day.startsWith(month) ? Number(day.slice(8)) : monthDay(day)}</span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  {shown.map((entry) => (
                    <span className="relative inline-grid" key={entry.symbol}>
                      <Logo size={28} symbol={entry.symbol} />
                      {entry.held && (
                        <svg aria-hidden="true" className="earnings-circle" preserveAspectRatio="none" viewBox="0 0 54 48">
                          <path d="M30 3C10 1 2 14 4 27c2 14 17 19 30 16 14-3 19-16 15-27C45 5 31 1 18 6" fill="none" stroke="#c3251d" strokeLinecap="round" strokeWidth="2.6" />
                        </svg>
                      )}
                    </span>
                  ))}
                  {entries.length > shown.length && <span className="text-[13px] font-semibold text-[#6b6350]">+{entries.length - shown.length}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <StickyNote c={c} date={date} entries={days[date] ?? []} key={date} locale={locale} today={today} />
    </div>
  );
}

const NOTE_ROWS = 10;

function StickyNote({ c, date, entries, locale, today }: { c: Copy; date: string; entries: EarningsEntry[]; locale: Locale; today: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? entries : entries.slice(0, NOTE_ROWS);
  return (
    <aside aria-live="polite" className="earnings-note">
      <h3>{monthDay(date)} {weekdayName(date, locale)}{date === today && ` · ${c.today}`}</h3>
      {!entries.length && <p className="mt-3">{c.noReports}</p>}
      {sessions.map((session) => {
        const rows = shown.filter((entry) => entry.hour === session);
        return rows.length > 0 && (
          <section key={session}>
            <h4>{c.sessions[session]} {(session || date >= today) && <small>{c.hints[session]}</small>}</h4>
            {rows.map((entry) => (
              <div className="flex min-h-[42px] items-center gap-2.5" key={entry.symbol}>
                <Logo size={28} symbol={entry.symbol} />
                <span className="min-w-0 flex-1 truncate font-semibold" title={entry.symbol}>
                  {companyName(entry.symbol) ?? entry.symbol}{entry.held && <span aria-label={c.held} role="img"> ★</span>}
                </span>
                <Outcome c={c} entry={entry} />
              </div>
            ))}
          </section>
        );
      })}
      {entries.length > shown.length && <button className="focus-ring mt-3 min-h-10 font-semibold underline underline-offset-4" onClick={() => setAll(true)} type="button">{c.more(entries.length - shown.length)}</button>}
    </aside>
  );
}

function Outcome({ c, entry }: { c: Copy; entry: EarningsEntry }) {
  const result = verdict(entry);
  if (result) return <b className={clsx("whitespace-nowrap font-semibold", tone(entry))} title={`${c.estimate(eps(entry.epsEstimate))} → ${eps(entry.epsActual)}`}>{c[result]}</b>;
  return <span className="whitespace-nowrap">{entry.epsActual !== null ? c.reported : entry.epsEstimate !== null && c.estimate(eps(entry.epsEstimate))}</span>;
}

const TICKETS = 8;

function Cinema({ c, date, days, locale, monday, today, onSelect }: ViewProps & { monday: string }) {
  const week = weekdaysOf(monday);
  const features = week.flatMap((day) => (days[day] ?? []).filter((entry) => entry.held).map((entry) => ({ ...entry, day })));
  const entries = days[date] ?? [];
  return (
    <>
      <section className="earnings-marquee">
        <div>
          <p>{c.feature}</p>
          <h2 className={clsx(features.length > 3 && "is-long")}>
            {features.slice(0, 6).map((entry) => (
              <span key={entry.symbol}><i>{entry.symbol}</i> {weekdayName(entry.day, locale)}{entry.hour && ` ${c.showings[entry.hour as SessionKey]}`}</span>
            ))}
            {features.length > 6 && <span>{c.more(features.length - 6)}</span>}
            {!features.length && <span>{c.noFeature}</span>}
          </h2>
        </div>
      </section>
      <div className="earnings-dates">
        {week.map((day) => (
          <button aria-pressed={day === date} className="focus-ring" key={day} onClick={() => onSelect(day)} type="button">
            <b>{day === today ? c.today : weekdayName(day, locale)}</b>
            {monthDay(day)} · {c.count((days[day] ?? []).length)}
          </button>
        ))}
      </div>
      {!entries.length && <p className="py-14 text-center text-titanium">{c.noReports}</p>}
      {sessions.map((session) => {
        const rows = entries.filter((entry) => entry.hour === session);
        return rows.length > 0 && <Showing c={c} date={date} entries={rows} key={`${date}${session}`} locale={locale} session={session} today={today} />;
      })}
    </>
  );
}

function Showing({ c, date, entries, locale, session, today }: { c: Copy; date: string; entries: EarningsEntry[]; locale: Locale; session: SessionKey; today: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? entries : entries.slice(0, TICKETS);
  return (
    <section className="earnings-showing">
      <div>
        <h3>{c.showings[session]}</h3>
        <p className="text-sm text-titanium">{session && <>{c.sessions[session]}<br /></>}{(session || date >= today) && c.hints[session]}</p>
      </div>
      <div className="earnings-tickets">
        {shown.map((entry) => {
          const result = verdict(entry);
          return (
            <article className={clsx("earnings-ticket", entry.held && "is-held")} key={entry.symbol}>
              <div>
                <Logo size={42} symbol={entry.symbol} />
                <span className="min-w-0">
                  <b>{entry.symbol}</b>
                  {companyName(entry.symbol) && <span>{companyName(entry.symbol)}</span>}
                  {entry.epsEstimate !== null && <span>{c.estimate(eps(entry.epsEstimate))}</span>}
                </span>
              </div>
              <span className="earnings-stub">{entry.held ? c.yourTicket : weekdayName(date, locale)}</span>
              {(result === "beat" || result === "miss") && <span className={clsx("earnings-review", tone(entry))}>{result === "beat" ? c.good : c.bad}</span>}
            </article>
          );
        })}
        {entries.length > shown.length && <button className="focus-ring min-h-11 justify-self-start self-center px-3 font-semibold text-titanium hover:text-ink" onClick={() => setAll(true)} type="button">{c.more(entries.length - shown.length)}</button>}
      </div>
    </section>
  );
}

const BOARD_ROWS = 12;

function DepartureBoard({ c, date, days, demo, locale, monday, showHeld, symbols, today, onSelect, onShowHeld }: ViewProps & {
  demo: boolean; monday: string; showHeld: boolean; symbols: string[]; onShowHeld: (show: boolean) => void;
}) {
  const [held, setHeld] = useState<HeldEarnings[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [allFor, setAllFor] = useState("");

  useEffect(() => {
    if (!showHeld || held || failed) return;
    let cancelled = false;
    const load = demo || !symbols.length
      ? Promise.resolve({ items: demo ? demoEarnings(symbols).held : [] })
      : post<{ items: HeldEarnings[] }>("/api/market/earnings/holdings", { symbols });
    load.then(({ items }) => { if (!cancelled) setHeld(items); }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [demo, failed, held, showHeld, symbols]);

  const list = showHeld ? held : (days[date] ?? []).map((entry) => ({ ...entry, date, daysAway: Math.round((Date.parse(date) - Date.parse(today)) / 86400000) }));
  const view = showHeld ? "held" : date;
  const shown = allFor === view ? list : list?.slice(0, BOARD_ROWS);
  const status = (item: HeldEarnings) => {
    const result = verdict(item);
    if (result) return c[result];
    if (item.epsActual !== null || item.daysAway < 0) return c.reported;
    return item.daysAway === 0 ? c.today : item.daysAway === 1 ? c.tomorrow : c.inDays(item.daysAway);
  };
  return (
    <section className={clsx("earnings-board", showHeld && "is-held")}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2>{c.board}</h2>
        <div className="earnings-filter">
          <button aria-pressed={showHeld} className="focus-ring" onClick={() => onShowHeld(true)} type="button">{c.mine}</button>
          {weekdaysOf(monday).map((day) => (
            <button aria-pressed={!showHeld && day === date} className="focus-ring" key={day} onClick={() => { onSelect(day); onShowHeld(false); }} type="button">
              {day === today ? c.today : weekdayName(day, locale)}
            </button>
          ))}
        </div>
      </div>
      {!shown ? (
        <p className="grid min-h-[260px] place-items-center text-[#aab0ba]" role="status">
          <span>{failed ? c.failed : c.loading}{failed && <button className="focus-ring ml-3 font-semibold text-[#ffd65c] underline underline-offset-4" onClick={() => setFailed(false)} type="button">{c.retry}</button>}</span>
        </p>
      ) : !shown.length ? (
        <p className="grid min-h-[260px] place-items-center text-[#aab0ba]">{showHeld ? c.noHeld : c.noReports}</p>
      ) : (
        <div className="overflow-x-auto">
          <table key={view}>
            <thead><tr>{c.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>
              {shown.map((item, row) => (
                <tr className={clsx(item.held && "is-held")} key={`${item.symbol}${item.date}`}>
                  <td><Flaps row={row} text={monthDay(item.date)} /></td>
                  <td><Flaps row={row} text={item.symbol} /></td>
                  <td className="earnings-company">{companyName(item.symbol) ?? item.symbol}</td>
                  <td>{c.sessions[item.hour === "bmo" || item.hour === "amc" ? item.hour : ""]}{item.hour && <small>{c.hints[item.hour as SessionKey]}</small>}</td>
                  <td>{eps(item.epsEstimate)}</td>
                  <td>{item.epsActual !== null && eps(item.epsActual)}</td>
                  <td className={clsx(verdict(item) ? tone(item) : item.daysAway >= 0 && item.daysAway < 2 && "text-[#ffd65c]")}>{status(item)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list && shown && list.length > shown.length && <button className="focus-ring mt-2 min-h-11 px-2 font-semibold text-[#ffd65c]" onClick={() => setAllFor(view)} type="button">{c.more(list.length - shown.length)}</button>}
    </section>
  );
}

const FLAPS = 5;

function Flaps({ row, text }: { row: number; text: string }) {
  return (
    <span className="earnings-flaps">
      <span className="sr-only">{text}</span>
      {[...text.padEnd(FLAPS)].map((letter, index) => (
        <i aria-hidden="true" key={index} style={{ animationDelay: `${row * 40 + index * 28}ms` }}>{letter.trim()}</i>
      ))}
    </span>
  );
}

// Parqet has square brand icons with their own background, which read on both
// themes; FMP covers more tickers but some of its logos are white-on-clear.
const logoSources = (symbol: string) => [
  `https://assets.parqet.com/logos/symbol/${encodeURIComponent(symbol)}?format=png`,
  `https://financialmodelingprep.com/image-stock/${encodeURIComponent(symbol)}.png`,
];

function Logo({ size, symbol }: { size: number; symbol: string }) {
  const [attempt, setAttempt] = useState(0);
  const source = logoSources(symbol)[attempt];
  const box = { width: size, height: size, borderRadius: size * 0.22 };
  if (!source) {
    return <span aria-hidden="true" className="grid shrink-0 place-items-center bg-[#dfe3ea] font-bold text-[#333]" style={{ ...box, fontSize: size * 0.34 }}>{symbol.slice(0, 2)}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element -- external logos with a fallback chain; next/image would need every host whitelisted
  return <img alt="" className="shrink-0 bg-white object-contain" loading="lazy" src={source} style={box} onError={() => setAttempt((value) => value + 1)} />;
}
