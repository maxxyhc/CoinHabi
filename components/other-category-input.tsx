"use client";

import { useState } from "react";
import { otherExpense } from "@/lib/expense-categories";
import type { Locale } from "@/lib/types";

const copy: Record<Locale, { label: string; placeholder: string }> = {
  en: { label: "Name of the other category", placeholder: "Type a category, e.g. Pets" },
  es: { label: "Nombre de la otra categoría", placeholder: "Escribe una categoría, p. ej. Mascotas" },
  ja: { label: "その他の分類名", placeholder: "分類名を入力（例：ペット）" },
  ko: { label: "기타 분류 이름", placeholder: "분류 입력 (예: 반려동물)" },
  zh: { label: "其他分類的名稱", placeholder: "自己輸入分類，例如：寵物" },
};

/** Names a category under "Other"; left empty, the expense stays plain "Other". */
export function OtherCategoryInput({ category, locale, onChange }: { category: string; locale: Locale; onChange: (category: string) => void }) {
  // Kept apart from the saved value: rewriting the field mid-composition breaks Chinese input.
  const [text, setText] = useState(category === otherExpense ? "" : category);
  return (
    <input
      aria-label={copy[locale].label}
      className="input-control focus-ring mt-2 w-full px-3 text-ink"
      maxLength={20}
      onChange={(event) => {
        setText(event.target.value);
        const name = event.target.value.trim();
        // Built-in ids are lowercase, so a capital keeps a typed "food" or "total" from being read as one.
        onChange(name ? name[0].toUpperCase() + name.slice(1) : otherExpense);
      }}
      placeholder={copy[locale].placeholder}
      value={text}
    />
  );
}
