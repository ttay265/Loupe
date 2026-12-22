// Từ danh sách giá đang treo (rẻ trước) suy ra khoảng giá hợp lý.
// Đây là giá người bán đòi, không phải giá đã bán.

export interface Quote {
  id: string;
  ex: number;
}

export interface Estimate {
  /** Mức nên treo. */
  fair: number;
  /** Treo mức này thì rẻ nhất trong nhóm giá thật. */
  low: number;
  high: number;
  /** Những món rẻ bất thường (câu giá, treo nhầm) đã bỏ qua. */
  bait: Set<string>;
  used: number;
  confidence: "high" | "medium" | "low";
}

const GAP = Math.log(1.8);
const LOOK = 12;

export function estimate(quotes: Quote[]): Estimate | null {
  const sorted = quotes
    .filter((q) => Number.isFinite(q.ex) && q.ex > 0)
    .sort((a, b) => a.ex - b.ex);
  if (!sorted.length) return null;

  const from = skipBait(sorted.map((q) => Math.log(q.ex)));
  const rest = sorted.slice(from, from + LOOK);
  const logs = rest.map((q) => Math.log(q.ex));

  const low = quantile(logs, rest.length >= 5 ? 0.1 : 0);
  const fair = quantile(logs, 0.35);
  const high = quantile(logs, 0.7);
  const spread = high - low;

  const confidence =
    rest.length >= 8 && spread < Math.log(2)
      ? "high"
      : rest.length >= 4 && spread < Math.log(4)
        ? "medium"
        : "low";

  return {
    fair: Math.exp(fair),
    low: Math.exp(low),
    high: Math.exp(high),
    bait: new Set(sorted.slice(0, from).map((q) => q.id)),
    used: rest.length,
    confidence,
  };
}

/**
 * Một hai món đầu rẻ hơn hẳn phần còn lại thì coi là mồi. Chỉ bỏ khi phía sau
 * còn đủ người bán, và không bao giờ bỏ quá 1/4 danh sách.
 */
function skipBait(logs: number[]) {
  const max = Math.min(3, Math.floor(logs.length / 4));
  let cut = 0;
  for (let i = 1; i <= max; i++) if (logs[i] - logs[i - 1] > GAP) cut = i;
  return cut;
}

export function quantile(sorted: number[], q: number) {
  const pos = (sorted.length - 1) * q;
  const i = Math.floor(pos);
  const next = sorted[i + 1] ?? sorted[i];
  return sorted[i] + (next - sorted[i]) * (pos - i);
}
