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
  /** Nhóm người bán kế tiếp, khi giá nhảy vọt sau nhóm rẻ nhất. */
  next?: { ex: number; count: number };
  confidence: "high" | "medium" | "low";
}

/** Con số to: mức nên treo, hoặc đầu dưới của vùng giá (theo cài đặt). */
export const headline = (e: Estimate, pick: "fair" | "low") => (pick === "low" ? e.low : e.fair);

const GAP = Math.log(1.8);
/** Hai người bán liền nhau chênh hơn mức này thì thuộc hai nhóm giá khác nhau. */
const SPLIT = Math.log(2.5);
const LOOK = 12;

/**
 * `hint` là giá tham khảo từ nguồn khác. Chỉ đưa vào với hàng giống hệt nhau
 * (currency, key, rune), vì nó được quyền chọn lại nhóm giá.
 */
export function estimate(quotes: Quote[], hint?: number): Estimate | null {
  const sorted = quotes
    .filter((q) => Number.isFinite(q.ex) && q.ex > 0)
    .sort((a, b) => a.ex - b.ex);
  if (!sorted.length) return null;
  const all = sorted.map((q) => Math.log(q.ex));

  let from = skipBait(all);
  let to = endOfGroup(all, from);
  const mark = hint && hint > 0 ? Math.log(hint) : undefined;
  const off = (f: number, t: number) => Math.abs(quantile(all.slice(f, t), 0.5) - mark!);
  if (mark !== undefined && off(from, to) > SPLIT) {
    for (const [f, t] of groups(all))
      if (t - f >= 2 && off(f, t) < Math.log(2) && off(f, t) < off(from, to)) [from, to] = [f, t];
  }

  const logs = all.slice(from, Math.min(to, from + LOOK));
  const low = quantile(logs, logs.length >= 5 ? 0.1 : 0);
  const fair = quantile(logs, 0.35);
  const high = quantile(logs, 0.7);
  const spread = high - low;
  const next =
    to < all.length ? { ex: sorted[to].ex, count: endOfGroup(all, to) - to } : undefined;

  let confidence: Estimate["confidence"] =
    logs.length >= 8 && spread < Math.log(2)
      ? "high"
      : logs.length >= 4 && spread < Math.log(4)
        ? "medium"
        : "low";
  const agrees = mark !== undefined && Math.abs(fair - mark) < Math.log(1.6);
  if (agrees && confidence === "low") confidence = "medium";
  if (!agrees && confidence === "high" && next && next.count >= logs.length) confidence = "medium";

  return {
    fair: Math.exp(fair),
    low: Math.exp(low),
    high: Math.exp(high),
    bait: new Set(sorted.slice(0, from).map((q) => q.id)),
    used: logs.length,
    next,
    confidence,
  };
}

/** Nhóm dưới 3 người thì chưa đủ để đứng riêng, cứ gộp với phần sau. */
function endOfGroup(logs: number[], from: number) {
  for (let i = from + 3; i < logs.length; i++) if (logs[i] - logs[i - 1] > SPLIT) return i;
  return logs.length;
}
function groups(logs: number[]) {
  const out: Array<[number, number]> = [];
  let start = 0;
  for (let i = 1; i <= logs.length; i++)
    if (i === logs.length || logs[i] - logs[i - 1] > SPLIT) {
      out.push([start, i]);
      start = i;
    }
  return out;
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
