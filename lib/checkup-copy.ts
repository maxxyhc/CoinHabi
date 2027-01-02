import type { Locale } from "@/lib/types";

export type CheckupTestKey = "growth" | "focus" | "crypto" | "swing" | "fall" | "market" | "average" | "rsi" | "range" | "earnings";

type Test = { name: string; measure: string; usual: string };

type Copy = {
  all: string;
  title: (name: string | null) => string;
  summary: (count: number, total: string) => string;
  gain: (total: string, realized: string) => string;
  position: (price: string, weight: string) => string;
  watch: (count: number) => string;
  fine: (count: number) => string;
  allFine: string;
  spread: string;
  place: string;
  by: { type: string; each: string; currency: string };
  other: string;
  subject: string;
  checks: string;
  overall: (names: string, more: number) => string;
  healthy: string;
  ask: string;
  checking: string;
  failed: string;
  retry: string;
  noHistory: string;
  empty: string;
  excluded: (names: string) => string;
  note: string;
  you: string;
  market: string;
  marketMoves: string;
  itMoves: (steps: string) => string;
  cold: string;
  hot: string;
  low: string;
  high: string;
  ok: string;
  attention: string;
  times: (value: string) => string;
  tests: Record<CheckupTestKey, Test>;
  say: {
    growth: (market: string, gap: string, ahead: boolean) => string;
    focus: (tenths: number, name: string, ok: boolean, fund: boolean) => string;
    crypto: (share: string, ok: boolean) => string;
    swing: (ok: boolean) => string;
    fall: (drop: string, ok: boolean) => string;
    market: (beta: string, level: -1 | 0 | 1) => string;
    average: (above: boolean) => string;
    rsi: (level: -1 | 0 | 1) => string;
    range: (low: string, high: string, off: string) => string;
    earnings: (ratio: string, ok: boolean) => string;
  };
};

export const checkupCopy: Record<Locale, Copy> = {
  zh: {
    all: "整個組合",
    title: (name) => name ? `${name} 的健檢` : "你的資產健檢",
    summary: (count, total) => `${count} 檔，共 ${total}`,
    gain: (total, realized) => `累計損益 ${total}，其中已實現 ${realized}`,
    position: (price, weight) => `現價 ${price}，占你的資產 ${weight}`,
    watch: (count) => `${count} 項留意`,
    fine: (count) => `${count} 項正常`,
    allFine: "全部正常",
    spread: "資產分布",
    place: "在你資產裡的位置",
    by: { type: "類別", each: "每一檔", currency: "幣別" },
    other: "其他",
    subject: "選擇檢查對象",
    checks: "檢查項目",
    overall: (names, more) => `這次主要看${names}${more ? `等，另外還有 ${more} 項` : ""}，其他都正常。`,
    healthy: "各項都正常，繼續保持。",
    ask: "點任何一項，我解釋給你聽",
    checking: "正在讀取一年的股價",
    failed: "歷史股價暫時讀不到，只能先看資產分布。",
    retry: "再試一次",
    noHistory: "這一檔沒有足夠的歷史股價，暫時不能檢查。",
    empty: "先到持倉頁記下第一筆，就可以做健檢。",
    excluded: (names) => `沒有完整一年股價，沒算進整個組合的走勢：${names}`,
    note: "把你現在的持倉套回過去一年的股價計算，不含股息。參考範圍是一般常見的標準，不是買賣建議。",
    you: "你",
    market: "大盤",
    marketMoves: "大盤動 1 步",
    itMoves: (steps) => `它動 ${steps} 步`,
    cold: "冷",
    hot: "熱",
    low: "最低",
    high: "最高",
    ok: "正常",
    attention: "留意",
    times: (value) => `${value} 倍`,
    tests: {
      growth: { name: "成長", measure: "近一年報酬", usual: "參考：和美股大盤 S&P 500 一樣或更好" },
      focus: { name: "偏食", measure: "最大一檔", usual: "參考：單一檔不超過 30%，ETF 除外" },
      crypto: { name: "驗血", measure: "加密貨幣占比", usual: "參考：不超過 35%" },
      swing: { name: "心跳", measure: "股價波動", usual: "參考：一年波動，整個組合不到 25%，單一檔不到 35%" },
      fall: { name: "舊傷", measure: "最深跌過", usual: "參考：一年內最多跌不到 20%" },
      market: { name: "反射", measure: "跟大盤連動", usual: "參考：美股大盤的 0.7 到 1.3 倍" },
      average: { name: "氣色", measure: "60 日均線", usual: "參考：股價在 60 日均線以上" },
      rsi: { name: "體溫", measure: "RSI", usual: "參考：14 日 RSI 在 30 到 70" },
      range: { name: "身高", measure: "一年內位置", usual: "參考：在一年高低點中間的 20% 到 80%" },
      earnings: { name: "伙食費", measure: "本益比", usual: "參考：10 到 30 倍，成長股通常比較高" },
    },
    say: {
      growth: (market, gap, ahead) => `同一段時間大盤 ${market}，你長得比較${ahead ? "快，多了" : "慢，少了"} ${gap} 個百分點。`,
      focus: (tenths, name, ok, fund) => `每 10 元大約有 ${tenths} 元在${name}。${fund ? "它是 ETF，裡面本來就有很多檔，不算偏食。" : ok ? "吃得很均衡。" : "吃得太偏了，它感冒你就跟著感冒。"}`,
      crypto: (share, ok) => `加密貨幣起伏最大，現在占 ${share}，${ok ? "還在虛線以下。" : "已經超過虛線。"}`,
      swing: (ok) => `線跳得越高，代表每天漲跌越大。${ok ? "目前心跳平穩。" : "目前心跳偏快，帳面數字會忽大忽小。"}`,
      fall: (drop, ok) => `過去一年，從高點往下最多跌過 ${drop}。${ok ? "傷口不算深。" : "這一跤摔得不輕，要有心理準備可能再發生。"}`,
      market: (beta, level) => `大盤漲跌 1%，它大約漲跌 ${beta}%。${level > 0 ? "反應比大盤大。" : level < 0 ? "不太跟著大盤走。" : "和大盤差不多。"}`,
      average: (above) => `實線是股價，虛線是 60 天平均。股價現在在平均的${above ? "上面，氣色不錯。" : "下面，有點沒精神。"}`,
      rsi: (level) => level > 0 ? "最近漲得太急，有點發燒。" : level < 0 ? "最近跌得太急，手腳冰冷。" : "最近漲跌不急，體溫正常。",
      range: (low, high, off) => `一年最低 ${low}，最高 ${high}，現在離最高點 ${off}。`,
      earnings: (ratio, ok) => `等於付 ${ratio} 元，買它一年賺的 1 元。${ok ? "價格在常見範圍。" : "橘色是超過 30 的部分，算偏貴。"}`,
    },
  },
  en: {
    all: "Everything",
    title: (name) => name ? `${name} checkup` : "Your portfolio checkup",
    summary: (count, total) => `${count} ${count === 1 ? "holding" : "holdings"}, ${total} in total`,
    gain: (total, realized) => `Total gain ${total}, of which ${realized} realized`,
    position: (price, weight) => `Now ${price}, ${weight} of your assets`,
    watch: (count) => `${count} to watch`,
    fine: (count) => `${count} normal`,
    allFine: "All normal",
    spread: "Where your money is",
    place: "Its place in your assets",
    by: { type: "Type", each: "Holding", currency: "Currency" },
    other: "Other",
    subject: "Choose what to check",
    checks: "Checks",
    overall: (names, more) => `Look at ${names} first${more ? `, plus ${more} more` : ""}. The rest is normal.`,
    healthy: "Everything looks normal. Keep it up.",
    ask: "Pick any check and I'll explain it",
    checking: "Loading a year of prices",
    failed: "Past prices can't be loaded right now, so only the split is shown.",
    retry: "Try again",
    noHistory: "There isn't enough price history to check this one yet.",
    empty: "Record your first holding to get a checkup.",
    excluded: (names) => `Left out of the portfolio's past, no full year of prices: ${names}`,
    note: "Replays today's holdings over the past year of prices, without dividends. Usual ranges are common rules of thumb, not advice to buy or sell.",
    you: "You",
    market: "Market",
    marketMoves: "Market: 1 step",
    itMoves: (steps) => `This: ${steps} steps`,
    cold: "Cold",
    hot: "Hot",
    low: "Low",
    high: "High",
    ok: "Normal",
    attention: "Watch",
    times: (value) => `${value}×`,
    tests: {
      growth: { name: "Growth", measure: "1-year return", usual: "Usual: level with the S&P 500 or better" },
      focus: { name: "Diet", measure: "Largest holding", usual: "Usual: no single holding above 30%, ETFs aside" },
      crypto: { name: "Blood test", measure: "Crypto share", usual: "Usual: 35% or less" },
      swing: { name: "Heartbeat", measure: "Volatility", usual: "Usual: yearly volatility under 25% for a portfolio, 35% for one holding" },
      fall: { name: "Old injury", measure: "Deepest drop", usual: "Usual: a fall of less than 20% within the year" },
      market: { name: "Reflexes", measure: "Beta", usual: "Usual: 0.7 to 1.3 times the S&P 500's move" },
      average: { name: "Complexion", measure: "60-day average", usual: "Usual: price above its 60-day average" },
      rsi: { name: "Temperature", measure: "RSI", usual: "Usual: 14-day RSI between 30 and 70" },
      range: { name: "Height", measure: "1-year range", usual: "Usual: the middle 20% to 80% of the year's range" },
      earnings: { name: "Food bill", measure: "P/E ratio", usual: "Usual: 10 to 30, often higher for growth companies" },
    },
    say: {
      growth: (market, gap, ahead) => `The market returned ${market} over the same year. You grew ${ahead ? "faster" : "slower"}, by ${gap} points.`,
      focus: (tenths, name, ok, fund) => `About ${tenths} of every 10 is in ${name}. ${fund ? "It's an ETF that already holds many companies, so that's fine." : ok ? "A balanced diet." : "That's one-sided: when it catches a cold, so do you."}`,
      crypto: (share, ok) => `Crypto swings the most. It is ${share} now, ${ok ? "still under the dashed line." : "above the dashed line."}`,
      swing: (ok) => `Taller spikes mean bigger daily moves. ${ok ? "The pulse is steady." : "The pulse is fast, so expect the value to jump around."}`,
      fall: (drop, ok) => `The deepest fall from a high in the past year was ${drop}. ${ok ? "Not a deep wound." : "That was a hard fall, and it could happen again."}`,
      market: (beta, level) => `When the market moves 1%, this moves about ${beta}%. ${level > 0 ? "It reacts more than the market." : level < 0 ? "It mostly goes its own way." : "Much like the market."}`,
      average: (above) => `The solid line is the price, the dashed line its 60-day average. The price is ${above ? "above it, looking healthy." : "below it, looking a little tired."}`,
      rsi: (level) => level > 0 ? "It has risen very fast lately and is running a fever." : level < 0 ? "It has dropped very fast lately and feels cold." : "No sudden moves lately. The temperature is normal.",
      range: (low, high, off) => `The year's low is ${low}, the high ${high}. It is now ${off} from the high.`,
      earnings: (ratio, ok) => `You pay ${ratio} for every 1 it earns in a year. ${ok ? "That's in the usual range." : "Orange coins are the part above 30, which is on the expensive side."}`,
    },
  },
  ja: {
    all: "全体",
    title: (name) => name ? `${name} の健診` : "あなたの資産健診",
    summary: (count, total) => `${count} 銘柄、合計 ${total}`,
    gain: (total, realized) => `累計損益 ${total}（うち実現 ${realized}）`,
    position: (price, weight) => `現在値 ${price}、資産の ${weight}`,
    watch: (count) => `要注意 ${count} 件`,
    fine: (count) => `正常 ${count} 件`,
    allFine: "すべて正常",
    spread: "資産の内訳",
    place: "資産の中での位置",
    by: { type: "種類", each: "銘柄", currency: "通貨" },
    other: "その他",
    subject: "健診する対象",
    checks: "検査項目",
    overall: (names, more) => `今回は${names}${more ? `と、ほか ${more} 件` : ""}に注意しましょう。残りは正常です。`,
    healthy: "すべて正常です。この調子で続けましょう。",
    ask: "項目を選ぶと説明します",
    checking: "1 年分の株価を読み込み中",
    failed: "過去の株価を読み込めないため、内訳だけ表示しています。",
    retry: "再試行",
    noHistory: "過去の株価が足りないため、まだ検査できません。",
    empty: "最初の銘柄を記録すると健診できます。",
    excluded: (names) => `1 年分の株価がなく、全体の推移に含めていない銘柄：${names}`,
    note: "今の保有銘柄を過去 1 年の株価に当てはめた計算で、配当は含みません。目安は一般的な基準で、売買の助言ではありません。",
    you: "あなた",
    market: "市場",
    marketMoves: "市場が 1 歩",
    itMoves: (steps) => `こちらは ${steps} 歩`,
    cold: "低",
    hot: "高",
    low: "安値",
    high: "高値",
    ok: "正常",
    attention: "注意",
    times: (value) => `${value} 倍`,
    tests: {
      growth: { name: "成長", measure: "1 年リターン", usual: "目安：S&P 500 と同じか上回る" },
      focus: { name: "偏食", measure: "最大の銘柄", usual: "目安：1 銘柄 30% 以下（ETF は除く）" },
      crypto: { name: "血液検査", measure: "暗号資産の割合", usual: "目安：35% 以下" },
      swing: { name: "心拍", measure: "値動きの大きさ", usual: "目安：年間変動率が全体で 25%、1 銘柄で 35% 未満" },
      fall: { name: "古傷", measure: "最大の下落", usual: "目安：1 年で 20% 未満の下落" },
      market: { name: "反射", measure: "市場との連動", usual: "目安：S&P 500 の 0.7〜1.3 倍" },
      average: { name: "顔色", measure: "60 日平均線", usual: "目安：株価が 60 日平均より上" },
      rsi: { name: "体温", measure: "RSI", usual: "目安：14 日 RSI が 30〜70" },
      range: { name: "身長", measure: "1 年の中の位置", usual: "目安：1 年の値幅の 20%〜80%" },
      earnings: { name: "食費", measure: "PER", usual: "目安：10〜30 倍、成長株は高めです" },
    },
    say: {
      growth: (market, gap, ahead) => `同じ期間の市場は ${market}。あなたの成長はそれより ${gap} ポイント${ahead ? "速いです" : "遅いです"}。`,
      focus: (tenths, name, ok, fund) => `10 のうち約 ${tenths} が${name}です。${fund ? "ETF の中身は多くの銘柄なので、偏食ではありません。" : ok ? "バランスの良い食事です。" : "かなり偏っています。それが風邪をひくと、あなたもひきます。"}`,
      crypto: (share, ok) => `暗号資産は値動きが最も大きく、今は ${share}。${ok ? "まだ点線より下です。" : "点線を超えています。"}`,
      swing: (ok) => `線が高く跳ねるほど、毎日の値動きが大きいです。${ok ? "今は落ち着いています。" : "脈が速く、評価額が大きく動きます。"}`,
      fall: (drop, ok) => `過去 1 年で、高値から最大 ${drop} 下がりました。${ok ? "傷は深くありません。" : "大きな転び方でした。また起こるかもしれません。"}`,
      market: (beta, level) => `市場が 1% 動くと、約 ${beta}% 動きます。${level > 0 ? "市場より反応が大きいです。" : level < 0 ? "市場とはあまり連動しません。" : "市場とほぼ同じです。"}`,
      average: (above) => `実線が株価、点線が 60 日平均です。株価は平均より${above ? "上で、顔色は良好です。" : "下で、少し元気がありません。"}`,
      rsi: (level) => level > 0 ? "最近急に上がり、少し熱があります。" : level < 0 ? "最近急に下がり、体が冷えています。" : "急な動きはなく、平熱です。",
      range: (low, high, off) => `1 年の安値は ${low}、高値は ${high}。今は高値から ${off} です。`,
      earnings: (ratio, ok) => `1 年の利益 1 に対して ${ratio} を払う計算です。${ok ? "よくある範囲です。" : "オレンジは 30 を超えた分で、やや割高です。"}`,
    },
  },
  ko: {
    all: "전체",
    title: (name) => name ? `${name} 건강검진` : "내 자산 건강검진",
    summary: (count, total) => `${count}개 종목, 총 ${total}`,
    gain: (total, realized) => `누적 손익 ${total}, 그중 실현 ${realized}`,
    position: (price, weight) => `현재가 ${price}, 내 자산의 ${weight}`,
    watch: (count) => `주의 ${count}개`,
    fine: (count) => `정상 ${count}개`,
    allFine: "모두 정상",
    spread: "자산 분포",
    place: "내 자산 속 위치",
    by: { type: "종류", each: "종목", currency: "통화" },
    other: "기타",
    subject: "검진 대상 선택",
    checks: "검사 항목",
    overall: (names, more) => `이번에는 ${names}${more ? ` 외 ${more}개` : ""} 항목을 먼저 보세요. 나머지는 정상입니다.`,
    healthy: "모두 정상입니다. 이대로 유지하세요.",
    ask: "항목을 누르면 설명해 드려요",
    checking: "1년 치 주가를 불러오는 중",
    failed: "과거 주가를 불러올 수 없어 자산 분포만 보여드려요.",
    retry: "다시 시도",
    noHistory: "과거 주가가 부족해 아직 검사할 수 없습니다.",
    empty: "첫 종목을 기록하면 검진할 수 있어요.",
    excluded: (names) => `1년 치 주가가 없어 전체 흐름에서 제외된 종목: ${names}`,
    note: "지금 보유한 종목을 지난 1년 주가에 대입한 계산이며 배당은 제외됩니다. 참고 범위는 일반적인 기준이며 매매 조언이 아닙니다.",
    you: "나",
    market: "시장",
    marketMoves: "시장 1걸음",
    itMoves: (steps) => `종목 ${steps}걸음`,
    cold: "낮음",
    hot: "높음",
    low: "최저",
    high: "최고",
    ok: "정상",
    attention: "주의",
    times: (value) => `${value}배`,
    tests: {
      growth: { name: "성장", measure: "1년 수익률", usual: "참고: S&P 500과 같거나 그 이상" },
      focus: { name: "편식", measure: "최대 종목", usual: "참고: 한 종목 30% 이하, ETF 제외" },
      crypto: { name: "혈액검사", measure: "암호화폐 비중", usual: "참고: 35% 이하" },
      swing: { name: "심장박동", measure: "변동성", usual: "참고: 연 변동성 전체 25%, 한 종목 35% 미만" },
      fall: { name: "옛 상처", measure: "최대 하락", usual: "참고: 1년 안에 20% 미만 하락" },
      market: { name: "반사신경", measure: "시장 연동", usual: "참고: S&P 500의 0.7~1.3배" },
      average: { name: "안색", measure: "60일 평균선", usual: "참고: 주가가 60일 평균보다 위" },
      rsi: { name: "체온", measure: "RSI", usual: "참고: 14일 RSI 30~70" },
      range: { name: "키", measure: "1년 범위 내 위치", usual: "참고: 1년 가격 범위의 20%~80%" },
      earnings: { name: "식비", measure: "PER", usual: "참고: 10~30배, 성장주는 더 높은 편" },
    },
    say: {
      growth: (market, gap, ahead) => `같은 기간 시장은 ${market}. 내 자산은 ${gap}%p 더 ${ahead ? "빨리" : "느리게"} 자랐어요.`,
      focus: (tenths, name, ok, fund) => `10 중 약 ${tenths}이(가) ${name}에 있어요. ${fund ? "ETF라 이미 여러 종목이 들어 있어 편식이 아니에요." : ok ? "골고루 먹고 있어요." : "너무 치우쳤어요. 이 종목이 감기에 걸리면 나도 걸려요."}`,
      crypto: (share, ok) => `암호화폐는 움직임이 가장 커요. 지금 ${share}로 ${ok ? "아직 점선 아래예요." : "점선을 넘었어요."}`,
      swing: (ok) => `선이 높이 뛸수록 하루 변동이 커요. ${ok ? "지금은 안정적이에요." : "박동이 빨라 평가액이 크게 오르내려요."}`,
      fall: (drop, ok) => `지난 1년간 고점에서 최대 ${drop} 떨어졌어요. ${ok ? "상처가 깊지 않아요." : "크게 넘어졌고, 다시 일어날 수 있어요."}`,
      market: (beta, level) => `시장이 1% 움직이면 약 ${beta}% 움직여요. ${level > 0 ? "시장보다 크게 반응해요." : level < 0 ? "시장을 잘 따라가지 않아요." : "시장과 비슷해요."}`,
      average: (above) => `실선은 주가, 점선은 60일 평균이에요. 주가가 평균보다 ${above ? "위라 안색이 좋아요." : "아래라 조금 기운이 없어요."}`,
      rsi: (level) => level > 0 ? "최근 너무 빨리 올라 열이 나요." : level < 0 ? "최근 너무 빨리 떨어져 몸이 차요." : "급한 움직임이 없고 체온이 정상이에요.",
      range: (low, high, off) => `1년 최저 ${low}, 최고 ${high}. 지금은 최고점 대비 ${off}예요.`,
      earnings: (ratio, ok) => `1년 이익 1에 ${ratio}을(를) 내는 셈이에요. ${ok ? "흔한 범위예요." : "주황색은 30을 넘은 부분으로, 비싼 편이에요."}`,
    },
  },
  es: {
    all: "Todo",
    title: (name) => name ? `Chequeo de ${name}` : "Chequeo de tu cartera",
    summary: (count, total) => `${count} ${count === 1 ? "posición" : "posiciones"}, ${total} en total`,
    gain: (total, realized) => `Ganancia total ${total}, realizada ${realized}`,
    position: (price, weight) => `Ahora ${price}, ${weight} de tus activos`,
    watch: (count) => `${count} por vigilar`,
    fine: (count) => `${count} normales`,
    allFine: "Todo normal",
    spread: "Dónde está tu dinero",
    place: "Su lugar en tus activos",
    by: { type: "Tipo", each: "Posición", currency: "Divisa" },
    other: "Otros",
    subject: "Elige qué revisar",
    checks: "Pruebas",
    overall: (names, more) => `Mira primero ${names}${more ? ` y ${more} más` : ""}. El resto está normal.`,
    healthy: "Todo está normal. Sigue así.",
    ask: "Elige una prueba y te la explico",
    checking: "Cargando un año de precios",
    failed: "No se pueden cargar los precios pasados; solo se muestra el reparto.",
    retry: "Reintentar",
    noHistory: "Aún no hay suficiente historial de precios para revisarla.",
    empty: "Registra tu primera posición para hacer el chequeo.",
    excluded: (names) => `Fuera del historial de la cartera por no tener un año de precios: ${names}`,
    note: "Aplica tus posiciones actuales a los precios del último año, sin dividendos. Los rangos son reglas generales, no consejos de compra o venta.",
    you: "Tú",
    market: "Mercado",
    marketMoves: "Mercado: 1 paso",
    itMoves: (steps) => `Esta: ${steps} pasos`,
    cold: "Frío",
    hot: "Calor",
    low: "Mín.",
    high: "Máx.",
    ok: "Normal",
    attention: "Vigilar",
    times: (value) => `${value}×`,
    tests: {
      growth: { name: "Crecimiento", measure: "Rentabilidad 1 año", usual: "Habitual: igual o mejor que el S&P 500" },
      focus: { name: "Dieta", measure: "Mayor posición", usual: "Habitual: ninguna posición supera el 30%, salvo ETF" },
      crypto: { name: "Análisis", measure: "Peso de cripto", usual: "Habitual: 35% o menos" },
      swing: { name: "Pulso", measure: "Volatilidad", usual: "Habitual: menos del 25% anual en la cartera, 35% en una posición" },
      fall: { name: "Cicatriz", measure: "Mayor caída", usual: "Habitual: una caída menor del 20% en el año" },
      market: { name: "Reflejos", measure: "Beta", usual: "Habitual: de 0,7 a 1,3 veces el S&P 500" },
      average: { name: "Aspecto", measure: "Media de 60 días", usual: "Habitual: precio por encima de su media de 60 días" },
      rsi: { name: "Fiebre", measure: "RSI", usual: "Habitual: RSI de 14 días entre 30 y 70" },
      range: { name: "Altura", measure: "Rango de 1 año", usual: "Habitual: entre el 20% y el 80% del rango anual" },
      earnings: { name: "Comida", measure: "PER", usual: "Habitual: de 10 a 30, más alto en empresas de crecimiento" },
    },
    say: {
      growth: (market, gap, ahead) => `El mercado rindió ${market} en el mismo periodo. Creciste ${gap} puntos ${ahead ? "más" : "menos"}.`,
      focus: (tenths, name, ok, fund) => `Unos ${tenths} de cada 10 están en ${name}. ${fund ? "Es un ETF que ya reúne muchas empresas, así que no pasa nada." : ok ? "Una dieta equilibrada." : "Está muy cargada: si se resfría, tú también."}`,
      crypto: (share, ok) => `Las criptomonedas son lo que más oscila. Ahora son el ${share}, ${ok ? "aún bajo la línea discontinua." : "por encima de la línea discontinua."}`,
      swing: (ok) => `Cuanto más altos los picos, mayores los cambios diarios. ${ok ? "El pulso es estable." : "El pulso va rápido: el valor subirá y bajará mucho."}`,
      fall: (drop, ok) => `La mayor caída desde un máximo en el último año fue del ${drop}. ${ok ? "No es una herida profunda." : "Fue una caída fuerte y podría repetirse."}`,
      market: (beta, level) => `Si el mercado se mueve un 1%, esto se mueve un ${beta}% aprox. ${level > 0 ? "Reacciona más que el mercado." : level < 0 ? "Apenas sigue al mercado." : "Parecido al mercado."}`,
      average: (above) => `La línea continua es el precio y la discontinua su media de 60 días. El precio está ${above ? "por encima: buen aspecto." : "por debajo: algo cansado."}`,
      rsi: (level) => level > 0 ? "Ha subido muy rápido y tiene algo de fiebre." : level < 0 ? "Ha caído muy rápido y está frío." : "Sin movimientos bruscos. Temperatura normal.",
      range: (low, high, off) => `El mínimo del año es ${low} y el máximo ${high}. Ahora está a ${off} del máximo.`,
      earnings: (ratio, ok) => `Pagas ${ratio} por cada 1 que gana al año. ${ok ? "Está en el rango habitual." : "Las monedas naranjas son lo que pasa de 30: algo cara."}`,
    },
  },
};
