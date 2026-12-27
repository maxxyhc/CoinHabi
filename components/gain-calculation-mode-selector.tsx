"use client";

import clsx from "clsx";
import { getDictionary } from "@/lib/i18n";
import type { GainCalculationMode, Locale } from "@/lib/types";

const options: Array<{
  mode: GainCalculationMode;
  titleKey: "gainModeAverageCost" | "gainModeBreakEven" | "gainModeEstimated";
  helpKey: "gainModeAverageCostHelp" | "gainModeBreakEvenHelp" | "gainModeEstimatedHelp";
}> = [
  { mode: "average_cost", titleKey: "gainModeAverageCost", helpKey: "gainModeAverageCostHelp" },
  { mode: "break_even", titleKey: "gainModeBreakEven", helpKey: "gainModeBreakEvenHelp" },
  { mode: "estimated", titleKey: "gainModeEstimated", helpKey: "gainModeEstimatedHelp" },
];

export function GainCalculationModeSelector({
  locale,
  value,
  onChange,
}: {
  locale: Locale;
  value: GainCalculationMode;
  onChange: (mode: GainCalculationMode) => void;
}) {
  const t = getDictionary(locale);

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-ink">{t.gainCalculationMethod}</legend>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
        {options.map((option) => {
          const selected = value === option.mode;
          return (
            <label
              className={clsx(
                "flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors",
                selected ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--surface-hover)]",
              )}
              key={option.mode}
            >
              <input
                checked={selected}
                className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]"
                name="gain-calculation-mode"
                onChange={() => onChange(option.mode)}
                type="radio"
                value={option.mode}
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{t[option.titleKey]}</span>
                <span className="mt-0.5 block text-xs leading-5 text-titanium">{t[option.helpKey]}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
