"use client";

import clsx from "clsx";
import { Ellipsis, HandCoins, House, IdCard, Landmark, Repeat2, ShieldCheck, Smartphone, Zap } from "lucide-react";
import { useState } from "react";
import { shortDate } from "@/components/ledger-scenes";
import { ledgerCopy } from "@/lib/ledger-copy";
import { deskCopy } from "@/lib/ledger-desk-copy";
import { debtKinds, type Plan, type PlanKind, type recurringKinds } from "@/lib/ledger-plan";
import { planCopy } from "@/lib/ledger-plan-copy";
import type { DebtType, Locale, SubscriptionUsageStatus } from "@/lib/types";

export const planArt: Record<(typeof recurringKinds)[number], { Icon: typeof House; ink: string }> = {
  subscription: { Icon: Repeat2, ink: "#7a3e8e" },
  rent: { Icon: House, ink: "#8a5a31" },
  mortgage: { Icon: Landmark, ink: "#3b5b92" },
  insurance: { Icon: ShieldCheck, ink: "#2f6f5e" },
  utilities: { Icon: Zap, ink: "#9a6b00" },
  phone: { Icon: Smartphone, ink: "#2f6d8c" },
  loan_payment: { Icon: HandCoins, ink: "#a3412f" },
  membership: { Icon: IdCard, ink: "#a33a6a" },
  other_recurring: { Icon: Ellipsis, ink: "#5c6370" },
};

type PlanProps = { locale: Locale; plan: Plan; onPlan: (change: Partial<Plan>) => void };

/** Once, every month, every year, or a debt. Something already saved can only change how often it repeats. */
export function KindTabs({ income, locale, plan, onPlan }: PlanProps & { income: boolean }) {
  const c = planCopy[locale];
  if (income || plan.source && plan.kind === "debt") return null;
  const kinds: PlanKind[] = plan.source ? ["monthly", "yearly"] : ["once", "monthly", "yearly", "debt"];
  return (
    <div aria-label={c.kind} className="desk-kinds" role="group">
      {kinds.map((kind) => <button aria-pressed={plan.kind === kind} className="focus-ring" key={kind} onClick={() => onPlan({ kind })} type="button">{c.kinds[kind]}</button>)}
    </div>
  );
}

export function PlanFields({ locale, plan, onPlan }: PlanProps) {
  const c = planCopy[locale];
  const field = (key: "remaining" | "original" | "rate" | "lender", numeric = true) => (
    <label>
      <span>{c[key]}</span>
      <input
        className="input-control focus-ring"
        inputMode={numeric ? "decimal" : undefined}
        onChange={(event) => {
          const value = numeric ? event.target.value.replaceAll(",", "").trim() : event.target.value;
          if (!numeric || /^\d*\.?\d*$/.test(value)) onPlan({ [key]: value });
        }}
        value={plan[key]}
      />
    </label>
  );
  return (
    <div className="desk-plan">
      {plan.kind === "debt" && (
        <>
          <label>
            <span>{c.debtType}</span>
            <select className="input-control focus-ring" onChange={(event) => onPlan({ debtType: event.target.value as DebtType })} value={plan.debtType}>
              {debtKinds.map((kind) => <option key={kind} value={kind}>{c.debts[kind]}</option>)}
            </select>
          </label>
          {field("rate")}{field("remaining")}{field("original")}{field("lender", false)}
        </>
      )}
      {plan.source && plan.category === "subscription" && plan.kind !== "debt" && (
        <label>
          <span>{c.usageLabel}</span>
          <select className="input-control focus-ring" onChange={(event) => onPlan({ usage: event.target.value as SubscriptionUsageStatus })} value={plan.usage}>
            {(Object.keys(c.usage) as SubscriptionUsageStatus[]).map((status) => <option key={status} value={status}>{c.usage[status]}</option>)}
          </select>
        </label>
      )}
      {plan.source && <label className="desk-plan__check"><input checked={plan.active} onChange={(event) => onPlan({ active: event.target.checked })} type="checkbox" />{plan.kind === "debt" ? c.stillOwed : c.stillCharged}</label>}
    </div>
  );
}

export type Bill = { id: string; name: string; active: boolean; amount: string; date: string | undefined; detail: string; /** Share already paid off. */ paid?: number; onEdit: () => void };

/** A note listing every bill of one kind. Stopped ones come last, behind "more". */
export function Bills({ editingId, items, kind, locale, total, onAdd }: { editingId: string | undefined; items: Bill[]; kind: "recurring" | "debts"; locale: Locale; total: string; onAdd: () => void }) {
  const c = ledgerCopy[locale];
  const plan = planCopy[locale];
  const [open, setOpen] = useState(false);
  const sorted = [...items].sort((a, b) => Number(b.active) - Number(a.active) || (a.date ?? "9").localeCompare(b.date ?? "9"));
  const active = sorted.filter((item) => item.active).length;
  const limit = sorted.length > 6 ? Math.min(5, active) : active;
  const hidden = sorted.length - limit;
  return (
    <section className={clsx("desk-note", `is-${kind}`)}>
      <div className="flex items-center justify-between gap-2">
        <h2>{c[kind]}</h2>
        <button aria-label={kind === "debts" ? c.addDebt : c.addRecurring} className="focus-ring desk-link" onClick={onAdd} type="button">{deskCopy[locale].add}</button>
      </div>
      {active > 0 && <p className="text-sm">{total}</p>}
      {sorted.length ? (
        <ul>
          {sorted.slice(0, open ? undefined : limit).map((item) => (
            <li key={item.id}>
              <button aria-label={plan.edit(item.name)} aria-pressed={item.id === editingId} className={clsx("focus-ring", !item.active && "is-stopped")} onClick={item.onEdit} type="button">
                <small>{item.active && item.date && shortDate(item.date)}</small><span>{item.name}</span><b>{item.amount}</b>
                {(item.detail || !item.active) && <em>{item.active ? item.detail : plan.paused}</em>}
                {item.active && item.paid !== undefined && <i aria-hidden="true"><i style={{ width: `${item.paid * 100}%` }} /></i>}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm">{deskCopy[locale].none}</p>}
      {hidden > 0 && <button aria-expanded={open} className="focus-ring desk-link" onClick={() => setOpen(!open)} type="button">{open ? plan.less : c.more(hidden)}</button>}
    </section>
  );
}
