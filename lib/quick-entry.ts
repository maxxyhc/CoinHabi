/** "Lunch 120", "午餐120元" or "120 lunch": the amount is the number at either end. */
export function parseQuickEntry(text: string): { description: string; amount: string } {
  const number = String.raw`(?:NT|US|HK)?[$¥€£₩]?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:元|塊|块|円|원|dollars?)?`;
  const input = text.trim();
  const clean = (value: string) => String(Number(value.replaceAll(",", "")));
  const last = input.match(new RegExp(`^(.*?)(?:^|(?<=[^\\d.,-]))${number}$`, "iu"));
  if (last) return { description: last[1].trim(), amount: clean(last[2]) };
  const first = input.match(new RegExp(`^${number}\\s+(.+)$`, "iu"));
  if (first) return { description: first[2].trim(), amount: clean(first[1]) };
  return { description: input, amount: "" };
}

const hints: Array<[category: string, words: RegExp]> = [
  ["health", /醫|診所|看診|藥|牙|健保|doctor|dentist|pharmacy|clinic|hospital|médic|farmacia|病院|薬|병원|약국/i],
  ["transport", /捷運|公車|計程車|高鐵|火車|台鐵|加油|停車|車票|車資|悠遊卡|機票|\b(uber|taxi|bus|train|metro|gas|fuel|parking|flight)\b|gasolina|電車|タクシー|バス|駐車|택시|버스|지하철|주유/i],
  ["housing", /房租|租金|水電|水費|電費|瓦斯|管理費|網路費|\b(rent|electricity|utilities|mortgage)\b|alquiler|家賃|光熱|월세|전기/i],
  ["entertainment", /電影|演唱會|遊戲|KTV|唱歌|展覽|\b(movie|cinema|concert|game|games|netflix|spotify)\b|cine|映画|ゲーム|영화|게임/i],
  ["education", /書店|買書|課程|學費|補習|\b(book|books|course|tuition|class)\b|libro|curso|授業|教科書|책|수업/i],
  ["food", /早餐|午餐|晚餐|宵夜|餐|飯|麵|咖啡|飲料|奶茶|火鍋|便當|小吃|全聯|超市|水果|\b(breakfast|lunch|dinner|coffee|tea|snack|groceries|restaurant|pizza)\b|comida|cena|desayuno|café|ランチ|朝食|昼食|夕食|コーヒー|점심|저녁|아침|커피/i],
  ["shopping", /衣服|外套|褲|鞋|包包|耳機|手機殼|日用品|購物|\b(clothes|shoes|jacket|amazon|shopping)\b|ropa|zapatos|服|靴|옷|신발/i],
];

/** A first guess from the words typed; null when nothing fits, so the chosen category stays. */
export function guessCategory(description: string) {
  return hints.find(([, words]) => words.test(description))?.[0] ?? null;
}
