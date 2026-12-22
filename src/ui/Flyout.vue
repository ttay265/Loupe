<script setup lang="ts">
// Món của người bán, đặt cạnh món của bạn từng dòng một.
import { computed } from "vue";
import { check, type Listing } from "../state/check";
import { numbersOf, shapeOf } from "../logic/rows";
import { statSourcesTotal } from "@/parser/modifiers";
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

const mine = computed(() => {
  const out = new Map<string, number>();
  for (const s of check.value!.item.statsByType) {
    const total = statSourcesTotal(s.sources);
    if (!total) continue;
    for (const m of s.stat.matchers) {
      const key = shapeOf(m.advanced ?? m.string);
      out.set(key, (out.get(key) ?? 0) + Math.abs(total.value));
    }
  }
  return out;
});

const item = computed(() => props.listing.item!);
const stats = computed(() =>
  (item.value.nameBlock ?? [])
    .filter((l) => PROPS[l.text] && l.value !== undefined && l.value !== "")
    .map((l) => ({ name: PROPS[l.text], value: l.value })),
);

const groups = computed(() => {
  const i = item.value;
  return [
    { id: "implicit", lines: [...(i.enchantMods ?? []), ...(i.runeMods ?? []), ...(i.implicitMods ?? [])] },
    { id: "explicit", lines: [...(i.fracturedMods ?? []), ...(i.explicitMods ?? []), ...(i.mutatedMods ?? []), ...(i.desecratedMods ?? [])] },
  ]
    .map((g) => ({
      ...g,
      lines: g.lines.map((l) => {
        const nums = numbersOf(l.text).map(Math.abs);
        const theirs = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : undefined;
        const own = nums.length ? mine.value.get(shapeOf(l.text)) : undefined;
        return { text: l.text, tier: l.tier, own, better: own !== undefined && theirs !== undefined && theirs > own };
      }),
    }))
    .filter((g) => g.lines.length);
});
const anyOwn = computed(() => groups.value.some((g) => g.lines.some((l) => l.own !== undefined)));
const fmt = (n: number) => String(Number(n.toFixed(1)));
</script>
<template>
  <aside class="fly">
    <h2 :class="String(item.rarity).toLowerCase()">{{ item.title.join(", ") }}</h2>
    <p v-if="stats.length" class="stats"><span v-for="s in stats" :key="s.name">{{ s.name }} <b>{{ s.value }}</b></span></p>
    <table>
      <thead v-if="anyOwn"><tr><td colspan="2" /><th>{{ t("fly.yours") }}</th></tr></thead>
      <tbody v-for="g in groups" :key="g.id" :class="g.id">
        <tr v-for="(l, n) in g.lines" :key="n" :class="{ shared: l.own !== undefined, better: l.better }">
          <td class="tier">{{ l.tier }}</td>
          <td>{{ l.text }}</td>
          <td class="own">{{ l.own !== undefined ? fmt(l.own) : "" }}</td>
        </tr>
      </tbody>
    </table>
    <p v-if="item.itemTags?.length" class="tags">{{ item.itemTags.map((x) => x.text).join(", ") }}</p>
  </aside>
</template>
<style scoped>
.fly {
  width: 22rem;
  padding: 0.75rem 1rem;
  background: var(--panel);
  border-radius: 6px;
  box-shadow: 0 8px 32px rgb(0 0 0 / 0.5);
}
h2 {
  margin: 0 0 0.25rem;
  font: 600 1.125rem/1.15 "Grenze", serif;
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
  font-size: 0.75rem;
  text-align: right;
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
.better .own {
  color: var(--rust);
}
.tags {
  margin: 0.375rem 0 0;
  color: var(--rust);
}
</style>
