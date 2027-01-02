import type { Locale } from "@/lib/types";

export type EarningsStyle = "desk" | "cinema" | "board";
export type SessionKey = "bmo" | "amc" | "";

type Copy = {
  styles: Record<EarningsStyle, string>;
  chooseStyle: string;
  previousMonth: string; nextMonth: string; previousWeek: string; nextWeek: string;
  today: string; tomorrow: string; inDays: (days: number) => string;
  sessions: Record<SessionKey, string>;
  hints: Record<SessionKey, string>;
  circled: string; held: string;
  estimate: (value: string) => string;
  beat: string; miss: string; met: string; reported: string;
  noReports: string; more: (count: number) => string;
  showings: Record<SessionKey, string>; feature: string; noFeature: string; yourTicket: string; good: string; bad: string; reviews: string;
  count: (count: number) => string;
  board: string; mine: string; columns: [string, string, string, string, string, string, string]; noHeld: string;
  loading: string; failed: string; retry: string; footnote: string;
};

export const earningsCopy: Record<Locale, Copy> = {
  zh: {
    styles: { desk: "桌曆", cinema: "電影時刻表", board: "機場看板" }, chooseStyle: "選擇行事曆樣式",
    previousMonth: "上個月", nextMonth: "下個月", previousWeek: "上一週", nextWeek: "下一週",
    today: "今天", tomorrow: "明天", inDays: (days) => `還有 ${days} 天`,
    sessions: { bmo: "盤前", amc: "盤後", "": "時間未定" }, hints: { bmo: "台灣晚上", amc: "隔天清晨", "": "公司還沒宣布" },
    circled: "紅圈是你持有的公司", held: "你持有",
    estimate: (value) => `預估 ${value}`, beat: "優於預期", miss: "低於預期", met: "符合預期", reported: "已公布",
    noReports: "這天沒有重點財報。", more: (count) => `還有 ${count} 家`,
    showings: { bmo: "早場", amc: "晚場", "": "場次未定" }, feature: "本週主打", noFeature: "這週沒有你持有的公司", yourTicket: "你的票", good: "好評", bad: "負評",
    reviews: "「好評」是實際每股獲利高於分析師預估，「負評」是低於預估。", count: (count) => `${count} 場`,
    board: "財報出發看板", mine: "我的持倉", columns: ["日期", "代號", "公司", "時段", "預估", "實際", "狀態"], noHeld: "你持有的美股，近期沒有排定的財報。",
    loading: "正在載入財報行事曆…", failed: "目前無法取得財報行事曆。", retry: "再試一次",
    footnote: "只含美股，日期以美東時間為準。預估和實際都是每股獲利，海外公司可能用自己的幣別。每天依營收挑選較大的公司，再加上你持有的。資料來源：Finnhub。",
  },
  en: {
    styles: { desk: "Desk calendar", cinema: "Cinema", board: "Departures" }, chooseStyle: "Choose a calendar style",
    previousMonth: "Previous", nextMonth: "Next", previousWeek: "Previous", nextWeek: "Next",
    today: "Today", tomorrow: "Tomorrow", inDays: (days) => `In ${days} days`,
    sessions: { bmo: "Before open", amc: "After close", "": "Time TBD" }, hints: { bmo: "Before 9:30 ET", amc: "After 16:00 ET", "": "Not announced yet" },
    circled: "Red circles are companies you hold", held: "You hold this",
    estimate: (value) => `Est. ${value}`, beat: "Beat", miss: "Missed", met: "In line", reported: "Reported",
    noReports: "No major reports this day.", more: (count) => `${count} more`,
    showings: { bmo: "Matinee", amc: "Evening", "": "Time TBD" }, feature: "Now showing", noFeature: "None of your companies this week", yourTicket: "Yours", good: "Rave", bad: "Flop",
    reviews: "“Rave” means actual EPS beat the analyst estimate; “Flop” means it fell short.", count: (count) => `${count} shows`,
    board: "Earnings departures", mine: "My holdings", columns: ["Date", "Ticker", "Company", "Session", "Est.", "Actual", "Status"], noHeld: "No reports scheduled soon for your US stocks.",
    loading: "Loading the earnings calendar…", failed: "The earnings calendar is unavailable right now.", retry: "Try again",
    footnote: "US stocks only, dated in US Eastern time. Estimates and actuals are earnings per share; foreign companies may use their own currency. Each day shows the larger companies by revenue, plus any you hold. Data: Finnhub.",
  },
  ja: {
    styles: { desk: "卓上カレンダー", cinema: "映画館", board: "空港ボード" }, chooseStyle: "カレンダーの見た目を選ぶ",
    previousMonth: "前の月", nextMonth: "次の月", previousWeek: "前の週", nextWeek: "次の週",
    today: "今日", tomorrow: "明日", inDays: (days) => `あと${days}日`,
    sessions: { bmo: "寄り前", amc: "引け後", "": "時間未定" }, hints: { bmo: "日本時間の夜", amc: "翌日の早朝", "": "まだ発表なし" },
    circled: "赤丸は保有している会社", held: "保有中",
    estimate: (value) => `予想 ${value}`, beat: "予想超え", miss: "予想割れ", met: "予想どおり", reported: "発表済み",
    noReports: "この日の主な決算はありません。", more: (count) => `ほか${count}社`,
    showings: { bmo: "朝の部", amc: "夜の部", "": "時間未定" }, feature: "今週の目玉", noFeature: "今週は保有銘柄の決算なし", yourTicket: "保有中", good: "好評", bad: "不評",
    reviews: "「好評」は実際の1株利益が予想を上回ったこと、「不評」は下回ったことを示します。", count: (count) => `${count}本`,
    board: "決算出発ボード", mine: "保有銘柄", columns: ["日付", "コード", "会社", "時間帯", "予想", "実績", "状況"], noHeld: "保有米国株の近い決算予定はありません。",
    loading: "決算カレンダーを読み込み中…", failed: "現在、決算カレンダーを取得できません。", retry: "もう一度",
    footnote: "米国株のみ、日付は米東部時間です。予想と実績は1株利益で、海外企業は自国通貨の場合があります。各日は売上の大きい会社と保有銘柄を表示します。データ：Finnhub。",
  },
  ko: {
    styles: { desk: "탁상 달력", cinema: "영화관", board: "공항 전광판" }, chooseStyle: "캘린더 모양 선택",
    previousMonth: "이전 달", nextMonth: "다음 달", previousWeek: "이전 주", nextWeek: "다음 주",
    today: "오늘", tomorrow: "내일", inDays: (days) => `${days}일 남음`,
    sessions: { bmo: "장 전", amc: "장 후", "": "시간 미정" }, hints: { bmo: "한국 시간 밤", amc: "다음 날 새벽", "": "아직 미발표" },
    circled: "빨간 원은 보유한 회사", held: "보유 중",
    estimate: (value) => `예상 ${value}`, beat: "예상 상회", miss: "예상 하회", met: "예상 부합", reported: "발표됨",
    noReports: "이 날은 주요 실적 발표가 없습니다.", more: (count) => `${count}곳 더`,
    showings: { bmo: "조조", amc: "심야", "": "시간 미정" }, feature: "이번 주 상영작", noFeature: "이번 주에는 보유 종목이 없습니다", yourTicket: "내 표", good: "호평", bad: "혹평",
    reviews: "“호평”은 실제 주당순이익이 예상보다 높았다는 뜻, “혹평”은 낮았다는 뜻입니다.", count: (count) => `${count}편`,
    board: "실적 출발 안내", mine: "내 보유 종목", columns: ["날짜", "티커", "회사", "시간대", "예상", "실제", "상태"], noHeld: "보유한 미국 주식의 가까운 실적 일정이 없습니다.",
    loading: "실적 캘린더를 불러오는 중…", failed: "지금은 실적 캘린더를 불러올 수 없습니다.", retry: "다시 시도",
    footnote: "미국 주식만 표시하며 날짜는 미 동부 시간입니다. 예상과 실제는 주당순이익이고, 해외 기업은 자국 통화일 수 있습니다. 매일 매출이 큰 회사와 보유 종목을 보여 줍니다. 데이터: Finnhub.",
  },
  es: {
    styles: { desk: "De mesa", cinema: "Cine", board: "Aeropuerto" }, chooseStyle: "Elige el estilo del calendario",
    previousMonth: "Anterior", nextMonth: "Siguiente", previousWeek: "Anterior", nextWeek: "Siguiente",
    today: "Hoy", tomorrow: "Mañana", inDays: (days) => `En ${days} días`,
    sessions: { bmo: "Antes de abrir", amc: "Tras el cierre", "": "Sin hora" }, hints: { bmo: "Antes de 9:30 ET", amc: "Después de 16:00 ET", "": "Aún sin anunciar" },
    circled: "En rojo, las empresas que tienes", held: "La tienes",
    estimate: (value) => `Est. ${value}`, beat: "Supera", miss: "No llega", met: "En línea", reported: "Publicado",
    noReports: "Sin resultados destacados este día.", more: (count) => `${count} más`,
    showings: { bmo: "Matiné", amc: "Noche", "": "Sin hora" }, feature: "En cartelera", noFeature: "Ninguna de tus empresas esta semana", yourTicket: "Tuya", good: "Éxito", bad: "Fiasco",
    reviews: "«Éxito»: el beneficio por acción superó lo previsto. «Fiasco»: quedó por debajo.", count: (count) => `${count} pases`,
    board: "Salidas de resultados", mine: "Mis acciones", columns: ["Fecha", "Símbolo", "Empresa", "Horario", "Est.", "Real", "Estado"], noHeld: "Tus acciones de EE. UU. no tienen resultados próximos.",
    loading: "Cargando el calendario de resultados…", failed: "El calendario de resultados no está disponible ahora.", retry: "Reintentar",
    footnote: "Solo acciones de EE. UU., con fechas en hora del Este. Estimado y real son beneficio por acción; las empresas extranjeras pueden usar su moneda. Cada día muestra las mayores por ingresos y las que tienes. Datos: Finnhub.",
  },
};
