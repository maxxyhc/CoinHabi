/** Keys of the amount pad. The text may be a running sum such as "120+45−10". */
export type AmountKey = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "00" | "." | "+" | "−" | "delete" | "clear";

export function typeAmount(text: string, key: AmountKey, maxDigits = 9): string {
  if (key === "clear") return "";
  if (key === "delete") return text.slice(0, -1);
  const current = text.split(/[+−]/).pop() ?? "";
  if (key === "+" || key === "−") {
    if (!text) return "";
    return current ? text + key : text.slice(0, -1) + key;
  }
  if (key === ".") return current.includes(".") ? text : `${text}${current ? "" : "0"}.`;
  if (current.replace(".", "").length + key.length > maxDigits) return text;
  if (current === "0") return key === "00" || key === "0" ? text : text.slice(0, -1) + key;
  if (!current && key === "00") return text;
  return text + key;
}

export function amountTotal(text: string): number {
  const sum = (text.match(/[+−]?[\d.]+/g) ?? [])
    .reduce((total, part) => total + (part.startsWith("−") ? -1 : 1) * (Number(part.replace(/[+−]/, "")) || 0), 0);
  // Adding decimals leaves binary dust: 0.1 + 0.2.
  return Math.round(sum * 1e8) / 1e8;
}

export function isSum(text: string) {
  return /[+−]/.test(text);
}

/** Groups thousands without touching what is still being typed, such as a trailing point. */
export function groupAmount(text: string) {
  return text.replace(/\d+(?:\.\d*)?/g, (part) => {
    const [whole, decimals] = part.split(".");
    return whole.replace(/\B(?=(\d{3})+$)/g, ",") + (decimals === undefined ? "" : `.${decimals}`);
  });
}
