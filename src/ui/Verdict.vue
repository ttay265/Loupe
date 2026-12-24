<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { bridge } from "../shims/bridge";
import { asking, listings, market, ninja, pricing, search, stale, verdict } from "../state/check";
import { rates } from "../shims/Prices";
import { isThin } from "../logic/exchange";
import { formatAmount, formatMoney, humanMoney, smallUnit } from "../logic/money";
import { calm, settings } from "../state/settings";
import { t } from "../i18n";
import Orb from "./Orb.vue";
import PriceStrip from "./PriceStrip.vue";
import Trouble from "./Trouble.vue";

defineProps<{ hot: string[]; width: number; unit: number }>();
defineEmits<{ hover: [string[]]; settings: [] }>();

const say = (ex: number) => formatMoney(humanMoney(ex, rates.value, settings.coreCurrency));
/** Con số chính: giá Currency Exchange nếu có, không thì ước tính từ web trade. */
const main = computed(() => market.value?.ex ?? asking.value);
const price = computed(() =>
  main.value === undefined ? null : humanMoney(main.value, rates.value, settings.coreCurrency),
);
/** Giá theo ex hoặc chaos kèm theo khi con số chính nói bằng divine. */
const also = computed(() => {
  if (price.value?.unit !== "div") return "";
  const small = smallUnit(rates.value, settings.coreCurrency);
  return formatMoney({ amount: main.value! / small.ex, unit: small.unit });
});
const advice = computed(() => {
  const v = verdict.value;
  if (!v) return "";
  const [low, high] = [say(v.low), say(v.high)];
  if (low === high || v.high < v.low * 1.07) return t("verdict.flat");
  return settings.mainPrice === "low" ? t("verdict.lowest", { high }) : t("verdict.fast", { low, high });
});
const basis = computed(() => {
  const v = verdict.value;
  if (!v) return "";
  const out = [t(`verdict.${v.confidence}`, { n: v.used })];
  if (v.bait.size) out.push(t("verdict.bait", { n: v.bait.size }));
  if (v.next) out.push(t("verdict.next", { n: v.next.count, price: say(v.next.ex) }));
  return out.join(" ");
});
const ninjaText = computed(() => {
  const n = ninja.value;
  if (!n || market.value) return "";
  return n.listings
    ? t("verdict.ninjaCount", { price: say(n.ex), n: n.listings })
    : t("verdict.ninja", { price: say(n.ex) });
});
const trend = computed(() => {
  const change = market.value?.change;
  if (change === undefined) return "";
  const p = formatAmount(Math.round(Math.abs(change)));
  return p === "0" ? t("market.flat") : t(change > 0 ? "market.up" : "market.down", { p });
});
const trades = computed(() => {
  const m = market.value;
  if (m?.volume === undefined) return "";
  return t("market.volume", { value: say(m.volume), n: formatAmount(Math.max(1, Math.round(m.units!))) });
});
const thin = computed(() => isThin(market.value?.units));
/** Người dùng tự tìm thêm trên web trade: chỉ là thông tin phụ. */
const web = computed(() => {
  if (!market.value || !settled.value) return "";
  const v = verdict.value;
  if (v) return t(settings.mainPrice === "low" ? "market.webLow" : "market.web", { price: say(asking.value!), n: v.used });
  return listings.value.length ? "" : t("market.webNone");
});
const working = computed(
  () => pricing.value || search.phase === "searching" || search.phase === "waiting",
);
const settled = computed(() => search.phase === "done" && !stale.value);
const failed = computed(() => search.phase === "failed" && !pricing.value);
const stuck = computed(
  () => !market.value && !pricing.value && (failed.value || (settled.value && !listings.value.length)),
);
/** Có giá Currency Exchange rồi thì thước giá chỉ hiện khi đang xem web trade. */
const strip = computed(() => {
  if (stuck.value) return false;
  if (!market.value && !pricing.value) return true;
  return listings.value.length > 0 || search.phase === "searching" || search.phase === "waiting";
});

/** Đọc cho trình đọc màn hình một lần khi có kết quả, thay vì đọc con số đang chạy. */
const spoken = computed(() => {
  if (working.value) return t(search.phase === "waiting" ? "search.wait" : "verdict.looking", { s: search.countdown });
  const problem = failed.value ? t(`problem.${search.problem!.kind}`) : "";
  if (problem && !market.value) return problem;
  if (stuck.value) return t("none.title");
  if (!price.value || (stale.value && !market.value)) return "";
  const amount = `${formatAmount(price.value.amount)} ${price.value.unit}.`;
  if (market.value)
    return [`${t("market.title")}: ${amount}`, trades.value, thin.value && t("market.thin"), trend.value, web.value, problem]
      .filter(Boolean).join(" ");
  return [amount, advice.value, basis.value].join(" ");
});

// Con số trượt từ giá cũ sang giá mới thay vì nhảy.
const shown = ref(price.value?.amount ?? 0);
let raf = 0;
watch(price, (to, was) => {
  cancelAnimationFrame(raf);
  if (!to) return;
  const from = was && was.unit === to.unit ? shown.value : to.amount * 0.6;
  if (calm()) return void (shown.value = to.amount);
  const t0 = performance.now();
  const run = (now: number) => {
    const p = Math.min(1, (now - t0) / 420);
    shown.value = from + (to.amount - from) * (1 - (1 - p) ** 3);
    if (p < 1) raf = requestAnimationFrame(run);
    else shown.value = to.amount;
  };
  raf = requestAnimationFrame(run);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>
<template>
  <section class="verdict" :aria-label="t('col.price')">
    <p class="sr" role="status">{{ spoken }}</p>
    <Trouble v-if="stuck" @settings="$emit('settings')" />
    <div v-if="!stuck || ninjaText" class="line" :class="{ alone: stuck }">
      <Transition v-if="!stuck" name="swap" mode="out-in" type="transition">
        <div v-if="price" class="price num" :class="{ dim: stale && !market }">
          <Orb :currency="price.unit" class="coin" />
          <p><b>{{ formatAmount(shown) }}</b><small>{{ price.unit }}</small><span v-if="also">{{ also }}</span></p>
        </div>
        <p v-else-if="working" class="price num wait">{{ t("verdict.looking") }}</p>
        <p v-else-if="search.phase === 'idle'" class="price num wait still">{{ t("verdict.idle") }}</p>
        <p v-else class="price num wait still">{{ t("verdict.unknown") }}</p>
      </Transition>
      <Transition name="swap">
        <div v-if="price || ninjaText || (settled && listings.length)" class="say" :class="{ dim: stale && !market }">
          <template v-if="market">
            <p>{{ t("market.title") }}</p>
            <p v-if="trades" class="basis">{{ trades }}</p>
            <p v-if="thin" class="basis low">{{ t("market.thin") }}</p>
            <p v-if="trend" class="basis">{{ trend }}</p>
            <p v-if="web" class="basis">{{ web }}</p>
            <button type="button" class="link" @click="bridge().openExternal(market.url)">{{ t("market.link") }}</button>
          </template>
          <template v-else-if="price">
            <p>{{ advice }}</p>
            <p class="basis" :class="verdict!.confidence">{{ basis }}</p>
          </template>
          <p v-else-if="settled && listings.length" class="basis">{{ t("verdict.none") }}</p>
          <button v-if="ninjaText" type="button" class="link" @click="bridge().openExternal(ninja!.url)">{{ ninjaText }}</button>
        </div>
      </Transition>
    </div>
    <Trouble v-if="market && failed" @settings="$emit('settings')" />
    <PriceStrip v-if="strip" :hot="hot" :width="width" :unit="unit" :label="t('strip.label', { n: listings.length })" @hover="$emit('hover', $event)" />
  </section>
</template>
<style scoped>
.verdict {
  padding: 0.75rem 0 0.5rem;
}
.line {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  padding: 0 1.25rem;
  min-height: calc(5.6 * var(--fs));
  padding-bottom: 0.375rem;
}
.line.alone {
  min-height: 0;
}
.price {
  margin: 0;
  flex: none;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
  line-height: 1;
  transition: opacity 0.25s;
}
.price p {
  margin: 0;
}
.price b {
  font-size: calc(3.5 * var(--fs));
  font-weight: 600;
  font-variant-numeric: lining-nums proportional-nums;
  background: linear-gradient(
    170deg,
    color-mix(in srgb, var(--brass) 45%, white) 15%,
    var(--brass) 48%,
    color-mix(in srgb, var(--brass) 72%, black) 90%
  );
  background-clip: text;
  color: transparent;
}
.price small {
  font-size: calc(1.5 * var(--fs));
  margin-left: 0.3rem;
  color: var(--brass);
}
.price span {
  display: block;
  margin-top: 0.125rem;
  font: 500 calc(0.875 * var(--fs)) / 1.2 var(--f-body);
  color: var(--soft);
}
.coin {
  font-size: calc(1.9 * var(--fs));
  filter: drop-shadow(0 2px 5px rgb(0 0 0 / 0.45));
}
.wait {
  font-family: var(--f-title);
  font-size: calc(1.625 * var(--fs));
  color: var(--soft);
  animation: breathe 1.6s ease-in-out infinite alternate;
}
.wait.still {
  animation: none;
}
@keyframes breathe {
  from {
    opacity: 0.55;
  }
}
.dim {
  opacity: 0.45;
}
.say {
  transition: opacity 0.25s;
  text-wrap: pretty;
}
.say p {
  margin: 0 0 0.125rem;
}
.basis {
  color: var(--soft);
}
.basis.low {
  color: var(--warn);
}
.swap-enter-active,
.swap-leave-active {
  transition: opacity 0.16s;
}
.swap-enter-from,
.swap-leave-to {
  opacity: 0;
}
</style>
