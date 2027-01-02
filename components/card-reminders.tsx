"use client";

import { ChevronDown, CreditCard, Trash2 } from "lucide-react";
import { useState } from "react";
import { cardDay } from "@/lib/card-reminders";
import { settingsCopy } from "@/lib/settings-copy";
import type { Debt, Locale } from "@/lib/types";

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

export type CardReminderProps = {
  cardReminders: boolean;
  debts: Debt[];
  nativePlatform: boolean;
  onCardRemindersChange: (next: boolean) => Promise<boolean>;
  onDeleteDebt: (id: string) => void;
  onSaveCard: (day: number, card: { id: string } | { name: string }) => Promise<boolean>;
};

/** Which day each credit card is due. The cards are ordinary debts, so the ledger calendar circles them too. */
export function CardReminders({ cardReminders, debts, locale, nativePlatform, onCardRemindersChange, onDeleteDebt, onSaveCard }: CardReminderProps & { locale: Locale }) {
  const c = settingsCopy[locale];
  const cards = debts.filter((debt) => debt.is_active && debt.debt_type === "credit_card").sort((a, b) => cardDay(a) - cardDay(b));
  const [name, setName] = useState("");
  const [day, setDay] = useState(15);
  const [saving, setSaving] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const daySelect = (label: string, value: number, onChange: (day: number) => void) => (
    <span className="settings__day">
      <select aria-label={label} onChange={(event) => onChange(Number(event.target.value))} value={value}>
        {DAYS.map((item) => <option key={item} value={item}>{c.cardDay(item)}</option>)}
      </select>
      <ChevronDown aria-hidden="true" size={15} />
    </span>
  );

  async function notify(next: boolean) {
    setBlocked(!(await onCardRemindersChange(next)));
  }

  return (
    <details className="settings__more">
      <summary className="settings__row">
        <CreditCard aria-hidden="true" size={21} /><span>{c.cards}</span>
        {cards.length > 0 && <small>{c.cardCount(cards.length)}</small>}
        <ChevronDown aria-hidden="true" size={18} />
      </summary>
      <div>
        {nativePlatform ? (
          <button aria-checked={cardReminders} className="settings__row" onClick={() => notify(!cardReminders)} role="switch" type="button">
            <span>{c.notify}</span><i aria-hidden="true" />
          </button>
        ) : <p>{c.webOnly}</p>}
        {nativePlatform && <p>{c.notifyHelp}</p>}
        {blocked && <p className="text-rose" role="alert">{c.blocked}</p>}
        {cards.length > 0 && (
          <ul>
            {cards.map((card) => (
              <li key={card.id}>
                <span>{card.name}</span>
                {daySelect(`${card.name} ${c.cardDate}`, cardDay(card), (next) => onSaveCard(next, { id: card.id }))}
                <button aria-label={c.removeCard(card.name)} onClick={() => window.confirm(c.removeCardAsk(card.name)) && onDeleteDebt(card.id)} type="button"><Trash2 aria-hidden="true" size={17} /></button>
              </li>
            ))}
          </ul>
        )}
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (!name.trim() || saving) return;
            setSaving(true);
            if (await onSaveCard(day, { name: name.trim() })) setName("");
            setSaving(false);
          }}
        >
          <input aria-label={c.cardName} autoComplete="off" maxLength={40} onChange={(event) => setName(event.target.value)} placeholder={c.cardName} value={name} />
          {daySelect(c.cardDate, day, setDay)}
          <button disabled={!name.trim() || saving} type="submit">{c.addCard}</button>
        </form>
      </div>
    </details>
  );
}
