"use client";

import clsx from "clsx";
import {
  BriefcaseBusiness, CalendarDays, Car, Check, ChevronLeft, CircleEllipsis, Delete, Gamepad2, Gift, GraduationCap, HeartPulse,
  House, Laptop, LoaderCircle, Pencil, ShoppingBag, Trash2, TrendingUp, Utensils, X, type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatExact } from "@/components/holding-form";
import { OtherCategoryInput } from "@/components/other-category-input";
import { usePadKeys } from "@/components/use-pad-keys";
import { amountTotal, groupAmount, isSum, typeAmount, type AmountKey } from "@/lib/amount-keys";
import { expenseCategories, expenseCategoryLabel, expenseInks, isOtherExpense, otherExpense } from "@/lib/expense-categories";
import { tx } from "@/lib/i18n";
import type { CashflowTransactionInput, CashflowType, Currency, Locale } from "@/lib/types";

type Copy = {
  tip: string; needAmount: string; saving: string; saved: (category: string, amount: string) => string; undo: string;
  note: string; today: string; yesterday: string; erase: string; clear: string; done: string; back: string; failed: string;
};
const copy: Record<Locale, Copy> = {
  en: { tip: "Enter an amount, then tap a category to save", needAmount: "Enter an amount first", saving: "Saving…", saved: (category, amount) => `${category} ${amount} saved`, undo: "Undo", note: "Note (optional)", today: "Today", yesterday: "Yesterday", erase: "Delete last digit", clear: "Clear amount", done: "Save", back: "Back to categories", failed: "Not saved. Try again." },
  es: { tip: "Escribe el importe y toca una categoría para guardar", needAmount: "Primero escribe un importe", saving: "Guardando…", saved: (category, amount) => `${category} ${amount} guardado`, undo: "Deshacer", note: "Nota (opcional)", today: "Hoy", yesterday: "Ayer", erase: "Borrar último dígito", clear: "Borrar importe", done: "Guardar", back: "Volver a categorías", failed: "No se guardó. Inténtalo otra vez." },
  ja: { tip: "金額を入力し、分類を押すと保存します", needAmount: "先に金額を入力してください", saving: "保存中…", saved: (category, amount) => `${category} ${amount} を記録しました`, undo: "元に戻す", note: "メモ（任意）", today: "今日", yesterday: "昨日", erase: "1文字削除", clear: "金額を消去", done: "保存", back: "分類に戻る", failed: "保存できませんでした。もう一度お試しください。" },
  ko: { tip: "금액을 입력하고 분류를 누르면 저장됩니다", needAmount: "먼저 금액을 입력하세요", saving: "저장 중…", saved: (category, amount) => `${category} ${amount} 기록됨`, undo: "되돌리기", note: "메모 (선택)", today: "오늘", yesterday: "어제", erase: "한 자리 지우기", clear: "금액 지우기", done: "저장", back: "분류로 돌아가기", failed: "저장하지 못했습니다. 다시 시도하세요." },
  zh: { tip: "輸入金額，再按分類就存好", needAmount: "先輸入金額", saving: "儲存中…", saved: (category, amount) => `${category} ${amount} 已記下`, undo: "復原", note: "備註，可不填", today: "今天", yesterday: "昨天", erase: "刪除一位", clear: "清除金額", done: "存好", back: "回到分類", failed: "沒有存成功，請再試一次。" },
};
const dateLocales: Record<Locale, string> = { en: "en-US", es: "es-ES", ja: "ja-JP", ko: "ko-KR", zh: "zh-TW" };

const expenseIcons: Record<string, LucideIcon> = {
  food: Utensils, transport: Car, housing: House, shopping: ShoppingBag, entertainment: Gamepad2,
  health: HeartPulse, education: GraduationCap, investment: TrendingUp, [otherExpense]: CircleEllipsis,
};
const incomeCategories = [
  { id: "salary", en: "Salary", icon: BriefcaseBusiness, ink: "#1f7f68" },
  { id: "bonus", en: "Bonus", icon: Gift, ink: "#a9791b" },
  { id: "side_income", en: "Side income", icon: Laptop, ink: "#4b5fb8" },
  { id: "investment_income", en: "Investment income", icon: TrendingUp, ink: "#5c6470" },
  { id: "other_income", en: "Other", icon: CircleEllipsis, ink: "#857c66" },
];
const expenseInk = expenseInks([]);

const keys: AmountKey[] = ["7", "8", "9", "delete", "4", "5", "6", "+", "1", "2", "3", "−", ".", "0", "00", "clear"];

function dayKey(daysAgo: number) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function currencySymbol(currency: Currency) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).formatToParts(0).find((part) => part.type === "currency")?.value ?? currency;
}

/** Adding: type an amount, tap a category, saved; the sheet stays open for the next one. Editing: the category is only picked. */
export function MobileRecordSheet({
  editing: openedForEditing,
  error,
  initial,
  locale,
  onClose,
  onDelete,
  onSave,
  onUndo,
}: {
  editing: boolean;
  error: string;
  initial: CashflowTransactionInput;
  locale: Locale;
  onClose: () => void;
  onDelete: () => void;
  /** Resolves to the saved record's id, or false when nothing was saved. */
  onSave: (record: CashflowTransactionInput) => Promise<string | false>;
  onUndo: (id: string) => Promise<boolean>;
}) {
  const c = copy[locale];
  // Saving resets the shared form, so the sheet keeps its own copy of what is being typed.
  const [editing] = useState(openedForEditing);
  const [draft, setDraft] = useState(initial);
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [last, setLast] = useState<{ id: string; record: CashflowTransactionInput } | null>(null);
  const sheetRef = useRef<HTMLElement>(null);

  const total = amountTotal(draft.amount);
  const expense = draft.transaction_type === "expense";
  const labelOf = (record: CashflowTransactionInput) => record.transaction_type === "expense"
    ? expenseCategoryLabel(record.category, locale)
    : tx(locale, incomeCategories.find((item) => item.id === record.category)?.en ?? "Other");
  const tiles = expense
    ? expenseCategories.map((item) => ({ id: item.id as string, icon: expenseIcons[item.id], ink: expenseInk(item.id), label: expenseCategoryLabel(item.id, locale) }))
    : incomeCategories.map((item) => ({ ...item, label: tx(locale, item.en) }));
  const selected = expense && isOtherExpense(draft.category) ? otherExpense : draft.category;

  const update = (change: Partial<CashflowTransactionInput>) => setDraft((current) => ({ ...current, ...change }));
  const press = (key: AmountKey) => {
    setNudge(0);
    setDraft((current) => ({ ...current, amount: typeAmount(current.amount, key) }));
  };

  async function save(category: string) {
    if (busy) return;
    if (!(total > 0)) {
      setNudge((count) => count + 1);
      return;
    }
    const record = { ...draft, amount: String(total), category };
    setBusy(true);
    setFailed(false);
    setLast(null);
    setNaming(false);
    // Cleared at once so the next amount can be typed while this one is saved.
    if (!editing) setDraft({ ...draft, amount: "", description: "" });
    const id = await onSave(record).catch(() => false as const);
    setBusy(false);
    if (id === false) {
      setFailed(true);
      if (!editing) setDraft((current) => current.amount || current.description ? current : { ...record, amount: draft.amount });
    } else if (editing) onClose();
    else setLast({ id, record });
  }

  async function undo() {
    if (!last || busy) return;
    setBusy(true);
    const removed = await onUndo(last.id).catch(() => false);
    setBusy(false);
    setFailed(!removed);
    if (!removed) return;
    setDraft(last.record);
    setLast(null);
  }

  useEffect(() => sheetRef.current?.focus(), []);

  usePadKeys((key) => press(key as AmountKey), naming ? () => setNaming(false) : onClose);

  const sum = isSum(draft.amount);
  const shown = sum ? groupAmount(String(total)) : groupAmount(draft.amount) || "0";
  const dateLabel = draft.transaction_date === dayKey(0) ? c.today
    : draft.transaction_date === dayKey(1) ? c.yesterday
      : new Date(`${draft.transaction_date}T00:00`).toLocaleDateString(dateLocales[locale], { month: "short", day: "numeric" });

  return (
    <section
      aria-label={tx(locale, editing ? "Edit record" : "Add transaction")}
      aria-modal="true"
      className="record-sheet"
      lang={dateLocales[locale]}
      ref={sheetRef}
      role="dialog"
      tabIndex={-1}
    >
      <div className="flex items-center justify-between">
        <div className="flex gap-5" role="group">
          {(["expense", "income"] as CashflowType[]).map((type) => (
            <button
              aria-pressed={draft.transaction_type === type}
              className="record-sheet__tab focus-ring"
              key={type}
              onClick={() => {
                if (type === draft.transaction_type) return;
                update({ transaction_type: type, category: type === "expense" ? expenseCategories[0].id : incomeCategories[0].id });
                setNaming(false);
                setLast(null);
              }}
              type="button"
            >
              {tx(locale, type === "expense" ? "Expense" : "Income")}
            </button>
          ))}
        </div>
        <button aria-label={tx(locale, "Close")} className="focus-ring -mr-2.5 grid h-11 w-11 place-items-center rounded-full text-titanium" onClick={onClose} type="button">
          <X size={22} />
        </button>
      </div>

      <div className={clsx("record-sheet__amount", nudge > 0 && "is-nudged")} key={nudge}>
        <p className="min-h-6 truncate text-titanium">{sum && groupAmount(draft.amount)}</p>
        <p aria-live="polite" className={clsx("record-sheet__total", !total && "text-titanium", shown.length > 10 ? "text-[2.1rem]" : shown.length > 7 ? "text-[2.9rem]" : "text-[3.75rem]")}>
          <span className="record-sheet__symbol">{currencySymbol(draft.currency)}</span>{shown}
        </p>
      </div>

      <div className="flex min-h-11 items-center gap-2 text-[15px]" role="status">
        {busy ? <><LoaderCircle aria-hidden="true" className="shrink-0 animate-spin text-titanium" size={18} />{c.saving}</>
          : failed ? <span className="text-rose">{error || c.failed}</span>
          : last ? (
            <>
              <Check aria-hidden="true" className="shrink-0 text-mint" size={19} />
              <span className="min-w-0 truncate">{c.saved(labelOf(last.record), formatExact(Number(last.record.amount), last.record.currency))}</span>
              <button className="focus-ring ml-auto min-h-11 shrink-0 rounded px-1 font-semibold text-[var(--accent)]" onClick={undo} type="button">{c.undo}</button>
            </>
          ) : nudge > 0 ? <span className="text-rose">{c.needAmount}</span>
          : !editing && <span className="text-titanium">{c.tip}</span>}
      </div>

      <div className="record-sheet__details">
        <label className="record-sheet__date">
          <CalendarDays aria-hidden="true" size={17} />
          {dateLabel}
          <input aria-label={tx(locale, "Date")} onChange={(event) => event.target.value && update({ transaction_date: event.target.value })} type="date" value={draft.transaction_date} />
        </label>
        <label className="record-sheet__note">
          <Pencil aria-hidden="true" className="shrink-0" size={16} />
          <input aria-label={tx(locale, "Description")} onChange={(event) => update({ description: event.target.value })} placeholder={c.note} value={draft.description} />
        </label>
      </div>

      {naming ? (
        <div className="record-sheet__naming">
          <button aria-label={c.back} className="focus-ring -ml-2 mt-2 grid h-11 w-11 shrink-0 place-items-center" onClick={() => setNaming(false)} type="button"><ChevronLeft aria-hidden="true" size={24} /></button>
          <div className="min-w-0 flex-1"><OtherCategoryInput category={draft.category} locale={locale} onChange={(category) => update({ category })} /></div>
          <button className="primary-button focus-ring mt-2 min-h-12 shrink-0 rounded-full px-5 font-semibold" onClick={() => editing ? setNaming(false) : save(draft.category)} type="button">{c.done}</button>
        </div>
      ) : (
        <div className={clsx("record-sheet__tiles", !editing && (busy || !(total > 0)) && "opacity-50")}>
          {tiles.map(({ icon: Icon, id, ink, label }) => (
            <button
              aria-pressed={editing ? selected === id : undefined}
              className={clsx("focus-ring", editing && selected === id && "is-selected", last && !busy && (last.record.category === id) && "is-saved")}
              key={id}
              onClick={() => {
                if (id === otherExpense && (editing || total > 0)) {
                  if (!editing || selected !== otherExpense) update({ category: otherExpense });
                  setNaming(true);
                } else if (editing) update({ category: id });
                else void save(id);
              }}
              type="button"
            >
              <span style={{ background: ink }}><Icon aria-hidden="true" size={19} /></span>
              {editing && id === otherExpense && selected === id ? labelOf(draft) : label}
            </button>
          ))}
        </div>
      )}

      <div className="record-sheet__pad">
        {keys.map((key) => (
          <button
            aria-label={key === "delete" ? c.erase : key === "clear" ? c.clear : undefined}
            className={clsx("focus-ring", /^(?:delete|clear|\+|−)$/.test(key) && "text-[var(--accent)]")}
            key={key}
            onClick={() => press(key)}
            type="button"
          >
            {key === "delete" ? <Delete aria-hidden="true" size={22} /> : key === "clear" ? "C" : key}
          </button>
        ))}
      </div>

      {editing && (
        <div className="mt-3 flex gap-3">
          <button aria-label={tx(locale, "Delete")} className="focus-ring grid min-h-12 w-14 shrink-0 place-items-center rounded-full border border-rose/30 text-rose" disabled={busy} onClick={onDelete} type="button"><Trash2 size={18} /></button>
          <button className="primary-button focus-ring min-h-12 flex-1 rounded-full font-semibold disabled:opacity-60" disabled={busy} onClick={() => save(draft.category)} type="button">{tx(locale, "Save changes")}</button>
        </div>
      )}
    </section>
  );
}
