import { reactive } from "vue";
import { ITEM_BY_REF, TRADE_TAG_TO_REF } from "@/assets/data";
import { tagOf } from "../logic/money";

export const missing = reactive(new Set<string>());

const TAGS: Record<string, string> = { div: "divine", ex: "exalted", c: "chaos" };
const known = new Map<string, string>();

export function orbIcon(currency: string) {
  const tag = TAGS[currency] ?? tagOf(currency);
  let icon = known.get(tag);
  if (icon === undefined) {
    const ref = [...TRADE_TAG_TO_REF].find(([t]) => t === tag)?.[1];
    icon = (ref && ITEM_BY_REF("ITEM", ref)?.[0]?.icon) || "";
    if (icon === "%NOT_FOUND%") icon = "";
    known.set(tag, icon);
  }
  return icon;
}

export function orbColor(currency: string) {
  if (currency === "divine" || currency === "div") return "var(--div)";
  if (currency === "exalted" || currency === "ex") return "var(--ex)";
  if (currency === "chaos" || currency === "c") return "var(--chaos)";
  return "var(--other)";
}
