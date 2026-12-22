// Biến StatFilter của engine thành dòng hiển thị, xếp theo prefix/suffix.
import { toRaw } from "vue";
import type { ParsedItem } from "@/parser";
import { statSourcesTotal } from "@/parser/modifiers";
import { FilterTag, type StatFilter } from "@/web/price-check/filters/interfaces";

export type SectionId =
  | "property"
  | "combined"
  | "prefix"
  | "suffix"
  | "roll"
  | "fixed"
  | "implicit"
  | "extra";

export interface Row {
  index: number;
  stat: StatFilter;
  section: SectionId;
  text: string;
  tiers: number[];
  /** Nhãn chỉ hiện khi nó đổi giá trị món đồ: fractured, desecrated... */
  mark?: string;
  /** Khoảng roll có thể có, để vẽ thanh trượt. */
  range?: { lo: number; hi: number };
  /** Đầu nào của khoảng tìm kiếm được kéo: min với mod càng cao càng tốt. */
  side: "min" | "max";
  hidden: boolean;
}

const PROPERTY_TEXT: Record<string, string> = {
  "item.armour": "Armour #",
  "item.evasion_rating": "Evasion #",
  "item.energy_shield": "Energy Shield #",
  "item.runic_ward": "Runic Ward #",
  "item.block": "Block #%",
  "item.total_dps": "DPS #",
  "item.physical_dps": "Physical DPS #",
  "item.elemental_dps": "Elemental DPS #",
  "item.crit": "Critical Hit Chance #%",
  "item.aps": "Attacks per Second #",
  "item.spirit": "Spirit #",
  "item.reload_time": "Reload Time #",
  "item.map_revives": "Revives #",
  "item.map_pack_size": "Pack Size #%",
  "item.map_drop_chance": "Waystone Drop Chance #%",
  "item.map_item_rarity": "Item Rarity #%",
  "item.map_magic_monsters": "Magic Monsters #%",
  "item.map_rare_monsters": "Rare Monsters #%",
  "item.map_gold": "Gold #%",
  "item.duplicates": "Duplicates #",
  "item.has_empty_modifier": "# mod slot left",
};

const MARKS: Partial<Record<FilterTag, string>> = {
  [FilterTag.Fractured]: "Fractured",
  [FilterTag.Desecrated]: "Desecrated",
  [FilterTag.Crafted]: "Crafted",
  [FilterTag.Corrupted]: "Corrupted",
  [FilterTag.Enchant]: "Enchant",
  [FilterTag.Augment]: "Rune",
  [FilterTag.AddedAugment]: "Rune",
  [FilterTag.Implicit]: "Implicit",
  [FilterTag.Skill]: "Skill",
  [FilterTag.Mutated]: "Mutated",
};

export function buildRows(item: ParsedItem, stats: StatFilter[], isUnique: boolean): Row[] {
  const lines = indexLines(item.rawText);
  return stats.flatMap((stat, index): Row[] => {
    // Điều kiện "không có mod X" vẫn nằm trong câu tìm, nhưng không cần bày ra.
    if (stat.not) return [];
    const section = sectionOf(stat, isUnique);
    return [{
      index,
      stat,
      section,
      text: textOf(stat, lines),
      tiers: section === "roll" || section === "fixed" ? [] : tiersOf(stat),
      mark: MARKS[stat.tag],
      range: rangeOf(stat),
      side: sideOf(stat),
      hidden: Boolean(stat.hidden),
    }];
  });
}

/** Nhớ lại từ lần đầu, vì người dùng có thể xóa trống ô đang dùng. */
const sides = new WeakMap<object, Row["side"]>();
function sideOf(s: StatFilter): Row["side"] {
  const key = toRaw(s);
  let side = sides.get(key);
  if (!side) {
    side = typeof s.roll?.min !== "number" && typeof s.roll?.max === "number" ? "max" : "min";
    sides.set(key, side);
  }
  return side;
}

function sectionOf(s: StatFilter, isUnique: boolean): SectionId {
  if (s.tag === FilterTag.Property) return "property";
  if (s.tradeId[0] === "item.has_empty_modifier") return "extra";
  if (isUnique) {
    if (s.tag === FilterTag.Implicit || s.tag === FilterTag.Explicit || s.tag === FilterTag.Pseudo)
      return s.roll?.bounds ? "roll" : "fixed";
    return s.tag === FilterTag.Variant || s.tag === FilterTag.Mutated ? "roll" : "fixed";
  }
  const sides = new Set(s.sources.map((x) => x.modifier.info.generation));
  if (sides.size === 1) {
    if (sides.has("prefix")) return "prefix";
    if (sides.has("suffix")) return "suffix";
  }
  if (s.tag === FilterTag.Pseudo) return "combined";
  return INHERENT.has(s.tag) ? "implicit" : "extra";
}
const INHERENT = new Set([
  FilterTag.Implicit,
  FilterTag.Enchant,
  FilterTag.Corrupted,
  FilterTag.Augment,
  FilterTag.AddedAugment,
  FilterTag.Skill,
]);

function tiersOf(s: StatFilter) {
  return s.sources
    .map((x) => x.modifier.info.tier)
    .filter((t): t is number => t != null)
    .sort((a, b) => a - b);
}

function rangeOf(s: StatFilter): Row["range"] {
  const r = s.roll;
  if (!r) return;
  let lo: number, hi: number;
  if (r.bounds) {
    ({ min: lo, max: hi } = r.bounds);
  } else {
    if (s.tag === FilterTag.Property || !s.sources.length) return;
    if (s.sources.some((x) => !x.contributes)) return;
    const total = statSourcesTotal(s.sources);
    if (!total) return;
    [lo, hi] = r.isNegated ? [-total.max, -total.min] : [total.min, total.max];
  }
  // Roll có thể vượt khung vì quality, catalyst, rune...
  lo = Math.min(lo, r.value);
  hi = Math.max(hi, r.value);
  return hi - lo > 0 ? { lo, hi } : undefined;
}

const NUM = /[+-]?\d[\d,]*(?:\.\d+)?/g;
export const shapeOf = (line: string) =>
  line.replace(NUM, "#").replace(/[+-]#/g, "#").replace(/\s+/g, " ").trim();
export const numbersOf = (line: string) =>
  (line.match(NUM) ?? []).map((n) => Number(n.replaceAll(",", "")));

/** Dòng gốc trong game theo "hình dạng", dùng cho mod có nhiều con số. */
function indexLines(raw: string) {
  const out = new Map<string, string | null>();
  for (const line of raw.split("\n")) {
    if (!line || line.startsWith("{") || line.startsWith("--------")) continue;
    const clean = line
      .replace(/(\d)\([^)]*\)/g, "$1")
      .replace(/ \((rune|enchant|implicit|crafted|fractured|desecrated|augmented)\)$/i, "")
      .trim();
    const shape = shapeOf(clean);
    out.set(shape, out.has(shape) ? null : clean);
  }
  return out;
}

function textOf(s: StatFilter, lines: Map<string, string | null>) {
  const template = PROPERTY_TEXT[s.tradeId[0]] ?? s.text;
  const holes = template.match(/#/g)?.length ?? 0;
  if (holes > 1 && s.sources.length === 1) {
    const real = lines.get(shapeOf(template));
    if (real) return real;
  }
  const value = s.roll ? String(s.roll.value) : undefined;
  if (value === undefined) return template;
  return template.replace(/[+-]?#/g, (hole) =>
    hole[0] === "+" && s.roll!.value >= 0 ? `+${value}` : value,
  );
}
