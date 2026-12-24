import type { Settings } from "@shared/bridge";

/** Nhãn rút gọn mà engine gán cho các orb bậc cao, đổi ngược về trade tag. */
const LABEL_TO_TAG: Record<string, string> = {
  "G. transmute": "greater-orb-of-transmutation",
  "P. transmute": "perfect-orb-of-transmutation",
  "G. aug": "greater-orb-of-augmentation",
  "P. aug": "perfect-orb-of-augmentation",
  "G. chaos": "greater-chaos-orb",
  "P. chaos": "perfect-chaos-orb",
  "G. regal": "greater-regal-orb",
  "P. regal": "perfect-regal-orb",
  "G. exalted": "greater-exalted-orb",
  "P. exalted": "perfect-exalted-orb",
};
export const tagOf = (currency: string) => LABEL_TO_TAG[currency] ?? currency;

const SHORT: Record<string, string> = { divine: "div", exalted: "ex", chaos: "c" };
export const shortCurrency = (currency: string) => SHORT[currency] ?? currency;

/** Giá trị của từng loại currency, tính bằng Exalted Orb. */
export type Rates = ReadonlyMap<string, number>;

export interface Money {
  amount: number;
  unit: "div" | "ex" | "c";
}

export function toEx(amount: number, currency: string, rates: Rates): number | undefined {
  const rate = rates.get(tagOf(currency));
  return rate === undefined || !(amount > 0) ? undefined : amount * rate;
}

/** Đơn vị dùng dưới 1 div, và nó bằng bao nhiêu ex. Chưa có tỷ giá chaos thì đành dùng ex. */
export function smallUnit(rates: Rates, core: Settings["coreCurrency"] = "exalted") {
  const chaos = rates.get("chaos");
  return core === "chaos" && chaos ? ({ unit: "c", ex: chaos } as const) : ({ unit: "ex", ex: 1 } as const);
}

/** Từ 0.95 div trở lên thì nói bằng divine, dưới đó dùng ex hoặc chaos. */
export function humanMoney(
  ex: number,
  rates: Rates,
  core: Settings["coreCurrency"] = "exalted",
): Money {
  const div = rates.get("divine");
  if (div && ex >= div * 0.95) return { amount: Math.max(1, ex / div), unit: "div" };
  const small = smallUnit(rates, core);
  return { amount: ex / small.ex, unit: small.unit };
}

export function formatAmount(n: number): string {
  if (!Number.isFinite(n)) return "?";
  if (n >= 10_000) return `${trim(n / 1000, 1)}k`;
  if (n >= 100) return String(Math.round(n));
  if (n >= 10) return trim(n, n < 20 ? 1 : 0);
  if (n >= 1) return trim(n, 1);
  if (n >= 0.1 || n <= 0) return trim(n, 2);
  // hàng rẻ: luôn giữ hai chữ số có nghĩa, 0.0067 chứ không phải 0.01
  return n.toFixed(Math.min(12, 1 - Math.floor(Math.log10(n)))).replace(/0+$/, "");
}
const trim = (n: number, dp: number) => String(Number(n.toFixed(dp)));

export function formatMoney(m: Money) {
  return `${formatAmount(m.amount)} ${m.unit}`;
}
