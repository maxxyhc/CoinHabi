import type { PlanKind, recurringKinds } from "./ledger-plan";
import type { DebtType, Locale, SubscriptionUsageStatus } from "./types";

type PlanCopy = {
  kind: string;
  kinds: Record<PlanKind, string>;
  categories: Record<(typeof recurringKinds)[number], string>;
  debts: Record<DebtType, string>;
  usage: Record<SubscriptionUsageStatus, string>;
  due: Record<Exclude<PlanKind, "once">, (date: string, day: number) => string>;
  /** For the one-line form. */
  examples: Record<Exclude<PlanKind, "once">, string>;
  name: string; payment: string; needName: string; save: string; remaining: string; original: string; rate: string; lender: string; debtType: string; usageLabel: string;
  stillCharged: string; stillOwed: string; ask: (name: string) => string; perMonth: (amount: string) => string; owed: (amount: string) => string; yearly: string; paused: string; less: string; edit: (name: string) => string;
};

export const planCopy: Record<Locale, PlanCopy> = {
  en: {
    kind: "How often", kinds: { once: "Just once", monthly: "Every month", yearly: "Every year", debt: "Debt" },
    categories: { subscription: "Subscription", rent: "Rent", mortgage: "Mortgage", insurance: "Insurance", utilities: "Utilities", phone: "Phone", loan_payment: "Loan", membership: "Membership", other_recurring: "Other" },
    debts: { mortgage: "Mortgage", car_loan: "Car loan", student_loan: "Student loan", credit_card: "Credit card", personal_loan: "Personal loan", other: "Other" },
    usage: { active: "Using it", rarely_used: "Rarely used", consider_canceling: "Consider canceling" },
    due: { monthly: (_, day) => `Charged on day ${day} of each month. Pick a day to change it.`, yearly: (date) => `Charged every year on ${date}. Pick a day to change it.`, debt: (_, day) => `Paid on day ${day} of each month. Pick a day to change it.` },
    examples: { monthly: "e.g. Rent 1500", yearly: "e.g. Insurance 960", debt: "e.g. Car loan 420 (monthly payment)" },
    name: "Name", payment: "Monthly payment", needName: "Add a name first", save: "Add it", remaining: "Still owed", original: "Borrowed (optional)", rate: "Yearly rate %", lender: "Lender (optional)", debtType: "Type", usageLabel: "Still using it?",
    stillCharged: "Still charged", stillOwed: "Still paying", ask: (name) => `Delete “${name}”? This cannot be undone.`, perMonth: (amount) => `About ${amount} a month`, owed: (amount) => `${amount} owed`, yearly: "yearly", paused: "stopped", less: "Show less", edit: (name) => `Edit ${name}`,
  },
  es: {
    kind: "Frecuencia", kinds: { once: "Solo una vez", monthly: "Cada mes", yearly: "Cada año", debt: "Deuda" },
    categories: { subscription: "Suscripción", rent: "Alquiler", mortgage: "Hipoteca", insurance: "Seguro", utilities: "Suministros", phone: "Teléfono", loan_payment: "Préstamo", membership: "Membresía", other_recurring: "Otros" },
    debts: { mortgage: "Hipoteca", car_loan: "Préstamo de coche", student_loan: "Préstamo de estudios", credit_card: "Tarjeta de crédito", personal_loan: "Préstamo personal", other: "Otra" },
    usage: { active: "La uso", rarely_used: "La uso poco", consider_canceling: "Quizá cancelar" },
    due: { monthly: (_, day) => `Se cobra el día ${day} de cada mes. Elige otro día para cambiarlo.`, yearly: (date) => `Se cobra cada año el ${date}. Elige otro día para cambiarlo.`, debt: (_, day) => `Se paga el día ${day} de cada mes. Elige otro día para cambiarlo.` },
    examples: { monthly: "ej. Alquiler 900", yearly: "ej. Seguro 400", debt: "ej. Coche 300 (pago mensual)" },
    name: "Nombre", payment: "Pago mensual", needName: "Primero pon un nombre", save: "Añadir", remaining: "Falta por pagar", original: "Importe inicial (opcional)", rate: "Interés anual %", lender: "Entidad (opcional)", debtType: "Tipo", usageLabel: "¿La sigues usando?",
    stillCharged: "Se sigue cobrando", stillOwed: "Se sigue pagando", ask: (name) => `¿Eliminar «${name}»? No se puede deshacer.`, perMonth: (amount) => `Unos ${amount} al mes`, owed: (amount) => `Faltan ${amount}`, yearly: "anual", paused: "parado", less: "Ver menos", edit: (name) => `Editar ${name}`,
  },
  ja: {
    kind: "頻度", kinds: { once: "今回だけ", monthly: "毎月", yearly: "毎年", debt: "借入" },
    categories: { subscription: "サブスク", rent: "家賃", mortgage: "住宅ローン", insurance: "保険", utilities: "光熱・通信", phone: "携帯", loan_payment: "ローン", membership: "会費", other_recurring: "その他" },
    debts: { mortgage: "住宅ローン", car_loan: "自動車ローン", student_loan: "奨学金", credit_card: "クレジットカード", personal_loan: "個人の借入", other: "その他" },
    usage: { active: "使っている", rarely_used: "あまり使わない", consider_canceling: "解約を検討" },
    due: { monthly: (_, day) => `毎月${day}日に引き落とし。日付を押すと変更`, yearly: (date) => `毎年${date}に引き落とし。日付を押すと変更`, debt: (_, day) => `毎月${day}日に返済。日付を押すと変更` },
    examples: { monthly: "例：家賃 80000", yearly: "例：保険 50000", debt: "例：車のローン 30000（毎月の返済）" },
    name: "名前", payment: "毎月の返済額", needName: "先に名前を入力", save: "追加する", remaining: "残りの借入", original: "借りた額（任意）", rate: "年利 %", lender: "借入先（任意）", debtType: "種類", usageLabel: "まだ使っている？",
    stillCharged: "引き落とし中", stillOwed: "返済中", ask: (name) => `「${name}」を削除しますか？元に戻せません。`, perMonth: (amount) => `毎月およそ ${amount}`, owed: (amount) => `残り ${amount}`, yearly: "毎年", paused: "停止中", less: "閉じる", edit: (name) => `${name} を編集`,
  },
  ko: {
    kind: "반복", kinds: { once: "이번만", monthly: "매월", yearly: "매년", debt: "부채" },
    categories: { subscription: "구독", rent: "월세", mortgage: "주택대출", insurance: "보험", utilities: "공과금", phone: "휴대폰", loan_payment: "대출", membership: "회비", other_recurring: "기타" },
    debts: { mortgage: "주택대출", car_loan: "자동차 대출", student_loan: "학자금 대출", credit_card: "신용카드", personal_loan: "개인 대출", other: "기타" },
    usage: { active: "사용 중", rarely_used: "거의 안 씀", consider_canceling: "해지 고려" },
    due: { monthly: (_, day) => `매월 ${day}일 결제. 날짜를 눌러 바꾸세요`, yearly: (date) => `매년 ${date} 결제. 날짜를 눌러 바꾸세요`, debt: (_, day) => `매월 ${day}일 상환. 날짜를 눌러 바꾸세요` },
    examples: { monthly: "예: 월세 500000", yearly: "예: 보험 300000", debt: "예: 자동차 대출 300000 (월 상환액)" },
    name: "이름", payment: "월 상환액", needName: "먼저 이름을 입력하세요", save: "추가하기", remaining: "남은 금액", original: "빌린 금액(선택)", rate: "연이율 %", lender: "빌린 곳(선택)", debtType: "종류", usageLabel: "아직 사용하나요?",
    stillCharged: "결제 중", stillOwed: "상환 중", ask: (name) => `‘${name}’을(를) 삭제할까요? 되돌릴 수 없습니다.`, perMonth: (amount) => `매월 약 ${amount}`, owed: (amount) => `${amount} 남음`, yearly: "매년", paused: "중지됨", less: "접기", edit: (name) => `${name} 수정`,
  },
  zh: {
    kind: "多久一次", kinds: { once: "只有這次", monthly: "每月固定", yearly: "每年固定", debt: "債務" },
    categories: { subscription: "訂閱", rent: "房租", mortgage: "房貸", insurance: "保險", utilities: "水電網路", phone: "手機費", loan_payment: "貸款", membership: "會員費", other_recurring: "其他" },
    debts: { mortgage: "房貸", car_loan: "車貸", student_loan: "學貸", credit_card: "信用卡", personal_loan: "私人借款", other: "其他" },
    usage: { active: "有在用", rarely_used: "很少用", consider_canceling: "考慮取消" },
    due: { monthly: (_, day) => `每月 ${day} 日扣款，點別天可以換日期`, yearly: (date) => `每年 ${date} 扣款，點別天可以換日期`, debt: (_, day) => `每月 ${day} 日繳款，點別天可以換日期` },
    examples: { monthly: "例如：房租 15000", yearly: "例如：保險 9600", debt: "例如：車貸 8000（每月還多少）" },
    name: "名稱", payment: "每月還多少", needName: "先填名稱", save: "加進去", remaining: "還剩多少沒還", original: "原本借多少（選填）", rate: "年利率 %", lender: "跟誰借的（選填）", debtType: "種類", usageLabel: "還有在用嗎？",
    stillCharged: "還在扣款", stillOwed: "還在還", ask: (name) => `要刪除「${name}」嗎？刪除後無法復原。`, perMonth: (amount) => `每月約 ${amount}`, owed: (amount) => `還剩 ${amount}`, yearly: "每年", paused: "已停用", less: "收起來", edit: (name) => `編輯 ${name}`,
  },
};
