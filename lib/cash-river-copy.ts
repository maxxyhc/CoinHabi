import type { Locale } from "./types";

type RiverCopy = {
  /** Text before and after the share of income, which is set in the accent colour. */
  pressure: [string, string];
  noIncome: string;
  income: string; spending: string; left: string; short: string; rest: string;
  month: string; year: string; lastYear: string;
  estimate: string; hint: string; empty: string; perMonth: (amount: string) => string; edit: (name: string) => string;
};

export const riverCopy: Record<Locale, RiverCopy> = {
  en: { pressure: ["", " of income goes to fixed bills and debts first"], noIncome: "No income logged yet", income: "Income", spending: "Spending", left: "Estimated leftover", short: "Short by", rest: "Everything else", month: "Month", year: "Year", lastYear: "Last 12 months", estimate: "Fixed bills and debts use today's amounts.", hint: "Pick a stream to see what is in it.", empty: "Log income or an expense and it will start flowing here.", perMonth: (amount) => `${amount} a month`, edit: (name) => `Edit ${name}` },
  es: { pressure: ["El ", " de los ingresos se va primero en gastos fijos y deudas"], noIncome: "Aún no hay ingresos", income: "Ingresos", spending: "Gastos", left: "Sobrante estimado", short: "Faltan", rest: "Todo lo demás", month: "Mes", year: "Año", lastYear: "Últimos 12 meses", estimate: "Los gastos fijos y las deudas usan los importes de hoy.", hint: "Elige un flujo para ver qué contiene.", empty: "Registra un ingreso o gasto y empezará a fluir aquí.", perMonth: (amount) => `${amount} al mes`, edit: (name) => `Editar ${name}` },
  ja: { pressure: ["収入の ", " は、先に固定費と借入に消えます"], noIncome: "まだ収入の記録がありません", income: "収入", spending: "支出", left: "残る見込み", short: "不足", rest: "その他まとめ", month: "月", year: "年", lastYear: "直近12か月", estimate: "固定費と借入は現在の金額で計算しています。", hint: "流れを選ぶと中身が見られます。", empty: "収入や支出を記録すると、ここにお金が流れ始めます。", perMonth: (amount) => `毎月 ${amount}`, edit: (name) => `${name} を編集` },
  ko: { pressure: ["수입의 ", "가 먼저 고정 지출과 부채로 나가요"], noIncome: "아직 수입 기록이 없어요", income: "수입", spending: "지출", left: "예상 잔액", short: "부족", rest: "나머지 전체", month: "월", year: "년", lastYear: "최근 12개월", estimate: "고정 지출과 부채는 현재 금액으로 계산했어요.", hint: "흐름을 고르면 내역을 볼 수 있어요.", empty: "수입이나 지출을 기록하면 여기에서 흐르기 시작해요.", perMonth: (amount) => `매월 ${amount}`, edit: (name) => `${name} 수정` },
  zh: { pressure: ["收入的 ", " 先被固定支出和債務拿走"], noIncome: "還沒有記收入", income: "收入", spending: "支出", left: "預估結餘", short: "不夠", rest: "其他合計", month: "月", year: "年", lastYear: "近 12 個月", estimate: "固定支出和債務是用現在的金額算的。", hint: "點一條水流，看看裡面有什麼。", empty: "記下第一筆收入或支出，錢就會開始在這裡流動。", perMonth: (amount) => `每月 ${amount}`, edit: (name) => `編輯 ${name}` },
};
