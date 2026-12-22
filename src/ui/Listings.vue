<script setup lang="ts">
import { computed } from "vue";
import { bridge } from "../shims/bridge";
import {
  budget, check, dirty, isBulk, listings, run, search, setTolerance, stale, toggle, tradeUrl, verdict, weakest,
  type Listing,
} from "../state/check";
import { rates } from "../shims/Prices";
import { formatAmount, formatMoney, humanMoney, shortCurrency } from "../logic/money";
import { settings } from "../state/settings";
import type { ListingType } from "@shared/bridge";
import { t } from "../i18n";
import Icon from "./Icon.vue";
import Orb from "./Orb.vue";

const props = defineProps<{ hot: string | null }>();
const emit = defineEmits<{ hover: [string | null]; settings: [] }>();

const busy = computed(() => search.phase === "searching");
const isBase = computed(() => check.value!.active === "base");
const types: ListingType[] = ["securable", "available", "online", "any"];

const label = computed(() => {
  if (search.phase === "waiting") return t("search.wait", { s: search.countdown });
  if (busy.value) return t("search.busy");
  return t(search.phase === "idle" ? "search.go" : "search.again");
});
const nothing = computed(() => search.phase === "done" && !stale.value && !listings.value.length);
const weak = computed(() => (nothing.value ? weakest() : undefined));
const looser = computed(() => {
  const c = check.value!;
  if (c.active !== "mods" && c.active !== "unique") return;
  return [10, 20, 30, 40].find((p) => p > c.tolerance);
});

/** Quy ra ex/div khi người bán treo bằng loại currency khác. */
function inOther(l: Listing) {
  if (l.ex === undefined) return "";
  const m = humanMoney(l.ex, rates.value, settings.coreCurrency);
  return m.unit === shortCurrency(l.currency) ? "" : `≈ ${formatMoney(m)}`;
}
const problem = computed(() => (search.phase === "failed" ? search.problem : null));
function relax(p: number) {
  setTolerance(p);
  void run();
}
function drop() {
  toggle(weak.value!, false);
  void run();
}
</script>
<template>
  <section class="market">
    <div class="bar">
      <button type="button" class="btn go" :class="{ main: dirty || search.phase === 'idle' }" :disabled="busy" @click="run()">
        {{ label }}
      </button>
      <select v-if="!isBulk" v-model="settings.listing" class="btn" :title="t('set.listing')">
        <option v-for="x in types" :key="x" :value="x">{{ t(`listing.${x}`) }}</option>
      </select>
      <span v-if="budget < 0.6" class="budget" :title="t('budget', { p: Math.round(budget * 100) })">
        <i :style="{ width: `${budget * 100}%` }" :class="{ low: budget < 0.35 }" />
      </span>
      <button type="button" class="open" :title="t('search.open')" @click="bridge().openExternal(tradeUrl)">
        <span v-if="search.phase === 'done' && search.total">{{ t("search.matched", { n: search.inexact ? `${search.total}+` : search.total }) }}</span>
        <Icon name="out" />
      </button>
    </div>

    <div v-if="problem" class="note">
      <h2>{{ t(`problem.${problem.kind}`) }}</h2>
      <p v-if="problem.kind === 'other'">{{ problem.message }}</p>
      <p v-else>{{ t(`problem.${problem.kind}.fix`, problem.kind === "wait" ? { s: problem.seconds } : undefined) }}</p>
      <div class="acts">
        <button v-if="problem.kind === 'blocked' || problem.kind === 'complex'" type="button" class="btn main"
          @click="bridge().login().then(() => run())">{{ t("action.login") }}</button>
        <button v-if="problem.kind === 'league'" type="button" class="btn main" @click="emit('settings')">{{ t("action.settings") }}</button>
        <button v-else type="button" class="btn" @click="run()">{{ t("action.retry") }}</button>
      </div>
    </div>

    <div v-else-if="nothing" class="note">
      <h2>{{ t("none.title") }}</h2>
      <p>{{ t("none.hint") }}</p>
      <div class="acts">
        <button v-if="looser" type="button" class="btn" @click="relax(looser)">{{ t("none.roll", { p: looser }) }}</button>
        <button v-if="weak" type="button" class="btn drop" @click="drop">{{ t("none.drop", { mod: weak.text }) }}</button>
      </div>
    </div>

    <div v-else-if="listings.length" class="list" :class="{ dim: stale }" @mouseleave="emit('hover', null)">
      <div v-for="l in listings" :key="l.id" class="item" :class="{ hot: l.id === props.hot, bait: verdict?.bait.has(l.id) }"
        :title="verdict?.bait.has(l.id) ? t('row.bait') : undefined" @mouseenter="emit('hover', l.id)">
        <Orb :currency="l.currency" />
        <span class="amount"><b>{{ formatAmount(l.amount) }}</b> {{ shortCurrency(l.currency) }}</span>
        <span class="other">{{ inOther(l) }}</span>
        <span class="count" :title="l.count > 1 ? t('row.count', { n: l.count }) : undefined">{{ l.count > 1 ? `×${l.count}` : "" }}</span>
        <span v-if="l.mine" class="mine">{{ t("row.mine") }}</span>
        <span class="gap" />
        <span v-if="isBulk" class="extra">{{ t("col.stock") }} {{ l.stock }}</span>
        <template v-else>
          <span v-if="isBase && l.quality" class="extra">{{ l.quality.replace("+", "Q") }}</span>
          <span v-if="l.itemLevel && check!.active !== 'unique'" class="extra">ilvl {{ l.itemLevel }}</span>
        </template>
        <Icon v-if="l.instant" name="bolt" :size="12" class="instant"><title>{{ t("row.instant") }}</title></Icon>
        <i v-else class="status" :class="l.status" />
        <span class="age">{{ l.age }}</span>
      </div>
    </div>
    <div v-else-if="busy" class="list ghost"><i v-for="n in 8" :key="n" :style="{ opacity: 1 - n / 9 }" /></div>
  </section>
</template>
<style scoped>
.market {
  border-top: 1px solid var(--line);
  background: var(--sunk);
  min-height: 14rem;
  flex: 1;
}
.bar {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: var(--sunk);
}
.go {
  min-width: 6rem;
  text-align: center;
}
select.btn {
  min-width: 0;
  max-width: 11rem;
}
select option {
  background: var(--panel);
}
.budget {
  width: 2.5rem;
  height: 4px;
  border-radius: 2px;
  background: var(--line);
}
.budget i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: var(--mint);
  transition: width 0.3s;
}
.budget i.low {
  background: var(--rust);
}
.open {
  margin-left: auto;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 0.375rem;
  height: 1.875rem;
  color: var(--soft);
}
.open:hover {
  color: var(--text);
}
.note {
  padding: 0.25rem 1rem 1rem;
}
.note h2 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}
.note p {
  margin: 0.25rem 0 0.75rem;
  color: var(--soft);
  text-wrap: pretty;
}
.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.drop {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
.list {
  padding-bottom: 0.5rem;
  transition: opacity 0.2s;
}
.list.dim {
  opacity: 0.45;
}
.item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  height: 1.625rem;
  padding: 0 1rem;
  color: var(--soft);
}
.item.hot {
  background: var(--raised);
}
.amount {
  min-width: 4.5rem;
  color: var(--soft);
}
.amount b {
  font-weight: 650;
  color: var(--text);
}
.other {
  color: var(--faint);
}
.count {
  color: var(--faint);
}
.mine {
  color: var(--mint);
}
.gap {
  flex: 1;
}
.instant {
  color: var(--mint);
}
.status {
  width: 0.375rem;
  height: 0.375rem;
  margin: 0 3px;
  border-radius: 50%;
  background: var(--line);
}
.status.online {
  background: var(--mint);
}
.status.afk {
  background: var(--chaos);
}
.age {
  min-width: 5rem;
  text-align: right;
}
.bait .amount b,
.bait .amount {
  color: var(--faint);
  text-decoration: line-through;
}
.ghost i {
  display: block;
  height: 0.5rem;
  margin: 0.5625rem 1rem 1.125rem;
  border-radius: 3px;
  background: var(--raised);
}
</style>
