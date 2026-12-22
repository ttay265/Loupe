<script setup lang="ts">
import { computed } from "vue";
import { bridge } from "../shims/bridge";
import { check, listings, ninja, search, stale, verdict } from "../state/check";
import { rates } from "../shims/Prices";
import { formatAmount, formatMoney, humanMoney } from "../logic/money";
import { settings } from "../state/settings";
import { t } from "../i18n";
import PriceStrip from "./PriceStrip.vue";

defineProps<{ hot: string | null; width: number }>();
defineEmits<{ hover: [string | null] }>();

const say = (ex: number) => formatMoney(humanMoney(ex, rates.value, settings.coreCurrency));
const price = computed(() => {
  const v = verdict.value;
  return v && humanMoney(v.fair, rates.value, settings.coreCurrency);
});
/** Giá theo ex kèm theo khi con số chính nói bằng divine. */
const also = computed(() =>
  price.value?.unit === "div" ? `${formatAmount(verdict.value!.fair)} ex` : "",
);
const advice = computed(() => {
  const v = verdict.value;
  if (!v) return "";
  const [low, high] = [say(v.low), say(v.high)];
  return low === high ? t("verdict.flat") : t("verdict.fast", { low, high });
});
const basis = computed(() => {
  const v = verdict.value;
  if (!v) return "";
  const text = t(`verdict.${v.confidence}`, { n: v.used });
  return v.bait.size ? `${text} ${t("verdict.bait", { n: v.bait.size })}` : text;
});
const ninjaText = computed(() => {
  const n = ninja.value;
  if (!n) return "";
  return n.listings
    ? t("verdict.ninjaCount", { price: say(n.ex), n: n.listings })
    : t("verdict.ninja", { price: say(n.ex) });
});
const settled = computed(() => search.phase === "done" && !stale.value);
</script>
<template>
  <section class="verdict" :key="check!.raw">
    <div class="line">
      <p v-if="price" class="price num" :class="{ dim: stale }">
        {{ formatAmount(price.amount) }}<small>{{ price.unit }}</small>
        <span v-if="also">{{ also }}</span>
      </p>
      <p v-else class="price num empty">
        {{ settled && !listings.length ? "–" : search.phase === "failed" ? "–" : "…" }}
      </p>
      <div class="say">
        <template v-if="price">
          <p>{{ advice }}</p>
          <p class="basis" :class="verdict!.confidence">{{ basis }}</p>
        </template>
        <p v-else-if="settled && listings.length" class="basis">{{ t("verdict.none") }}</p>
        <button v-if="ninjaText" type="button" class="link" @click="bridge().openExternal(ninja!.url)">
          {{ ninjaText }}
        </button>
      </div>
    </div>
    <PriceStrip :hot="hot" :width="width" @hover="$emit('hover', $event)" />
  </section>
</template>
<style scoped>
.verdict {
  padding-top: 0.25rem;
  background: linear-gradient(var(--panel), var(--sunk) 65%);
}
.line {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0 1rem;
  min-height: 4.25rem;
}
.price {
  margin: 0;
  flex: none;
  min-width: 6.5rem;
  font-weight: 600;
  font-size: 3rem;
  line-height: 1;
  font-variant-numeric: lining-nums proportional-nums;
  color: var(--brass);
  transition: opacity 0.2s;
}
.price small {
  font-size: 1.375rem;
  margin-left: 0.25rem;
}
.price span {
  display: block;
  font: 500 0.8125rem/1.2 "Archivo Variable", sans-serif;
  color: var(--soft);
}
.price.dim {
  opacity: 0.45;
}
.price.empty {
  color: var(--faint);
}
.say p {
  margin: 0;
}
.say {
  text-wrap: pretty;
}
.basis {
  color: var(--soft);
}
.basis.low {
  color: var(--warn);
}
</style>
