import type { Locale } from "./types";

export const deskStyles = ["typewriter", "jar", "record", "cluster"] as const;
export type DeskStyle = (typeof deskStyles)[number];

export const recordPlayers = ["walnut", "suitcase", "gramophone", "decks", "wallcd"] as const;
export type RecordPlayer = (typeof recordPlayers)[number];

export type DeskCopy = {
  chooseStyle: string;
  styles: Record<DeskStyle, string>;
  entryTab: string;
  budgetTab: string;
  choosePlayer: string;
  /** One character where the language has one; an icon otherwise. */
  swap: string | null;
  players: Record<RecordPlayer, string>;
  incomes: Record<string, string>;
  other: string;
  left: string;
  over: string;
  spent: string;
  titles: { jar: string; record: string; cluster: string };
  actions: Record<DeskStyle, string>;
  typeHere: string;
  typeExample: string;
  what: string;
  amount: string;
  onDate: (date: string) => string;
  needAmount: string;
  note: string;
  update: string;
  cancel: string;
  remove: string;
  add: string;
  showAll: string;
  none: string;
  record: (month: string) => string;
  monthSpent: string;
  where: string;
  which: string;
  pull: string;
  share: (percent: number, count: number) => string;
  ofBudget: (amount: string, count: number) => string;
  perDay: string;
  fuel: string;
  empty: string;
  full: string;
  date: string;
  onTrack: string;
  tooFast: string;
  dailyMax: (amount: string) => string;
};

export const deskCopy: Record<Locale, DeskCopy> = {
  en: {
    chooseStyle: "Ledger style", styles: { typewriter: "Typewriter", jar: "Jar", record: "Records", cluster: "Dashboard" }, entryTab: "Ledger", budgetTab: "Budgets",
    choosePlayer: "Change player", swap: null, players: { walnut: "Walnut", suitcase: "Suitcase", gramophone: "Gramophone", decks: "DJ decks", wallcd: "Wall CD" },
    incomes: { salary: "Salary", bonus: "Bonus", side_income: "Side income", investment_income: "Investments", other_income: "Other income" }, other: "Other",
    left: "Left", over: "Over by", spent: "Spent", titles: { jar: "Take money out", record: "Record a track", cluster: "What did this trip cost?" },
    actions: { typewriter: "Print it", jar: "Save", record: "Cut the record", cluster: "Save" }, typeHere: "Type below…", typeExample: "e.g. Lunch 120",
    what: "What was it?", amount: "Amount", onDate: (date) => `Goes on ${date}. Pick a day to change it.`, needAmount: "Add an amount first", note: "Add a note", update: "Update", cancel: "Cancel", remove: "Delete", add: "Add", showAll: "Show all", none: "None yet",
    record: (month) => `${month} record`, monthSpent: "Spent this month", where: "Where", which: "Which day", pull: "Pull for the next category", share: (percent, count) => `${percent}% of spending, ${count} records`, ofBudget: (amount, count) => `${amount}, ${count} records`,
    perDay: "Average a day", fuel: "Fuel", empty: "E", full: "F", date: "Date", onTrack: "On track", tooFast: "Spending too fast", dailyMax: (amount) => `Up to ${amount} a day`,
  },
  es: {
    chooseStyle: "Estilo del registro", styles: { typewriter: "Máquina", jar: "Frasco", record: "Discos", cluster: "Tablero" }, entryTab: "Registro", budgetTab: "Presupuestos",
    choosePlayer: "Cambiar tocadiscos", swap: null, players: { walnut: "Nogal", suitcase: "Maleta", gramophone: "Gramófono", decks: "Platos DJ", wallcd: "CD de pared" },
    incomes: { salary: "Salario", bonus: "Bono", side_income: "Ingreso extra", investment_income: "Inversiones", other_income: "Otros ingresos" }, other: "Otro",
    left: "Queda", over: "Exceso", spent: "Gastado", titles: { jar: "Saca dinero", record: "Graba una pista", cluster: "¿Cuánto costó el viaje?" },
    actions: { typewriter: "Imprimir", jar: "Guardar", record: "Grabar", cluster: "Guardar" }, typeHere: "Escribe abajo…", typeExample: "p. ej. Comida 120",
    what: "¿Qué fue?", amount: "Importe", onDate: (date) => `Se anota el ${date}. Elige un día para cambiarlo.`, needAmount: "Añade primero un importe", note: "Añadir nota", update: "Actualizar", cancel: "Cancelar", remove: "Eliminar", add: "Añadir", showAll: "Ver todo", none: "Nada todavía",
    record: (month) => `Disco de ${month}`, monthSpent: "Gastado este mes", where: "En qué", which: "Qué día", pull: "Tira para ver otra categoría", share: (percent, count) => `${percent}% del gasto, ${count} registros`, ofBudget: (amount, count) => `${amount}, ${count} registros`,
    perDay: "Media al día", fuel: "Nivel", empty: "E", full: "F", date: "Fecha", onTrack: "Vas bien", tooFast: "Gastas muy rápido", dailyMax: (amount) => `Máx. ${amount} al día`,
  },
  ja: {
    chooseStyle: "家計簿の見た目", styles: { typewriter: "タイプ", jar: "貯金びん", record: "レコード", cluster: "メーター" }, entryTab: "家計簿", budgetTab: "予算",
    choosePlayer: "プレーヤーを替える", swap: "替", players: { walnut: "木目", suitcase: "トランク", gramophone: "蓄音機", decks: "DJ", wallcd: "壁掛けCD" },
    incomes: { salary: "給与", bonus: "賞与", side_income: "副収入", investment_income: "投資収入", other_income: "その他収入" }, other: "その他",
    left: "あと", over: "超過", spent: "支出", titles: { jar: "お金を取り出す", record: "1曲録音する", cluster: "今回の出費は？" },
    actions: { typewriter: "印字する", jar: "記録する", record: "録音する", cluster: "記録" }, typeHere: "下に入力…", typeExample: "例：ランチ 1200",
    what: "何に使った？", amount: "金額", onDate: (date) => `${date} に記録。日付を選ぶと変わります`, needAmount: "先に金額を入力してください", note: "メモを追加", update: "更新", cancel: "キャンセル", remove: "削除", add: "追加", showAll: "すべて表示", none: "まだありません",
    record: (month) => `${month}のレコード`, monthSpent: "今月の支出", where: "使い道", which: "どの日", pull: "引くと次の分類へ", share: (percent, count) => `支出の ${percent}%、${count} 件`, ofBudget: (amount, count) => `${amount}、${count} 件`,
    perDay: "1日平均", fuel: "残量", empty: "空", full: "満", date: "日付", onTrack: "このペースなら大丈夫", tooFast: "使いすぎのペース", dailyMax: (amount) => `1日 ${amount} まで`,
  },
  ko: {
    chooseStyle: "가계부 스타일", styles: { typewriter: "타자기", jar: "저금통", record: "레코드", cluster: "계기판" }, entryTab: "가계부", budgetTab: "예산",
    choosePlayer: "플레이어 바꾸기", swap: null, players: { walnut: "원목", suitcase: "가방형", gramophone: "축음기", decks: "DJ 덱", wallcd: "벽걸이 CD" },
    incomes: { salary: "급여", bonus: "보너스", side_income: "부수입", investment_income: "투자 수입", other_income: "기타 수입" }, other: "기타",
    left: "남은 돈", over: "초과", spent: "지출", titles: { jar: "돈 꺼내기", record: "한 곡 녹음하기", cluster: "이번엔 얼마 썼나요?" },
    actions: { typewriter: "인쇄하기", jar: "기록하기", record: "녹음하기", cluster: "기록" }, typeHere: "아래에 입력…", typeExample: "예: 점심 12000",
    what: "무엇을 샀나요?", amount: "금액", onDate: (date) => `${date}에 기록됩니다. 날짜를 눌러 바꾸세요`, needAmount: "먼저 금액을 입력하세요", note: "메모 추가", update: "수정", cancel: "취소", remove: "삭제", add: "추가", showAll: "모두 보기", none: "아직 없음",
    record: (month) => `${month} 레코드`, monthSpent: "이번 달 지출", where: "어디에", which: "어느 날", pull: "당기면 다음 분류", share: (percent, count) => `지출의 ${percent}%, ${count}건`, ofBudget: (amount, count) => `${amount}, ${count}건`,
    perDay: "하루 평균", fuel: "잔량", empty: "E", full: "F", date: "날짜", onTrack: "이 속도면 괜찮아요", tooFast: "지출이 빨라요", dailyMax: (amount) => `하루 최대 ${amount}`,
  },
  zh: {
    chooseStyle: "記帳頁樣式", styles: { typewriter: "打字機", jar: "存錢罐", record: "唱片機", cluster: "儀表板" }, entryTab: "記帳", budgetTab: "預算",
    choosePlayer: "換唱機", swap: "換", players: { walnut: "木紋唱盤", suitcase: "手提唱機", gramophone: "留聲機", decks: "DJ 雙盤", wallcd: "壁掛 CD 機" },
    incomes: { salary: "薪資", bonus: "獎金", side_income: "副業收入", investment_income: "投資收入", other_income: "其他收入" }, other: "其他",
    left: "還能花", over: "超支", spent: "花了", titles: { jar: "拿錢出來", record: "錄一首進去", cluster: "這一趟花了什麼？" },
    actions: { typewriter: "印上去", jar: "記下來", record: "錄進唱片", cluster: "記下來" }, typeHere: "在下面打字…", typeExample: "例如：午餐 120",
    what: "買了什麼？", amount: "金額", onDate: (date) => `記在 ${date}，點別天可以換日期`, needAmount: "先填金額", note: "加備註", update: "更新", cancel: "取消", remove: "刪除", add: "新增", showAll: "看全部", none: "還沒有",
    record: (month) => `${month}唱片`, monthSpent: "這個月花了", where: "花在哪", which: "哪一天", pull: "拉一下，換下一類", share: (percent, count) => `占全部支出 ${percent}%，共 ${count} 筆`, ofBudget: (amount, count) => `${amount}，共 ${count} 筆`,
    perDay: "平均每天花", fuel: "油量", empty: "空", full: "滿", date: "日期", onTrack: "照這樣花，不會超支", tooFast: "花太快，會超支", dailyMax: (amount) => `每天最多 ${amount}`,
  },
};
