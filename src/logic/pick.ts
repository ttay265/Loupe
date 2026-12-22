// Chọn sẵn những mod đáng tiền, để mở panel ra là tìm được ngay.
import type { ParsedItem } from "@/parser";
import { FilterTag, type StatFilter } from "@/web/price-check/filters/interfaces";
import { CASTER, isJewel } from "./kinds";

const MAX_PICKS = 5;

/** Giá trị tương đối của từng nhóm mod khi roll tốt (0..1). */
const WEIGHTS: Array<[RegExp, number]> = [
  [/to Level of all/i, 1],
  [/Movement Speed/i, 1],
  [/to Spirit$|increased Spirit$/i, 0.95],
  [/as Extra/i, 0.95],
  [/additional (Projectile|Arrow|Bolt)/i, 0.95],
  [/total maximum Life/i, 0.95],
  [/total Elemental Resistance/i, 0.95],
  [/total to Chaos Resistance/i, 0.85],
  [/Critical (Hit Chance|Damage Bonus|Hit Multiplier)|Critical Spell/i, 0.85],
  [/(Attack|Cast|Attack and Cast) Speed/i, 0.85],
  [/Spell Damage/i, 0.85],
  [/Rarity of Items/i, 0.85],
  [/maximum Energy Shield/i, 0.8],
  [/maximum Mana/i, 0.75],
  [/increased .*Damage|Damage Penetrates|Adds # to #/i, 0.7],
  [/Skill Effect Duration|Area of Effect|Cooldown/i, 0.6],
  [/Deflection|Evasion Rating|Armour/i, 0.55],
  [/total to (Strength|Dexterity|Intelligence)|all Attributes/i, 0.45],
  [/Regeneration|Leech|Gain # (Life|Mana)|Recover/i, 0.4],
  [/Accuracy/i, 0.35],
  [/Stun|Thorns|Light Radius|Requirements|Flask|Charm/i, 0.15],
];

/** Mốc "ngon" của mod gộp, vì mod gộp không có tier riêng. */
const GOOD_TOTAL: Array<[RegExp, number]> = [
  [/total Elemental Resistance/i, 70],
  [/total maximum Life/i, 100],
  [/total to Chaos Resistance/i, 20],
  [/total maximum Mana/i, 120],
  [/total maximum Energy Shield/i, 60],
  [/Movement Speed/i, 25],
  [/^#? ?to Spirit$|# to Spirit/i, 40],
];

export function scoreOf(filter: StatFilter, caster = false): number {
  const ref = filter.statRef;
  let weight = WEIGHTS.find(([re]) => re.test(ref))?.[1] ?? 0.5;
  if (caster && /increased .*Damage/i.test(ref)) weight = 0.95;
  if (/to Level of all/i.test(ref)) return weight;

  const goal = GOOD_TOTAL.find(([re]) => re.test(ref))?.[1];
  if (goal && filter.roll) return weight * Math.min(1, filter.roll.value / goal);

  const tiers = filter.sources
    .map((s) => s.modifier.info.tier)
    .filter((t): t is number => t != null);
  if (!tiers.length) return weight * 0.8;
  const best = Math.min(...tiers);
  return weight * (best <= 1 ? 1 : best === 2 ? 0.9 : best === 3 ? 0.72 : best === 4 ? 0.55 : 0.35);
}

export function pickRareMods(item: ParsedItem, stats: StatFilter[]) {
  const visible = stats.filter((s) => !s.hidden && !s.not);
  const props = visible.filter((s) => s.tag === FilterTag.Property);
  const caster = CASTER.has(item.category!);

  let slots = MAX_PICKS;
  oneDps(props);
  for (const p of props) {
    if (caster && /dps|crit|aps/.test(p.tradeId[0])) p.disabled = true;
    if (!p.disabled) slots -= 1;
  }

  const mods = visible.filter(
    (s) => s.tag !== FilterTag.Property && s.tradeId[0] !== "item.has_empty_modifier",
  );
  const ranked = mods
    .filter((s) => isRandomMod(s))
    .map((s) => ({ s, score: scoreOf(s, caster) }))
    .sort((a, b) => b.score - a.score);

  // Không đủ mod ngon thì vẫn giữ 2 mod khá nhất, để kết quả còn ý nghĩa.
  const floor = isJewel(item) ? 0.3 : 0.5;
  const byDps = props.some((p) => !p.disabled && /dps/.test(p.tradeId[0]));
  const must = byDps ? 0 : Math.max(0, 2 - (MAX_PICKS - slots));
  const chosen = new Set(
    ranked
      .filter((r, i) => i < slots && (r.score >= floor || i < must))
      .map((r) => r.s),
  );
  for (const s of mods) s.disabled = !chosen.has(s);
}

/** Vũ khí chỉ cần một con số DPS: vật lý, nguyên tố, hoặc tổng nếu lai cả hai. */
function oneDps(props: StatFilter[]) {
  const of = (id: string) => props.find((p) => p.tradeId[0] === id);
  const total = of("item.total_dps");
  const ele = of("item.elemental_dps");
  const phys = of("item.physical_dps");
  if (!total?.roll) return;
  const share = (ele?.roll?.value ?? 0) / (total.roll.value || 1);
  const main = share >= 0.85 ? ele : share <= 0.15 ? phys : total;
  for (const p of [total, ele, phys]) if (p) p.disabled = p !== main;
}

function isRandomMod(s: StatFilter) {
  switch (s.tag) {
    case FilterTag.Augment:
    case FilterTag.AddedAugment:
    case FilterTag.Skill:
      return false;
    case FilterTag.Implicit:
    case FilterTag.Enchant:
      return /to Level of all|as Extra/i.test(s.statRef);
    default:
      return true;
  }
}
