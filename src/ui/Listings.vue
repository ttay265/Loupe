<script setup lang="ts">
import { computed } from "vue";
import { bridge } from "../shims/bridge";
import {
  budget, check, dirty, isBulk, listings, market, pricing, run, search, stale, tradeUrl, verdict,
  type Listing,
} from "../state/check";
import { rates } from "../shims/Prices";
import { formatAmount, formatMoney, humanMoney, shortCurrency } from "../logic/money";
import { settings } from "../state/settings";
import type { ListingType } from "@shared/bridge";
import { t } from "../i18n";
import { arrows } from "./arrows";
import Icon from "./Icon.vue";
import Orb from "./Orb.vue";

const props = defineProps<{ hot: string[] }>();
const emit = defineEmits<{ hover: [string[]] }>();

const busy = computed(() => search.phase === "searching");
const isBase = computed(() => check.value!.active === "base");
const types: ListingType[] = ["securable", "available", "online", "any"];

const label = computed(() => {
  if (search.phase === "waiting") return t("search.wait", { s: search.countdown });
  if (busy.value) return t("search.busy");
  return t(search.phase === "idle" ? "search.go" : "search.again");
});
/** Quy ra ex/div khi người bán treo bằng loại currency khác. */
function inOther(l: Listing) {
  if (l.ex === undefined) return "";
  const m = humanMoney(l.ex, rates.value, settings.coreCurrency);
  return m.unit === shortCurrency(l.currency) ? "" : `≈ ${formatMoney(m)}`;
}
/** Hàng giống hệt nhau thì gom theo mức giá, như sổ lệnh. */
const levels = computed(() => {
  const out = new Map<string, { key: string; first: Listing; ids: string[]; stock: number }>();
  for (const l of listings.value) {
    const key = `${l.currency}:${formatAmount(l.amount)}`;
    const at = out.get(key);
    if (at) {
      at.ids.push(l.id);
      at.stock += l.stock ?? 0;
    } else out.set(key, { key, first: l, ids: [l.id], stock: l.stock ?? 0 });
  }
  return [...out.values()];
});
const isHot = (ids: string[]) => ids.some((id) => props.hot.includes(id));
/** Trình đọc màn hình đọc cả dòng thành một câu, thay vì từng ô rời. */
const line = (l: Listing, extra: string[]) =>
  [
    `${formatAmount(l.amount)} ${shortCurrency(l.currency)}`, inOther(l), ...extra,
    isBait(l.id) && t("row.bait"),
  ].filter(Boolean).join(", ");
const where = (l: Listing) => t(l.instant ? "row.instant" : `status.${l.status}`);
const isBait = (id: string) => Boolean(verdict.value?.bait.has(id));
</script>
<template>
  <section class="market">
    <div class="bar">
      <button type="button" class="btn go" :class="{ main: dirty || (search.phase === 'idle' && !market && !pricing) }" :disabled="busy" @click="run()">
        {{ label }}
      </button>
      <select v-if="!isBulk" v-model="settings.listing" class="btn" :aria-label="t('set.listing')" :title="t('set.listing')">
        <option v-for="x in types" :key="x" :value="x">{{ t(`listing.${x}`) }}</option>
      </select>
      <span v-if="budget < 0.6" class="budget" role="meter" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(budget * 100)" :aria-label="t('budget.label')" :title="t('budget', { p: Math.round(budget * 100) })">
        <i :style="{ width: `${budget * 100}%` }" :class="{ low: budget < 0.35 }" />
      </span>
      <button type="button" class="open" :title="t('search.open')" @click="bridge().openExternal(tradeUrl)">
        <span v-if="search.phase === 'done' && search.total">{{ t("search.matched", { n: search.inexact ? `${search.total}+` : search.total }) }}</span>
        <Icon name="out" />
      </button>
    </div>

    <div v-if="listings.length && isBulk" class="list book" role="list" :class="{ dim: stale }"
      @mouseleave="emit('hover', [])" @focusout="emit('hover', [])" @keydown="arrows($event, '.item', false)">
      <div class="head" aria-hidden="true"><span>{{ t("col.price") }}</span><span>{{ t("col.worth") }}</span><span>{{ t("col.sellers") }}</span><span>{{ t("col.stock") }}</span></div>
      <div v-for="(l, i) in levels" :key="l.key" class="item" role="listitem" :tabindex="i ? -1 : 0"
        :aria-label="line(l.first, [t('row.sellers', { n: l.ids.length }), `${t('col.stock')} ${l.stock}`])" @focus="emit('hover', l.ids)" :style="{ '--i': i }"
        :class="{ hot: isHot(l.ids), bait: isBait(l.ids[0]) }" :title="isBait(l.ids[0]) ? t('row.bait') : undefined"
        @mouseenter="emit('hover', l.ids)">
        <span class="amount"><Orb :currency="l.first.currency" /><b>{{ formatAmount(l.first.amount) }}</b> {{ shortCurrency(l.first.currency) }}</span>
        <span class="other">{{ inOther(l.first) }}</span>
        <span>{{ l.ids.length }}</span>
        <span>{{ l.stock }}</span>
      </div>
    </div>

    <div v-else-if="listings.length" class="list" role="list" :class="{ dim: stale }"
      @mouseleave="emit('hover', [])" @focusout="emit('hover', [])" @keydown="arrows($event, '.item', false)">
      <div v-for="(l, i) in listings" :key="l.id" class="item" role="listitem" :tabindex="i ? -1 : 0"
        :aria-label="line(l, [where(l), l.age])" :aria-describedby="hot[0] === l.id ? 'flyout' : undefined" @focus="emit('hover', [l.id])" :style="{ '--i': i }"
        :class="{ hot: isHot([l.id]), bait: isBait(l.id) }" :title="isBait(l.id) ? t('row.bait') : undefined"
        @mouseenter="emit('hover', [l.id])">
        <span class="amount"><Orb :currency="l.currency" /><b>{{ formatAmount(l.amount) }}</b> {{ shortCurrency(l.currency) }}</span>
        <span class="other">{{ inOther(l) }}</span>
        <span v-if="l.count > 1" class="other" :title="t('row.count', { n: l.count })">×{{ l.count }}</span>
        <span v-if="l.mine" class="mine">{{ t("row.mine") }}</span>
        <span class="gap" />
        <span v-if="isBase && l.quality">{{ l.quality.replace("+", "Q") }}</span>
        <span v-if="l.itemLevel && check!.active !== 'unique'">ilvl {{ l.itemLevel }}</span>
        <span class="how" :title="where(l)"><Icon v-if="l.instant" name="bolt" :size="13" class="instant" /><i v-else class="status" :class="l.status" /></span>
        <span class="age">{{ l.age }}</span>
      </div>
    </div>

    <div v-else-if="busy || search.phase === 'waiting'" class="list ghost" aria-hidden="true">
      <div v-for="n in isBulk ? 4 : 10" :key="n" class="item" :style="{ '--n': n }"><i /><i /><i /></div>
    </div>
  </section>
</template>
<style scoped>
.market {
  border-top: 1px solid var(--line);
  background: linear-gradient(var(--sunk), color-mix(in srgb, var(--sunk) 55%, var(--panel)));
  flex: 1;
  padding-bottom: 1.25rem;
}
.bar {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.75rem 1.25rem 0.5rem;
  background: var(--sunk);
}
.go {
  min-width: calc(6.5 * var(--fs));
  text-align: center;
}
select.btn {
  min-width: 0;
  max-width: 12rem;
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
  display: flex;
  align-items: center;
  gap: 0.375rem;
  height: calc(2 * var(--fs));
  white-space: nowrap;
  color: var(--soft);
}
.open:hover {
  color: var(--text);
}
.list {
  transition: opacity 0.25s;
}
.list.dim {
  opacity: 0.4;
}
.item,
.head {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0 1.25rem;
  color: var(--soft);
}
.item {
  position: relative;
  height: calc(1.9375 * var(--fs));
  animation: settle 0.24s var(--ease) backwards;
  animation-delay: calc(min(var(--i, 0), 14) * 16ms);
}
@keyframes settle {
  from {
    opacity: 0;
    translate: 0 0.375rem;
  }
}
.item:focus-visible {
  outline-offset: -2px;
  scroll-margin: 4rem 0 2rem;
}
.item::before {
  content: "";
  position: absolute;
  inset: 0 0.625rem;
  border-radius: 5px;
  background: linear-gradient(90deg, color-mix(in srgb, var(--brass) 18%, transparent), transparent);
  opacity: 0;
  transition: opacity 0.12s;
}
.item.hot::before {
  opacity: 1;
}
.item > * {
  position: relative;
}
.amount {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-width: calc(5.5 * var(--fs));
}
.amount b {
  font-weight: 650;
  color: var(--text);
}
.other {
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
.how {
  display: grid;
  place-items: center;
  width: 0.875rem;
}
/* khác cả hình lẫn màu: online đặc, afk nửa vầng, offline rỗng */
.status {
  width: 0.5625rem;
  height: 0.5625rem;
  border-radius: 50%;
  border: 1.5px solid var(--edge);
}
.status.online {
  border-color: var(--mint);
  background: var(--mint);
}
.status.afk {
  border-color: var(--chaos);
  background: linear-gradient(90deg, var(--chaos) 50%, transparent 50%);
}
.age {
  min-width: calc(5.75 * var(--fs));
  text-align: right;
}
.bait .amount,
.bait .amount b {
  color: var(--faint);
  text-decoration: line-through;
}

.book .head,
.book .item {
  display: grid;
  grid-template-columns: 1.3fr 1.2fr 1fr 0.7fr;
}
.book .head {
  height: calc(1.5 * var(--fs));
  font-size: var(--small);
  color: var(--faint);
}
.book span:nth-child(n + 3) {
  text-align: right;
}

.ghost .item {
  justify-content: space-between;
  animation: wave 1.1s ease-in-out infinite alternate;
  animation-delay: calc(var(--n) * 90ms - 1.1s);
}
.ghost i {
  height: 0.5rem;
  border-radius: 0.25rem;
  background: var(--raised);
}
.ghost i:nth-child(1) {
  width: 18%;
}
.ghost i:nth-child(2) {
  width: 12%;
  margin-left: auto;
}
.ghost i:nth-child(3) {
  width: 16%;
}
@keyframes wave {
  from {
    opacity: 0.25;
  }
  to {
    opacity: 1;
  }
}
</style>
