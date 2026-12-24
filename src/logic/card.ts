// Thẻ món của người bán, xếp theo khối như trang trade.
import type { ParsedItem } from "@/parser";
import { parseAffixStrings } from "@/parser/Parser";
import type { DisplayItem, DisplayItemLine } from "@/web/price-check/trade/pathofexile-trade";
import { tidy, type List, type Mark, type ModNotes } from "./notes";
import { numbersOf, shapeOf } from "./rows";

/** Engine có trả craftedMods, chỉ thiếu trong khai báo kiểu. */
type Card = DisplayItem & { craftedMods?: DisplayItemLine[] };

export interface ModLine {
  text: string;
  tier: string;
  side?: "prefix" | "suffix";
  marks: Mark[];
  theirs?: number;
  /** Roll cùng dạng trên món của bạn. */
  own?: number;
}
export interface ModBlock {
  id: "enchant" | "skill" | "implicit" | "explicit";
  lines: ModLine[];
}

export function buildBlocks(item: Card, notes?: ModNotes, mine?: Map<string, number[]>): ModBlock[] {
  const read = (list: List, always: Mark[] = []) =>
    (item[list] ?? []).map((l, n) => toLine(l, tidy([...always, ...(notes?.marks[list]?.[n] ?? [])])));

  const enchant = [...read("enchantMods"), ...read("runeMods")];
  // có món ghi Bonded ngay trong runeMods
  for (const raw of notes?.bonded ?? []) {
    const text = `Bonded: ${parseAffixStrings(raw).replace(/^Bonded: /, "")}`;
    if (!enchant.some((l) => l.text === text)) enchant.push(toLine({ text }));
  }

  const explicit = read("explicitMods");
  for (const [list, mark] of [
    ["fracturedMods", "fractured"], ["mutatedMods", "mutated"], ["desecratedMods", "desecrated"], ["craftedMods", "crafted"],
  ] as const) {
    // cùng một mod nằm ở cả hai mảng thì gộp cờ, không hiện hai lần
    const twinned = new Set<ModLine>();
    for (const line of read(list, [mark])) {
      const twin = explicit.find((l) =>
        !twinned.has(l) && l.text === line.text && (!l.tier || !line.tier || l.tier === line.tier));
      if (twin) {
        twinned.add(twin);
        twin.marks = tidy([...line.marks, ...twin.marks]);
      } else {
        twinned.add(line);
        explicit.push(line);
      }
    }
  }
  const isFractured = (l: ModLine) => Number(l.marks.includes("fractured"));
  explicit.sort((a, b) => isFractured(b) - isFractured(a));
  // mod desecrated chưa mở, engine ghi sẵn "Unrevealed Prefix" hoặc "Unrevealed Suffix"
  explicit.push(...(item.veiledMods ?? []).map((l) => toLine(l, ["desecrated"])));

  const blocks: ModBlock[] = [
    { id: "enchant", lines: enchant },
    { id: "skill", lines: (item.grantSkill ?? []).map((l) => toLine({ ...l, text: `${l.text}${l.value ?? ""}` })) },
    { id: "implicit", lines: read("implicitMods") },
    { id: "explicit", lines: explicit },
  ];
  if (mine) compare(blocks.filter((b) => b.id !== "skill").flatMap((b) => b.lines), mine);
  return blocks.filter((b) => b.lines.length);
}

function toLine(l: Pick<DisplayItemLine, "text" | "tier">, marks: Mark[] = []): ModLine {
  const tiers = (l.tier ?? "").split("+").map((x) => x.trim()).filter(Boolean);
  const all = (letter: string) => tiers.length > 0 && tiers.every((x) => x.startsWith(letter));
  return {
    text: l.text,
    tier: tiers.join("+"),
    side: all("P") ? "prefix" : all("S") ? "suffix" : undefined,
    marks,
    theirs: average(l.text),
  };
}

const average = (text: string) => {
  const nums = numbersOf(text).map(Math.abs);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : undefined;
};

/** Roll của bạn theo từng dạng mod. Hai dòng cùng dạng thì giữ riêng, lớn trước. */
export function rollsOf(item: ParsedItem) {
  const out = new Map<string, number[]>();
  for (const s of item.statsByType) {
    const rolls = s.sources.flatMap((x) => (x.contributes ? [Math.abs(x.contributes.value)] : []));
    if (!rolls.length) continue;
    for (const key of new Set(s.stat.matchers.map((m) => shapeOf(m.advanced ?? m.string))))
      out.set(key, [...(out.get(key) ?? []), ...rolls].sort((a, b) => b - a));
  }
  return out;
}

function compare(lines: ModLine[], mine: Map<string, number[]>) {
  const rolled = lines.filter((l) => l.theirs !== undefined);
  for (const [shape, same] of Map.groupBy(rolled, (l) => shapeOf(l.text)))
    same.sort((a, b) => b.theirs! - a.theirs!).forEach((l, n) => (l.own = mine.get(shape)?.[n]));
}

const PROPS: Record<string, string> = {
  "item.total_dps": "DPS",
  "item.physical_dps": "Physical DPS",
  "item.elemental_dps": "Elemental DPS",
  "item.aps": "Attacks per Second",
  "item.crit": "Critical Hit Chance",
  "item.reload_time": "Reload Time",
  "item.armour": "Armour",
  "item.evasion_rating": "Evasion",
  "item.energy_shield": "Energy Shield",
  "item.runic_ward": "Runic Ward",
  "item.block": "Block",
  "item.spirit": "Spirit",
};
/** Chỉ số của món. Catalyst ghi loại ngay trong tên: "Quality (Life Modifiers)". */
export const statsOf = (item: DisplayItem) =>
  (item.nameBlock ?? []).flatMap((l) => {
    const name = PROPS[l.text] ?? /^(Quality.*?):? \{0\}$/.exec(l.text)?.[1];
    return name && l.value !== undefined && l.value !== "" ? [{ name, value: l.value }] : [];
  });

/** "Item Level 82", "Requires Level 72, 39 Str". */
export const needsOf = (item: DisplayItem) =>
  (item.itemProps ?? []).map((l) =>
    l.text === "item.item_level" ? `Item Level ${l.value}` : `Requires ${l.text.trim()} ${l.value}`);

const TAGS: Record<string, string> = { "item.unidentified": "Unidentified" };
export const tagsOf = (item: DisplayItem) => (item.itemTags ?? []).map((l) => TAGS[l.text] ?? l.text);
