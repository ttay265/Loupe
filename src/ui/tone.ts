import { ItemRarity, type ParsedItem } from "@/parser";

/** Màu chủ đạo của món đồ, theo độ hiếm. */
export function toneOf(item: ParsedItem | undefined) {
  switch (item?.rarity) {
    case ItemRarity.Magic:
      return "var(--magic)";
    case ItemRarity.Rare:
      return "var(--rare)";
    case ItemRarity.Unique:
      return "var(--unique)";
    case ItemRarity.Normal:
      return "var(--normal)";
    default:
      return "var(--brass)";
  }
}
