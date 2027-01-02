"use client";

import { CheckCircle2 } from "lucide-react";
import { supportedCurrencies, type Currency, type Locale } from "@/lib/types";

export function SaveToast({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-[80] flex justify-center px-4 lg:bottom-8"
      role="status"
    >
      <div className="flex items-center gap-2 rounded-full border border-line bg-[var(--surface-raised)] px-4 py-2.5 text-sm font-semibold text-ink shadow-lg">
        <CheckCircle2 className="text-mint" size={18} />
        {message}
      </div>
    </div>
  );
}

const ledgerCurrencyLabel: Record<Locale, string> = {
  en: "Ledger currency",
  es: "Moneda del registro",
  ja: "家計簿の通貨",
  ko: "가계부 통화",
  zh: "記帳幣別",
};

/** `inline` shows only the code, to sit inside a line of text. */
export function LedgerCurrencySelect({ inline = false, locale, value, onChange }: { inline?: boolean; locale: Locale; value: Currency; onChange: (currency: Currency) => void }) {
  return (
    <select
      aria-label={ledgerCurrencyLabel[locale]}
      className={inline ? "focus-ring ledger-currency" : "focus-ring h-9 rounded-full border border-line bg-panel px-3 pr-8 text-sm text-ink"}
      title={ledgerCurrencyLabel[locale]}
      value={value}
      onChange={(event) => onChange(event.target.value as Currency)}
    >
      {supportedCurrencies.map((currency) => (
        <option key={currency} value={currency}>{!inline && `${ledgerCurrencyLabel[locale]}${locale === "zh" ? "：" : ": "}`}{currency}</option>
      ))}
    </select>
  );
}
