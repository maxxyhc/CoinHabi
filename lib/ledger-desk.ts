const isWide = (char: string) => /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/u.test(char);

/** Rough width of a label in em. SVG text neither wraps nor truncates on its own. */
export function textWidth(text: string) {
  return [...text].reduce((sum, char) => sum + (isWide(char) ? 1 : /[.,'il ]/.test(char) ? 0.3 : /[A-Zmw%₩]/.test(char) ? 0.72 : 0.58), 0);
}

export function clipText(text: string, maxEm: number) {
  if (textWidth(text) <= maxEm) return text;
  const chars = [...text];
  while (chars.length > 1 && textWidth(`${chars.join("")}…`) > maxEm) chars.pop();
  return `${chars.join("").trimEnd()}…`;
}

/** Round gauge marks that cover `value`, with large amounts counted in thousands or millions. */
export function gaugeScale(value: number) {
  const top = value > 0 && Number.isFinite(value) ? value : 100;
  const power = 10 ** Math.floor(Math.log10(top / 4));
  const step = [1, 2, 2.5, 5, 10].map((size) => size * power).find((size) => top / size <= 7) ?? 10 * power;
  const count = Math.max(4, Math.ceil(top / step - 1e-9));
  const max = step * count;
  const unit = max >= 10_000_000 ? 1_000_000 : max >= 10_000 ? 1_000 : 1;
  return { max, unit, labels: Array.from({ length: count + 1 }, (_, index) => String(Number((index * step / unit).toPrecision(6)))) };
}
