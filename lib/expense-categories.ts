import { tx } from "./i18n";
import type { CashflowTransaction, Locale } from "./types";

export const otherExpense = "other_expense";

export const expenseCategories = [
  { id: "food", zh: "餐飲", en: "Food" },
  { id: "transport", zh: "交通", en: "Transport" },
  { id: "housing", zh: "居住", en: "Housing" },
  { id: "shopping", zh: "購物", en: "Shopping" },
  { id: "entertainment", zh: "娛樂", en: "Entertainment" },
  { id: "health", zh: "醫療健康", en: "Health" },
  { id: "education", zh: "教育", en: "Education" },
  { id: "investment", zh: "投資投入", en: "Investment" },
  { id: otherExpense, zh: "其他支出", en: "Other" },
] as const;

/** A name the user typed under "Other" is stored as the category itself, so anything unlisted is one. */
export function isOtherExpense(category: string) {
  return category === otherExpense || !expenseCategories.some((item) => item.id === category);
}

/** Built-in ids are lowercase, so a capital keeps a typed "food" or "total" from being read as one. */
export function typedCategory(text: string) {
  const name = text.trim();
  return name ? name[0].toUpperCase() + name.slice(1) : otherExpense;
}

export function expenseCategoryLabel(category: string, locale: Locale) {
  const known = expenseCategories.find((item) => item.id === category);
  if (!known) return category;
  return locale === "zh" ? known.zh : tx(locale, known.en);
}

// Inks that stay readable on receipt and planner paper in both themes.
const inks: Record<string, string> = {
  food: "#a9791b", transport: "#4b5fb8", housing: "#7c4fa8", shopping: "#b4532f", entertainment: "#1f7f68",
  health: "#a63d5b", education: "#2f7f9c", investment: "#5c6470", [otherExpense]: "#857c66",
};
const typedInks = ["#5f7a2f", "#96466e", "#6b5230", "#3d5a80", "#b0662a"];

/** One ink per category. Typed categories take the next free ink in the order they were first used. */
export function expenseInks(transactions: CashflowTransaction[]) {
  const typed = [...new Set(transactions
    .filter((row) => row.transaction_type === "expense" && !(row.category in inks))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((row) => row.category))];
  return (category: string) => inks[category] ?? typedInks[typed.indexOf(category) % typedInks.length];
}
