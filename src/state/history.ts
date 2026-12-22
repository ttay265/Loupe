import { shallowRef } from "vue";
import type { TabId } from "../logic/tabs";

export interface Remembered {
  raw: string;
  name: string;
  base: string;
  rarity: string;
  /** Giá ước tính theo từng tab, ex. */
  worth: Partial<Record<TabId, number>>;
  at: number;
}

const KEY = "history";
const LIMIT = 40;

function load(): Remembered[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export const history = shallowRef<Remembered[]>(load());

export function remember(
  entry: Pick<Remembered, "raw" | "name" | "base" | "rarity">,
  tab: TabId,
  ex: number | undefined,
) {
  const worth = { ...history.value.find((h) => h.raw === entry.raw)?.worth, [tab]: ex };
  history.value = [
    { ...entry, worth, at: Date.now() },
    ...history.value.filter((h) => h.raw !== entry.raw),
  ].slice(0, LIMIT);
  persist();
}

/** Bán kiểu nào được giá hơn thì lấy kiểu đó. */
export const bestWorth = (h: Remembered) => {
  const all = Object.values(h.worth ?? {}).filter((v): v is number => typeof v === "number");
  return all.length ? Math.max(...all) : undefined;
};

export function clearHistory() {
  history.value = [];
  persist();
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(history.value));
  } catch {
    // không lưu được thì lịch sử chỉ sống trong phiên này
  }
}
