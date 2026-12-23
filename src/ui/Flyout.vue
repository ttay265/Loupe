<script setup lang="ts">
// Món của người bán, đặt cạnh món của bạn từng dòng một.
import { computed } from "vue";
import { check, type Listing } from "../state/check";
import { numbersOf, shapeOf } from "../logic/rows";
import { t } from "../i18n";

const props = defineProps<{ listing: Listing }>();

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

/** Roll của bạn theo từng dạng mod. Hai dòng cùng dạng thì giữ riêng, lớn trước. */
const mine = computed(() => {
  const out = new Map<string, number[]>();
  for (const s of check.value!.item.statsByType) {
    const rolls = s.sources.flatMap((x) => (x.contributes ? [Math.abs(x.contributes.value)] : []));
    if (!rolls.length) continue;
    for (const key of new Set(s.stat.matchers.map((m) => shapeOf(m.advanced ?? m.string))))
      out.set(key, [...(out.get(key) ?? []), ...rolls].sort((a, b) => b - a));
  }
  return out;
});

const item = computed(() => props.listing.item!);
const stats = computed(() =>
  (item.value.nameBlock ?? [])
    .filter((l) => PROPS[l.text] && l.value !== undefined && l.value !== "")
    .map((l) => ({ name: PROPS[l.text], value: l.value })),
);

const average = (text: string) => {
  const nums = numbersOf(text).map(Math.abs);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : undefined;
};
const groups = computed(() => {
  const i = item.value;
  const all = [
    { id: "implicit", lines: [...(i.enchantMods ?? []), ...(i.runeMods ?? []), ...(i.implicitMods ?? [])] },
    { id: "explicit", lines: [...(i.fracturedMods ?? []), ...(i.explicitMods ?? []), ...(i.mutatedMods ?? []), ...(i.desecratedMods ?? [])] },
  ].map((g) => ({
    ...g,
    lines: g.lines.map((l) => ({
      text: l.text, tier: l.tier, theirs: average(l.text),
      own: undefined as number | undefined, better: false,
    })),
  }));
  const byShape = Map.groupBy(all.flatMap((g) => g.lines), (l) => shapeOf(l.text));
  for (const [shape, lines] of byShape) {
    lines.sort((a, b) => (b.theirs ?? 0) - (a.theirs ?? 0)).forEach((l, n) => {
      if (l.theirs === undefined) return;
      l.own = mine.value.get(shape)?.[n];
      l.better = l.own !== undefined && l.theirs > l.own;
    });
  }
  return all.filter((g) => g.lines.length);
});
const anyOwn = computed(() => groups.value.some((g) => g.lines.some((l) => l.own !== undefined)));
const fmt = (n: number) => String(Number(n.toFixed(1)));
/** Mũi tên đi kèm màu, để không phân biệt được màu vẫn biết bên nào cao hơn. */
const mark = (l: { own?: number; theirs?: number; better: boolean }) =>
  l.better ? { sign: "▼", key: "fly.lower" as const }
  : l.own! > l.theirs! ? { sign: "▲", key: "fly.higher" as const }
  : { sign: "=", key: "fly.same" as const };
</script>
<template>
  <aside id="flyout" class="fly cased" lang="en">
    <h2 :class="String(item.rarity).toLowerCase()">{{ item.title.join(", ") }}</h2>
    <p v-if="stats.length" class="stats"><span v-for="s in stats" :key="s.name">{{ s.name }} <b>{{ s.value }}</b></span></p>
    <table>
      <thead v-if="anyOwn"><tr><td colspan="2" /><th>{{ t("fly.yours") }}</th></tr></thead>
      <tbody v-for="g in groups" :key="g.id" :class="g.id">
        <tr v-for="(l, n) in g.lines" :key="n" :class="{ shared: l.own !== undefined, better: l.better }">
          <td class="tier">{{ l.tier }}</td>
          <td>{{ l.text }}</td>
          <td class="own"><template v-if="l.own !== undefined">{{ fmt(l.own) }}<i :title="t(mark(l).key)">{{ mark(l).sign }}</i><span class="sr">{{ t(mark(l).key) }}</span></template></td>
        </tr>
      </tbody>
    </table>
    <p v-if="item.itemTags?.length" class="tags">{{ item.itemTags.map((x) => x.text).join(", ") }}</p>
  </aside>
</template>
<style scoped>
.fly {
  width: calc(12.5rem + 12.5 * var(--fs));
  padding: 1rem 1.25rem;
}
h2 {
  margin: 0 0 0.25rem;
  font: 600 calc(1.375 * var(--fs)) / 1.15 var(--f-game);
  color: var(--normal);
}
h2.rare {
  color: var(--rare);
}
h2.magic {
  color: var(--magic);
}
h2.unique {
  color: var(--unique);
}
.stats {
  margin: 0 0 0.375rem;
  display: flex;
  flex-wrap: wrap;
  column-gap: 0.75rem;
  color: var(--soft);
}
.stats b {
  color: var(--text);
  font-weight: 600;
}
table {
  width: 100%;
  border-collapse: collapse;
}
td,
th {
  padding: 0.125rem 0;
  vertical-align: baseline;
}
th {
  font-weight: 500;
  font-size: var(--small);
  text-align: right;
  white-space: nowrap;
  color: var(--faint);
}
tr {
  color: var(--soft);
}
.shared {
  color: var(--text);
}
.implicit + .explicit tr:first-child td {
  border-top: 1px solid var(--line);
}
.tier {
  width: 1.75rem;
  white-space: nowrap;
  color: var(--faint);
  padding-right: 0.5rem;
}
.own {
  text-align: right;
  padding-left: 0.75rem;
  color: var(--mint);
}
.own i {
  display: inline-block;
  width: 1.1em;
  font-style: normal;
  font-size: 0.75em;
  text-align: right;
}
.better .own {
  color: var(--rust);
}
.tags {
  margin: 0.375rem 0 0;
  color: var(--rust);
}
</style>
