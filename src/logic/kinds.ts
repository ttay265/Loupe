import { ItemCategory, ItemRarity, type ParsedItem } from "@/parser";
import { ACCESSORY, ARMOUR, WEAPON } from "@/parser/meta";
import type { UniqueKind } from "@/web/background/Prices";

export const CASTER = new Set<ItemCategory>([
  ItemCategory.Wand,
  ItemCategory.Staff,
  ItemCategory.Sceptre,
  ItemCategory.Focus,
]);

export const isJewel = (item: ParsedItem) =>
  item.category === ItemCategory.Jewel || item.category === ItemCategory.AbyssJewel;

export const isGear = (item: ParsedItem) =>
  ARMOUR.has(item.category!) ||
  WEAPON.has(item.category!) ||
  ACCESSORY.has(item.category!) ||
  item.category === ItemCategory.Quiver ||
  isJewel(item);

export function uniqueKind(item: ParsedItem): UniqueKind | undefined {
  const c = item.category;
  if (item.rarity !== ItemRarity.Unique || !c) return;
  if (c === ItemCategory.Flask) return "flask";
  if (c === ItemCategory.Charm) return "charm";
  if (c === ItemCategory.Tablet) return "tablet";
  if (c === ItemCategory.Relic || c === ItemCategory.SanctumRelic) return "relic";
  if (isJewel(item)) return "jewel";
  if (WEAPON.has(c)) return "weapon";
  if (ACCESSORY.has(c)) return "accessory";
  if (ARMOUR.has(c) || c === ItemCategory.Quiver) return "armour";
}
