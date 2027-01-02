type Card = { name: string; next_payment_date: string };
type Words = { title: string; soon: (name: string, date: string) => string; today: (name: string) => string };

const LEAD_DAYS = 3;
const HOUR = 9;
/** iOS keeps at most 64 pending notifications per app and silently drops the rest. */
const LIMIT = 60;

export const cardDay = (card: Card) => Number(card.next_payment_date.slice(8, 10));

const lastDay = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

/** The next date that really has this day, so "31" is not stored as the 28th and lost. */
export function dateForDay(day: number, today: Date) {
  let month = today.getMonth() + (day < today.getDate() ? 1 : 0);
  while (lastDay(today.getFullYear(), month) < day) month += 1;
  const date = new Date(today.getFullYear(), month, day);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** A year of reminders, three days before and on the day itself. Short months use their last day. */
export function buildCardReminders(cards: Card[], now: Date, words: Words) {
  const reminders: Array<{ at: Date; body: string; title: string }> = [];
  for (const card of cards) {
    for (let offset = 0; offset <= 12; offset += 1) {
      const month = now.getMonth() + offset;
      const day = Math.min(cardDay(card), lastDay(now.getFullYear(), month));
      const due = new Date(now.getFullYear(), month, day, HOUR);
      const soon = new Date(now.getFullYear(), month, day - LEAD_DAYS, HOUR);
      reminders.push(
        { at: soon, body: words.soon(card.name, `${due.getMonth() + 1}/${due.getDate()}`), title: words.title },
        { at: due, body: words.today(card.name), title: words.title },
      );
    }
  }
  return reminders.filter((item) => item.at > now).sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, LIMIT);
}
