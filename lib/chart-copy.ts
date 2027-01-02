import type { Locale } from "./types";

type ChartCopy = {
  plate: string; subscriptions: (amount: string) => string; tryStop: string; stopped: (amount: string) => string; noSubscriptions: string; rest: (count: number) => string;
  netWorth: string; estimated: string;
};

export const chartCopy: Record<Locale, ChartCopy> = {
  zh: { plate: "收入和支出", subscriptions: (a) => `訂閱一年 ${a}`, tryStop: "點一個，看停掉能多存多少", stopped: (a) => `停掉的話，一年多存 ${a}`, noSubscriptions: "還沒有訂閱。在記帳頁新增固定支出時，可以標成訂閱。", rest: (n) => `其他 ${n} 個`, netWorth: "淨資產", estimated: "用記帳紀錄往回推算，沒有算當時的股價。" },
  en: { plate: "Income and spending", subscriptions: (a) => `Subscriptions: ${a} a year`, tryStop: "Pick one to see what stopping it saves", stopped: (a) => `Stopping saves ${a} a year`, noSubscriptions: "No subscriptions yet. Mark a fixed expense as a subscription in the ledger.", rest: (n) => `${n} others`, netWorth: "Net worth", estimated: "Worked back from your records, without past market prices." },
  ja: { plate: "収入と支出", subscriptions: (a) => `サブスク 年間 ${a}`, tryStop: "選ぶと、解約で浮く金額がわかります", stopped: (a) => `解約すると年間 ${a} 浮きます`, noSubscriptions: "サブスクはまだありません。記帳ページの固定費で設定できます。", rest: (n) => `その他 ${n} 件`, netWorth: "純資産", estimated: "記録から逆算した目安です。当時の株価は含みません。" },
  ko: { plate: "수입과 지출", subscriptions: (a) => `구독료 1년 ${a}`, tryStop: "하나를 누르면 해지 시 절약액을 보여줘요", stopped: (a) => `해지하면 1년에 ${a} 절약`, noSubscriptions: "아직 구독이 없어요. 가계부의 고정 지출에서 구독으로 표시할 수 있어요.", rest: (n) => `기타 ${n}개`, netWorth: "순자산", estimated: "기록으로 거꾸로 계산한 값이며 당시 주가는 반영하지 않았어요." },
  es: { plate: "Ingresos y gastos", subscriptions: (a) => `Suscripciones: ${a} al año`, tryStop: "Elige una para ver cuánto ahorras sin ella", stopped: (a) => `Sin ellas ahorras ${a} al año`, noSubscriptions: "Aún no hay suscripciones. Márcalas al añadir un gasto fijo.", rest: (n) => `${n} más`, netWorth: "Patrimonio neto", estimated: "Calculado hacia atrás con tus registros, sin precios de mercado pasados." },
};
