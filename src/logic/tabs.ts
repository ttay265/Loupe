import { ItemCategory, ItemRarity, itemIsModifiable, type ParsedItem } from "@/parser";
import { createFilters } from "@/web/price-check/filters/create-item-filters";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { createExactStatFilters } from "@/web/price-check/filters/create-stat-filters";
import {
  FilterTag,
  type ItemFilters,
  type StatFilter,
} from "@/web/price-check/filters/interfaces";
import { CATEGORY_TO_TRADE_ID } from "@/web/price-check/trade/pathofexile-trade";
import type { ListingType } from "@shared/bridge";
import { isGear } from "./kinds";
import { pickRareMods } from "./pick";

export type TabId = "mods" | "base" | "unique" | "exact";

export interface Tab {
  id: TabId;
  filters: ItemFilters;
  stats: StatFilter[];
}

export interface TabOptions {
  league: string;
  listing: ListingType;
  tolerance: number;
}

/** Roll từ mức này trở lên mới đáng thu hẹp kết quả tìm unique. */
const GOOD_ROLL = 0.75;

export function buildTabs(item: ParsedItem, o: TabOptions): { tabs: Tab[]; active: TabId } {
  const opts = {
    league: o.league,
    currency: null,
    listingType: o.listing,
    collapseListings: "api" as const,
    activateStockFilter: false,
    useEn: true,
    searchStatRange: o.tolerance,
    defaultAllSelected: false,
  };
  const { presets, active } = createPresets(item, opts);
  const main = presets.find((p) => p.id === active) ?? presets[0];

  if (item.rarity === ItemRarity.Unique) {
    if (!item.isUnidentified) pickUniqueRolls(main.stats);
    return { active: "unique", tabs: [{ id: "unique", ...take(main) }] };
  }
  if (!isGear(item) || !CATEGORY_TO_TRADE_ID.has(item.category!)) {
    return { active: "exact", tabs: [{ id: "exact", ...take(main) }] };
  }

  const base = (): Tab => {
    const filters = createFilters(item, { ...opts, exact: true });
    const stats = item.isUnidentified
      ? []
      : createExactStatFilters(item, item.statsByType, opts);
    focusOnBase(item, stats);
    // Quality trên 20% là phôi exceptional, không craft thêm được.
    if (filters.quality && (item.quality ?? 0) > 20) filters.quality.disabled = false;
    return { id: "base", filters, stats };
  };
  if (item.rarity === ItemRarity.Normal || item.isUnidentified)
    return { active: "base", tabs: [base()] };

  const mods: Tab = { id: "mods", ...take(main) };
  pickRareMods(item, mods.stats);
  if (!itemIsModifiable(item) || item.category === ItemCategory.Jewel)
    return { active: "mods", tabs: [mods] };
  return {
    active: item.rarity === ItemRarity.Magic ? "base" : "mods",
    tabs: [mods, base()],
  };
}

const take = ({ filters, stats }: { filters: ItemFilters; stats: StatFilter[] }) => ({
  filters,
  stats,
});

function pickUniqueRolls(stats: StatFilter[]) {
  for (const s of stats) {
    if (s.hidden || s.not) continue;
    const changes = s.tag === FilterTag.Variant || s.tag === FilterTag.Mutated;
    s.disabled = !(changes || (s.roll?.bounds && (s.roll.goodness ?? 0) >= GOOD_ROLL));
  }
}

/**
 * Giá của phôi craft: chỉ tính những gì còn lại sau khi craft đè lên, tức là
 * implicit và mod fractured. Đồ magic thì giữ thêm mod T1/T2 mà engine đã chọn.
 */
function focusOnBase(item: ParsedItem, stats: StatFilter[]) {
  if (item.rarity !== ItemRarity.Rare) return;
  for (const s of stats) {
    if (s.not) continue;
    const stays = s.tag === FilterTag.Implicit || s.tag === FilterTag.Fractured;
    if (!stays) s.disabled = true;
  }
}

/** Đổi độ lệch roll mà giữ nguyên những dòng người dùng đã tự chỉnh. */
export function retune(item: ParsedItem, tabs: Tab[], o: TabOptions, touched: ReadonlySet<string>) {
  const fresh = buildTabs(item, o).tabs;
  for (const tab of tabs) {
    const next = fresh.find((t) => t.id === tab.id);
    if (!next || next.stats.length !== tab.stats.length) continue;
    tab.stats.forEach((s, i) => {
      const n = next.stats[i];
      if (!s.roll || !n.roll || touched.has(rowKey(tab.id, i))) return;
      s.roll.min = n.roll.min;
      s.roll.max = n.roll.max;
      s.roll.default = n.roll.default;
    });
  }
}

export const rowKey = (tab: TabId, index: number) => `${tab}:${index}`;
