import type { Locale } from "./types";

export const ledgerStyles = ["fridge", "planner"] as const;
export type LedgerStyle = (typeof ledgerStyles)[number];

type LedgerCopy = {
  chooseStyle: string;
  styles: Record<LedgerStyle, string>;
  add: string;
  calendar: string;
  spent: (amount: string) => string;
  circled: string;
  due: string;
  more: (count: number) => string;
  empty: string;
  close: string;
  next: string;
  recurring: string;
  debts: string;
  addRecurring: string;
  addDebt: string;
  noRecurring: string;
  noDebts: string;
  monthly: string;
  yearly: string;
  subscription: string;
  inactive: string;
  remaining: (amount: string) => string;
};

export const ledgerCopy: Record<Locale, LedgerCopy> = {
  en: { chooseStyle: "Ledger style", styles: { fridge: "Fridge", planner: "Planner" }, add: "Add", calendar: "Calendar", spent: (amount) => `Spent ${amount}`, circled: "Circled: a payment is due", due: "Due", more: (count) => `${count} more`, empty: "None yet", close: "Close", next: "Next", remaining: (amount) => `${amount} left`, recurring: "Recurring", debts: "Debts", addRecurring: "Add bill", addDebt: "Add debt", noRecurring: "No recurring bills yet.", noDebts: "No debts yet.", monthly: "Monthly", yearly: "Yearly", subscription: "Subscription", inactive: "Paused" },
  es: { chooseStyle: "Estilo del registro", styles: { fridge: "Nevera", planner: "Agenda" }, add: "Anotar", calendar: "Mes", spent: (amount) => `Gastado ${amount}`, circled: "Con círculo: hay un pago", due: "Vence", more: (count) => `${count} más`, empty: "Nada todavía", close: "Cerrar", next: "Próximo", remaining: (amount) => `Quedan ${amount}`, recurring: "Fijos", debts: "Deudas", addRecurring: "Añadir gasto fijo", addDebt: "Añadir deuda", noRecurring: "Aún no hay gastos fijos.", noDebts: "Aún no hay deudas.", monthly: "Mensual", yearly: "Anual", subscription: "Suscripción", inactive: "En pausa" },
  ja: { chooseStyle: "家計簿の見た目", styles: { fridge: "冷蔵庫", planner: "手帳" }, add: "記録する", calendar: "カレンダー", spent: (amount) => `支出 ${amount}`, circled: "丸の日は支払日", due: "支払日", more: (count) => `ほか ${count} 件`, empty: "まだありません", close: "閉じる", next: "次回", remaining: (amount) => `残り ${amount}`, recurring: "固定費", debts: "ローン", addRecurring: "固定費を追加", addDebt: "ローンを追加", noRecurring: "固定費はまだありません。", noDebts: "ローンはまだありません。", monthly: "毎月", yearly: "毎年", subscription: "サブスク", inactive: "停止中" },
  ko: { chooseStyle: "가계부 스타일", styles: { fridge: "냉장고", planner: "다이어리" }, add: "기록하기", calendar: "달력", spent: (amount) => `지출 ${amount}`, circled: "동그라미: 납부일", due: "납부", more: (count) => `외 ${count}건`, empty: "아직 없음", close: "닫기", next: "다음", remaining: (amount) => `잔액 ${amount}`, recurring: "고정 지출", debts: "부채", addRecurring: "고정 지출 추가", addDebt: "부채 추가", noRecurring: "고정 지출이 아직 없습니다.", noDebts: "부채가 아직 없습니다.", monthly: "매월", yearly: "매년", subscription: "구독", inactive: "중지됨" },
  zh: { chooseStyle: "記帳頁樣式", styles: { fridge: "冰箱門", planner: "手帳" }, add: "記一筆", calendar: "月曆", spent: (amount) => `花了 ${amount}`, circled: "圈起來的是要繳錢的日子", due: "要繳", more: (count) => `還有 ${count} 筆`, empty: "還沒有", close: "收起來", next: "下次", remaining: (amount) => `剩 ${amount}`, recurring: "固定支出", debts: "債務", addRecurring: "新增固定支出", addDebt: "新增債務", noRecurring: "還沒有固定支出。", noDebts: "還沒有債務。", monthly: "每月", yearly: "每年", subscription: "訂閱", inactive: "已停用" },
};
