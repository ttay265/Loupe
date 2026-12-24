<script setup lang="ts">
// Món của người bán, bày như thẻ món trên trang trade, kèm roll của bạn ở bên phải.
import { computed, onMounted, ref, watch } from "vue";
import { check, type Listing } from "../state/check";
import { buildBlocks, needsOf, rollsOf, statsOf, tagsOf, type ModLine } from "../logic/card";
import { MARK_NAMES } from "../logic/notes";
import { settings, viewport } from "../state/settings";
import { t } from "../i18n";

const props = defineProps<{ listing: Listing; unit: number }>();

const item = computed(() => props.listing.item!);
const mine = computed(() => rollsOf(check.value!.item));
const blocks = computed(() => buildBlocks(item.value, props.listing.notes, mine.value));
const stats = computed(() => statsOf(item.value));
const needs = computed(() => needsOf(item.value));
const tags = computed(() => tagsOf(item.value));
/** Khối đầu tiên có số của bạn thì mang nhãn cột. */
const labelled = computed(() => blocks.value.find((b) => b.lines.some((l) => l.own !== undefined))?.id);

const fmt = (n: number) => String(Number(n.toFixed(1)));
/** Mũi tên đi kèm màu, để không phân biệt được màu vẫn biết bên nào cao hơn. */
const mark = (l: ModLine) =>
  l.theirs! > l.own! ? { sign: "▼", key: "fly.lower" as const, tone: "less" }
  : l.own! > l.theirs! ? { sign: "▲", key: "fly.higher" as const, tone: "more" }
  : { sign: "=", key: "fly.same" as const, tone: "more" };

// Thẻ không nhận chuột nên không cuộn được: tràn màn hình thì thu nhỏ cả thẻ cho vừa.
const card = ref<HTMLElement>();
function fit() {
  const el = card.value;
  if (!el) return;
  el.style.zoom = "1";
  const gap = props.unit * 0.5;
  const { left, right, width, height } = el.getBoundingClientRect();
  const over = Math.max(0, gap - left, right - (viewport.value.w - gap));
  const zoom = Math.min(1, (width - over) / width, (viewport.value.h - gap * 2) / height);
  el.style.zoom = String(Math.max(0.5, zoom));
}
onMounted(fit);
watch([() => props.listing, () => props.unit, () => settings.textScale, viewport], fit, { flush: "post" });
</script>
<template>
  <aside id="flyout" ref="card" class="fly cased" :class="[String(item.rarity).toLowerCase(), { compared: labelled }]" lang="en">
    <h2><span v-for="x in item.title" :key="x">{{ x }}</span></h2>
    <div v-if="stats.length || needs.length" class="block facts">
      <p v-if="stats.length" class="stats"><span v-for="s in stats" :key="s.name">{{ s.name }} <b>{{ s.value }}</b></span></p>
      <p v-if="needs.length" class="needs">{{ needs.join(", ") }}</p>
    </div>
    <div v-for="b in blocks" :key="b.id" class="block" :class="b.id">
      <p v-if="b.id === labelled" class="yours" :lang="settings.uiLang">{{ t("fly.yours") }}</p>
      <div v-for="(l, n) in b.lines" :key="n" class="mod" :class="[l.marks[0], { shared: l.own !== undefined }]">
        <span class="tier" :class="l.side">{{ l.tier }}</span>
        <span class="text">{{ l.text }}<template v-for="m in l.marks" :key="m">{{ " " }}<em>{{ MARK_NAMES[m] }}</em></template></span>
        <span class="own" :class="l.own === undefined ? undefined : mark(l).tone"><template v-if="l.own !== undefined">{{ fmt(l.own) }}<i aria-hidden="true">{{ mark(l).sign }}</i><span class="sr" :lang="settings.uiLang">{{ t(mark(l).key) }}</span></template></span>
      </div>
    </div>
    <p v-if="tags.length" class="block tags"><span v-for="x in tags" :key="x" :class="{ good: x === 'Mirrored' || x === 'Sanctified' }">{{ x }}</span></p>
  </aside>
</template>
<style scoped>
.fly {
  /* hai cột bên rộng bằng nhau để chữ mod vẫn nằm giữa thẻ */
  --col: calc(2.25 * var(--fs));
  --rank: var(--normal);
  width: calc(13.5rem + 14 * var(--fs));
  padding: 0.875rem 0.75rem;
  text-align: center;
}
.fly.compared {
  --col: calc(3.375 * var(--fs));
}
.fly.magic {
  --rank: var(--magic);
}
.fly.rare {
  --rank: var(--rare);
}
.fly.unique {
  --rank: var(--unique);
}
h2 {
  margin: 0 0 0.375rem;
  padding: 0.25rem 0 0.3125rem;
  font: 600 calc(1.375 * var(--fs)) / 1.1 var(--f-game);
  color: var(--rank);
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--rank) 15%, transparent) 25% 75%, transparent);
}
h2 span {
  display: block;
}
p {
  margin: 0;
}
.block {
  padding: 0.3125rem 0;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--brass) 65%, var(--line)), transparent) top / 100% 1px no-repeat;
}
.block:last-child {
  padding-bottom: 0;
}
.stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  column-gap: 0.875rem;
  color: var(--soft);
}
.stats b {
  color: var(--text);
  font-weight: 600;
}
.needs {
  font-size: var(--small);
  color: var(--faint);
}
.yours {
  padding-right: 0.25rem;
  font-size: var(--small);
  line-height: 1.15;
  text-align: right;
  color: var(--faint);
}
.mod {
  --tint: var(--magic);
  --ink: var(--tint);
  position: relative;
  display: grid;
  grid-template-columns: var(--col) minmax(0, 1fr) var(--col);
  align-items: baseline;
  padding: 0.0625rem 0;
  line-height: 1.32;
}
.enchant .mod {
  --tint: var(--enchant);
}
.implicit .mod {
  --tint: var(--implicit, var(--magic));
}
.skill .mod {
  --tint: var(--text);
  display: block;
}
.mod.fractured {
  --tint: var(--fractured);
  --ink: var(--fractured-side, var(--fractured));
}
.mod.desecrated {
  --tint: var(--desecrated-text, var(--desecrated));
  --ink: var(--desecrated-side, var(--desecrated));
}
.mod.forgemark {
  --tint: var(--forgemark);
}
.mod.mutated,
.mod.breach {
  --tint: var(--mutated);
}
.mod.crafted {
  --tint: var(--crafted);
}
/* dải màu hai bên chữ, dừng trước cột "của bạn" để không lẫn với mũi tên */
.mod:is(.fractured, .desecrated, .forgemark, .mutated, .breach, .crafted)::before {
  --side: color-mix(in srgb, var(--ink) var(--band), transparent);
  content: "";
  position: absolute;
  inset: 0.5px 0;
  background: linear-gradient(90deg, var(--side), transparent 38%, transparent 62%, var(--side) 90%, transparent);
}
.compared .mod::before {
  right: var(--col);
}
.mod > * {
  position: relative;
}
.text {
  color: var(--tint);
  text-wrap: balance;
}
.shared .text {
  font-weight: 700;
}
em {
  font-style: normal;
  font-weight: 500;
  font-size: 0.8em;
  white-space: nowrap;
  padding: 0 0.3em;
  border-radius: 3px;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tint) 55%, transparent);
}
.desecrated em {
  color: var(--desecrated);
}
.tier {
  padding-left: 0.25rem;
  font-size: var(--small);
  text-align: left;
  color: var(--text);
}
.tier.prefix {
  color: var(--prefix);
}
.tier.suffix {
  color: var(--suffix);
}
.own {
  padding-right: 0.25rem;
  text-align: right;
  white-space: nowrap;
  color: var(--mint);
}
.own.less {
  color: var(--rust);
}
.own i {
  display: inline-block;
  width: 1.2em;
  font-style: normal;
  font-size: 0.75em;
}
.tags {
  display: flex;
  justify-content: center;
  gap: 0.75rem;
  color: var(--rust);
}
.tags .good {
  color: var(--magic);
}
</style>
