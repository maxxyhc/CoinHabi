import type { billGroups, RunwayAssets, RunwayEvent } from "./finance-view";
import type { Locale } from "./types";

export const financeViews = ["year", "runway"] as const;
export type FinanceViewId = (typeof financeViews)[number];

type FinanceCopy = {
  switchLabel: string;
  views: Record<FinanceViewId, string>;
  groups: Record<(typeof billGroups)[number], string>;
  others: string;
  ring: string;
  saved: string;
  savedSoFar: string;
  overspent: string;
  ofIncome: (percent: string) => string;
  headline: (month: string, income: string, out: string) => string;
  legend: string;
  legendUsual: string;
  billsCounted: string;
  similar: string;
  within: string;
  netWorth: string;
  owed: string;
  noMonth: (month: string) => string;
  noRecords: string;
  until: string;
  farFuture: string;
  months: (count: string) => string;
  years: (count: string) => string;
  more: (amount: string) => string;
  less: (amount: string) => string;
  aboveAdvice: (amount: string) => string;
  belowAdvice: (amount: string) => string;
  adviceLine: string;
  ifHappens: string;
  events: Record<RunwayEvent, (amount: string) => string>;
  livingOn: string;
  assets: Record<keyof RunwayAssets, string>;
  monthlyCost: string;
  basis: (finishedMonths: number) => string;
  dashed: string;
  noHoldings: string;
  noCost: string;
};

export const financeCopy: Record<Locale, FinanceCopy> = {
  zh: {
    switchLabel: "切換畫面", views: { year: "錢花去哪", runway: "能撐多久" },
    groups: { "bill:debt": "還債", "bill:subscription": "訂閱", "bill:fixed": "固定帳單" }, others: "其他",
    ring: "過去十二個月的收支", saved: "存下", savedSoFar: "目前存下", overspent: "超支",
    ofIncome: (percent) => `收入的 ${percent}`, headline: (month, income, out) => `${month}，賺 ${income}，花 ${out}`,
    legend: "圈外的虛線框是存下來的錢。", legendUsual: "橫條上的直線是平常的水準。", billsCounted: "這個月還沒到期的帳單也先算進去了。", similar: "差不多", within: "還沒超過",
    netWorth: "現在的淨資產", owed: "還欠", noMonth: (month) => `${month}沒有記帳`, noRecords: "還沒有記帳紀錄。到記帳頁記下第一筆，這裡就會開始長出來。",
    until: "明天起沒有收入，賣掉投資可以撐到", farFuture: "50 年以上", months: (count) => `${count} 個月`, years: (count) => `${count} 年`,
    more: (amount) => `多 ${amount}`, less: (amount) => `少 ${amount}`, aboveAdvice: (amount) => `比建議的 6 個月多 ${amount}`, belowAdvice: (amount) => `比建議的 6 個月少 ${amount}`, adviceLine: "建議撐過這裡，6 個月",
    ifHappens: "如果發生這些事", events: { stocks: () => "股市跌三成", crypto: () => "加密貨幣腰斬", emergency: (amount) => `突然要用 ${amount}`, essentials: () => "只花必要的錢" },
    livingOn: "現在靠什麼撐", assets: { tw: "台股", us: "美股", crypto: "加密貨幣" }, monthlyCost: "平均每個月花掉",
    basis: (count) => count ? `每月花費用 ${count} 個完整月份的記帳，加上現在的固定帳單和還款計算。` : "目前只有這個月的記帳，先用它推估整個月，記滿一個月會更準。",
    dashed: "虛線是什麼都沒發生時的樣子。「只花必要的錢」是把餐飲、購物、交通、娛樂減四成。",
    noHoldings: "記下第一筆投資後，就能看到可以撐多久。", noCost: "先到記帳頁記幾筆支出，才算得出可以撐多久。",
  },
  en: {
    switchLabel: "Switch view", views: { year: "Where it goes", runway: "How long it lasts" },
    groups: { "bill:debt": "Debt", "bill:subscription": "Subscriptions", "bill:fixed": "Fixed bills" }, others: "Other",
    ring: "Income and spending over twelve months", saved: "saved", savedSoFar: "saved so far", overspent: "overspent",
    ofIncome: (percent) => `${percent} of income`, headline: (month, income, out) => `${month}: earned ${income}, spent ${out}`,
    legend: "Dashed boxes outside the ring are what you saved.", legendUsual: "The line on each bar is your usual amount.", billsCounted: "Bills still due this month are already counted.", similar: "As usual", within: "Under usual",
    netWorth: "Net worth now", owed: "Still owed", noMonth: (month) => `Nothing logged in ${month}`, noRecords: "Nothing logged yet. Add your first entry in the ledger and this will start to grow.",
    until: "With no income from tomorrow, selling your investments lasts until", farFuture: "50+ years", months: (count) => `${count} months`, years: (count) => `${count} years`,
    more: (amount) => `+${amount}`, less: (amount) => `−${amount}`, aboveAdvice: (amount) => `${amount} more than the suggested 6 months`, belowAdvice: (amount) => `${amount} short of the suggested 6 months`, adviceLine: "Aim past here: 6 months",
    ifHappens: "If this happens", events: { stocks: () => "Stocks drop 30%", crypto: () => "Crypto halves", emergency: (amount) => `You suddenly need ${amount}`, essentials: () => "You spend on essentials only" },
    livingOn: "What you would live on", assets: { tw: "Taiwan stocks", us: "US stocks", crypto: "Crypto" }, monthlyCost: "Average monthly cost",
    basis: (count) => count ? `Monthly cost uses ${count} full ${count === 1 ? "month" : "months"} of records plus your current bills and repayments.` : "Only this month is on record, so it is stretched to a full month. A full month of records will be more accurate.",
    dashed: "The dashed line is where you stand if nothing happens. Essentials only cuts food, shopping, transport and entertainment by 40%.",
    noHoldings: "Add your first investment to see how long it would last.", noCost: "Log a few expenses first to see how long your money would last.",
  },
  ja: {
    switchLabel: "表示を切り替え", views: { year: "使い道", runway: "何か月もつか" },
    groups: { "bill:debt": "返済", "bill:subscription": "サブスク", "bill:fixed": "固定費" }, others: "その他",
    ring: "過去12か月の収支", saved: "貯まった額", savedSoFar: "今のところの貯金", overspent: "赤字",
    ofIncome: (percent) => `収入の ${percent}`, headline: (month, income, out) => `${month}：収入 ${income}、支出 ${out}`,
    legend: "輪の外の点線は貯まったお金です。", legendUsual: "棒の上の縦線はいつもの金額です。", billsCounted: "今月これから払う分も含めています。", similar: "いつも通り", within: "いつも以下",
    netWorth: "現在の純資産", owed: "残りの借入", noMonth: (month) => `${month}は記録がありません`, noRecords: "まだ記録がありません。家計簿に最初の1件を追加すると、ここに表示されます。",
    until: "明日から収入がなくなった場合、投資を売って暮らせるのは", farFuture: "50年以上", months: (count) => `${count} か月`, years: (count) => `${count} 年`,
    more: (amount) => `+${amount}`, less: (amount) => `−${amount}`, aboveAdvice: (amount) => `目安の6か月より ${amount} 長い`, belowAdvice: (amount) => `目安の6か月まであと ${amount}`, adviceLine: "目安は6か月",
    ifHappens: "もしこうなったら", events: { stocks: () => "株が30%下落", crypto: () => "暗号資産が半減", emergency: (amount) => `急に ${amount} が必要`, essentials: () => "必要なものだけに使う" },
    livingOn: "暮らしを支える資産", assets: { tw: "台湾株", us: "米国株", crypto: "暗号資産" }, monthlyCost: "毎月の平均支出",
    basis: (count) => count ? `毎月の支出は、${count} か月分の記録と現在の固定費・返済から計算しています。` : "今月の記録しかないため、1か月分に引き伸ばした概算です。1か月分たまるとより正確になります。",
    dashed: "点線は何も起きなかった場合です。「必要なものだけ」は食費・買い物・交通・娯楽を40%減らします。",
    noHoldings: "最初の投資を記録すると、何か月もつかが分かります。", noCost: "先に支出をいくつか記録してください。",
  },
  ko: {
    switchLabel: "화면 전환", views: { year: "어디에 썼나", runway: "얼마나 버티나" },
    groups: { "bill:debt": "부채 상환", "bill:subscription": "구독", "bill:fixed": "고정 청구" }, others: "기타",
    ring: "지난 12개월 수입과 지출", saved: "저축", savedSoFar: "현재까지 저축", overspent: "초과 지출",
    ofIncome: (percent) => `수입의 ${percent}`, headline: (month, income, out) => `${month}: 수입 ${income}, 지출 ${out}`,
    legend: "고리 바깥 점선은 저축한 돈입니다.", legendUsual: "막대 위의 선은 평소 금액입니다.", billsCounted: "이번 달에 아직 남은 청구도 포함했습니다.", similar: "평소와 비슷", within: "평소 이하",
    netWorth: "현재 순자산", owed: "남은 부채", noMonth: (month) => `${month} 기록 없음`, noRecords: "아직 기록이 없습니다. 가계부에 첫 내역을 추가하면 여기에 나타납니다.",
    until: "내일부터 수입이 없다면 투자를 팔아 버틸 수 있는 시점", farFuture: "50년 이상", months: (count) => `${count}개월`, years: (count) => `${count}년`,
    more: (amount) => `+${amount}`, less: (amount) => `−${amount}`, aboveAdvice: (amount) => `권장 6개월보다 ${amount} 더`, belowAdvice: (amount) => `권장 6개월보다 ${amount} 부족`, adviceLine: "권장 기준 6개월",
    ifHappens: "이런 일이 생기면", events: { stocks: () => "주식 30% 하락", crypto: () => "암호화폐 반토막", emergency: (amount) => `갑자기 ${amount} 필요`, essentials: () => "꼭 필요한 곳에만 지출" },
    livingOn: "버티게 해 주는 자산", assets: { tw: "대만 주식", us: "미국 주식", crypto: "암호화폐" }, monthlyCost: "월평균 지출",
    basis: (count) => count ? `월 지출은 ${count}개월치 기록과 현재 고정 청구, 상환액으로 계산했습니다.` : "이번 달 기록만 있어 한 달치로 늘려 추정했습니다. 한 달을 채우면 더 정확해집니다.",
    dashed: "점선은 아무 일도 없을 때입니다. 꼭 필요한 지출만은 식비, 쇼핑, 교통, 여가를 40% 줄입니다.",
    noHoldings: "첫 투자를 기록하면 얼마나 버틸 수 있는지 볼 수 있습니다.", noCost: "먼저 지출을 몇 건 기록해 주세요.",
  },
  es: {
    switchLabel: "Cambiar vista", views: { year: "En qué se va", runway: "Cuánto dura" },
    groups: { "bill:debt": "Deuda", "bill:subscription": "Suscripciones", "bill:fixed": "Gastos fijos" }, others: "Otros",
    ring: "Ingresos y gastos de doce meses", saved: "ahorrado", savedSoFar: "ahorrado hasta hoy", overspent: "de más",
    ofIncome: (percent) => `${percent} del ingreso`, headline: (month, income, out) => `${month}: ganaste ${income}, gastaste ${out}`,
    legend: "Los recuadros punteados fuera del anillo son lo que ahorraste.", legendUsual: "La línea en cada barra es lo habitual.", billsCounted: "Los pagos pendientes de este mes ya están incluidos.", similar: "Lo habitual", within: "Por debajo",
    netWorth: "Patrimonio actual", owed: "Por pagar", noMonth: (month) => `Sin registros en ${month}`, noRecords: "Aún no hay registros. Anota el primero en el libro y aparecerá aquí.",
    until: "Sin ingresos desde mañana, vender tus inversiones alcanza hasta", farFuture: "Más de 50 años", months: (count) => `${count} meses`, years: (count) => `${count} años`,
    more: (amount) => `+${amount}`, less: (amount) => `−${amount}`, aboveAdvice: (amount) => `${amount} más que los 6 meses sugeridos`, belowAdvice: (amount) => `${amount} menos que los 6 meses sugeridos`, adviceLine: "Meta: pasar de 6 meses",
    ifHappens: "Si pasa esto", events: { stocks: () => "La bolsa cae 30%", crypto: () => "Las criptos caen a la mitad", emergency: (amount) => `Necesitas ${amount} de golpe`, essentials: () => "Gastas solo en lo esencial" },
    livingOn: "De qué vivirías", assets: { tw: "Acciones de Taiwán", us: "Acciones de EE. UU.", crypto: "Cripto" }, monthlyCost: "Gasto mensual medio",
    basis: (count) => count ? `El gasto mensual usa ${count} ${count === 1 ? "mes completo" : "meses completos"} de registros más tus pagos fijos y deudas actuales.` : "Solo hay registros de este mes, así que se estima el mes completo. Con un mes entero será más preciso.",
    dashed: "La línea punteada es si no pasa nada. Lo esencial recorta 40% en comida, compras, transporte y ocio.",
    noHoldings: "Añade tu primera inversión para ver cuánto duraría.", noCost: "Anota primero algunos gastos.",
  },
};
