"use client";

import { ChevronDown, Pencil, ScanFace } from "lucide-react";
import { useState } from "react";
import { ApplePayAutoLog } from "./apple-pay-autolog";
import { CardReminders, type CardReminderProps } from "./card-reminders";
import { useTheme } from "./theme-toggle";
import { localeNames, localeOrder, tx } from "@/lib/i18n";
import { settingsCopy, type SettingsCopy } from "@/lib/settings-copy";
import { supportedCurrencies, type Currency, type Locale } from "@/lib/types";

/** A wallet card that carries the name, language, currency and look; each is changed right on the card. */
export function SettingsPage({
  biometricAvailable,
  biometricLock,
  demo,
  displayCurrency,
  ledgerCurrency,
  locale,
  portfolioName,
  userEmail,
  userId,
  onBiometricLockChange,
  onDeleteAccount,
  onDisplayCurrencyChange,
  onLocaleChange,
  onPortfolioNameChange,
  onSignOut,
  ...cardProps
}: CardReminderProps & {
  biometricAvailable: boolean;
  biometricLock: boolean;
  demo: boolean;
  displayCurrency: Currency;
  ledgerCurrency: Currency;
  locale: Locale;
  portfolioName: string;
  userEmail: string;
  userId: string;
  onBiometricLockChange: (next: boolean) => void;
  onDeleteAccount: () => Promise<void>;
  onDisplayCurrencyChange: (currency: Currency) => void;
  onLocaleChange: (locale: Locale) => void;
  onPortfolioNameChange: (name: string) => void;
  onSignOut: () => void;
}) {
  const c = settingsCopy[locale];
  const [theme, selectTheme] = useTheme();

  return (
    <div className="settings">
      <section className="settings__card">
        <label className="settings__name">
          {/* Remounts when the saved name arrives, so typing never fights the stored value. */}
          <input
            aria-label={c.name}
            autoComplete="off"
            defaultValue={portfolioName}
            enterKeyHint="done"
            key={portfolioName}
            maxLength={12}
            onBlur={(event) => event.target.value.trim() !== portfolioName && onPortfolioNameChange(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && !event.nativeEvent.isComposing && event.currentTarget.blur()}
            placeholder={c.namePlaceholder}
          />
          <Pencil aria-hidden="true" size={17} />
        </label>
        <p className="settings__email">{demo ? c.demo : userEmail}</p>
        <div className="settings__picks">
          <Pick label={c.language} onChange={(value) => onLocaleChange(value as Locale)} options={localeOrder.map((item) => [item, localeNames[item]])} value={locale} />
          <Pick label={c.currency} onChange={(value) => onDisplayCurrencyChange(value as Currency)} options={supportedCurrencies.map((item) => [item, item])} value={displayCurrency} />
          <Pick label={c.theme} onChange={(value) => selectTheme(value as typeof theme)} options={[["light", tx(locale, "Light")], ["dark", tx(locale, "Dark")]]} value={theme} />
        </div>
      </section>

      <div className="settings__rows">
        {biometricAvailable && <Toggle checked={biometricLock} icon={<ScanFace aria-hidden="true" size={21} />} label={c.lock} onChange={onBiometricLockChange} />}
        <CardReminders {...cardProps} locale={locale} />
        <ApplePayAutoLog demo={demo} ledgerCurrency={ledgerCurrency} locale={locale} userId={userId} />
      </div>

      {!demo && <Leave c={c} onDelete={onDeleteAccount} onSignOut={onSignOut} />}
    </div>
  );
}

/** The native select lies invisibly over the text, so the card shows plain words but opens the system menu. */
function Pick({ label, options, value, onChange }: {
  label: string;
  options: [string, string][];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="settings__pick">
      <span>{label}</span>
      <b aria-hidden="true">{options.find(([id]) => id === value)?.[1]}<ChevronDown size={16} /></b>
      <select onChange={(event) => onChange(event.target.value)} value={value}>
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}

function Toggle({ checked, icon, label, onChange }: {
  checked: boolean;
  icon: React.ReactNode;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button aria-checked={checked} className="settings__row" onClick={() => onChange(!checked)} role="switch" type="button">
      {icon}<span>{label}</span><i aria-hidden="true" />
    </button>
  );
}

function Leave({ c, onDelete, onSignOut }: { c: SettingsCopy; onDelete: () => Promise<void>; onSignOut: () => void }) {
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState("");

  async function remove() {
    setDeleting(true);
    setFailure("");
    try {
      await onDelete();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : c.removeFailed);
      setDeleting(false);
    }
  }

  return (
    <div className="settings__leave">
      <button onClick={onSignOut} type="button">{c.signOut}</button>
      {!asking && <button className="is-quiet" onClick={() => setAsking(true)} type="button">{c.remove}</button>}
      {asking && (
        <div className="settings__danger">
          <p>{c.removeWarning}</p>
          <input aria-label={c.removeType} autoCapitalize="characters" autoComplete="off" onChange={(event) => setTyped(event.target.value)} placeholder={c.removeType} value={typed} />
          {failure && <p role="alert">{failure}</p>}
          <button disabled={deleting} onClick={() => { setAsking(false); setTyped(""); setFailure(""); }} type="button">{c.cancel}</button>
          <button className="is-final" disabled={typed !== "DELETE" || deleting} onClick={remove} type="button">{deleting ? c.removing : c.removeNow}</button>
        </div>
      )}
    </div>
  );
}
