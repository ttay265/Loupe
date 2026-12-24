// Món nào bán trên Currency Exchange trong game, và nằm ở mục nào của poe.ninja.
import type { BaseType } from "@/assets/data";

export type ExchangeSection =
  | "Abyss" | "Breach" | "Currency" | "Delirium" | "Essences" | "Expedition" | "Fragments" | "Idols"
  | "LineageSupportGems" | "Ritual" | "Runes" | "SoulCores" | "UncutGems" | "Verisium";

/** Nhóm hàng của data có bán trên sàn; `Uncut...` và gem xét riêng. */
const SOLD = new Set([
  "Currency", "SoulCore", "Omen", "Incubator", "MapFragment", "PinnacleKey", "VaultKey", "QuestItem",
  "Breachstone", "ExpeditionLogbook",
]);

type Rule = [section: ExchangeSection, tag: RegExp | null, name: RegExp];
/** Xét từ trên xuống. Tag của data chắc hơn; tên dành cho món thiếu tag hoặc chưa có trong data. */
const RULES: Rule[] = [
  ["Ritual", null, /^Omen of /],
  ["Delirium", /^mushrune$/, /\bLiquid (?!Verisium)/],
  ["Essences", /^essence$/, /\bEssence\b/],
  ["Breach", /^(jewel_)?catalyst$|^breachstone/, /\bCatalyst$|^Breach(stone| Splinter)$/],
  ["Abyss", /^abyssal_eye$/, /\b(Collarbone|Jawbone|Rib|Cranium|Vertebrae)$/],
  ["Expedition", /^expedition_logbook$/, /\bFlux\b|^Expedition Logbook$/],
  ["Verisium", /^verisium_/, /\bVerisium$|\bAlloy$|\bStarlit Ore$|\bCrest of the /],
  ["Idols", /^idol$/, /\bIdol$|^Idol of |^Carved /],
  ["SoulCores", /^soul_core$/, /\bSoul Core\b|\bThesis$|^Raven-Touched Shard$/],
  ["Runes", /^rune$/, /\bRune\b/],
  ["Fragments", /^affliction_/, /\bSplinter$|\bTriskelion$/],
];
const BY_CATEGORY: Record<string, ExchangeSection> = {
  Omen: "Ritual", SoulCore: "Runes", Currency: "Currency", Incubator: "Currency",
};

type Info = Pick<BaseType, "refName" | "namespace" | "tags" | "tradeTag" | "craftable" | "icon">;

/** Mục của poe.ninja chứa món này; `undefined` là món không bán trên sàn. */
export function exchangeSection(info: Info): ExchangeSection | undefined {
  const category = info.craftable?.category as string | undefined;
  if (info.namespace === "GEM") return isLineage(info) ? "LineageSupportGems" : undefined;
  if (info.namespace !== "ITEM") return;
  if (category?.startsWith("Uncut")) return "UncutGems";
  if (!info.tradeTag) {
    if (!category || !SOLD.has(category)) return;
    // rune chép từ unique: gắn vào đồ được nhưng không đổi trên sàn
    if (/^Legacy of /.test(info.refName)) return;
  }
  const rule = RULES.find(([, tag, name]) => (tag && info.tags.some((t) => tag.test(t))) || name.test(info.refName));
  return rule?.[0] ?? (category ? (BY_CATEGORY[category] ?? "Fragments") : "Currency");
}

/**
 * Data không đánh dấu lineage, nhưng hình của chúng nằm trong thư mục "Lineage".
 * Gem chưa có hình thì dựa vào tên: lineage mang tên người ("Hyrri's Draw").
 */
function isLineage({ refName, craftable, icon }: Info) {
  if (craftable && (craftable.category as string) !== "Support Skill Gem") return false;
  const art = artPath(icon);
  return art ? /lineage/i.test(art) : /'s? /.test(refName);
}

/** Link hình của GGG nhét đường dẫn thật vào một đoạn base64. */
function artPath(icon: string) {
  const code = /\/image\/([^/]+)\//.exec(icon)?.[1];
  if (!code) return "";
  try {
    return atob(code.replaceAll("-", "+").replaceAll("_", "/"));
  } catch {
    return "";
  }
}

interface Named {
  id: string;
  name: string;
}
/** Tìm dòng giá: theo trade tag, không có thì theo tên. */
export function findLine<L extends { id: string }>(
  data: { lines: L[]; items?: Named[] },
  name: string,
  tag?: string,
): L | undefined {
  const at = (id?: string) => (id === undefined ? undefined : data.lines.find((l) => l.id === id));
  return at(tag) ?? at(data.items?.find((i) => i.name === name)?.id);
}

/** Dưới chừng này cái được đổi thì một hai người cũng kéo lệch được giá. */
const FEW = 20;
export const isThin = (units: number | undefined) => units !== undefined && units < FEW;
