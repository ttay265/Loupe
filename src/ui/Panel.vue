<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { bridge } from "../shims/bridge";
import { check, listings, selectTab } from "../state/check";
import { divInEx, loadRates, rates, ratesState } from "../shims/Prices";
import { formatMoney, smallUnit } from "../logic/money";
import { settings, viewport } from "../state/settings";
import { t } from "../i18n";
import Filters from "./Filters.vue";
import Flyout from "./Flyout.vue";
import Home from "./Home.vue";
import Icon from "./Icon.vue";
import KbView from "./KbView.vue";
import Listings from "./Listings.vue";
import ModList from "./ModList.vue";
import NamePlate from "./NamePlate.vue";
import SettingsView from "./SettingsView.vue";
import Verdict from "./Verdict.vue";
import { arrows } from "./arrows";
import { toneOf } from "./tone";
import Tune from "./Tune.vue";

/** 1 div đổi được bao nhiêu ex hoặc chaos, theo cài đặt. */
const rate = computed(() => {
  if (!divInEx.value) return "";
  const { unit, ex } = smallUnit(rates.value, settings.coreCurrency);
  return formatMoney({ amount: divInEx.value / ex, unit });
});
const other = computed(() => (settings.coreCurrency === "chaos" ? "exalted" : "chaos"));
const swapHint = computed(() => t("rate.swap", { unit: other.value === "chaos" ? "Chaos" : "Exalted" }));

const view = defineModel<"item" | "home" | "settings" | "kb">("view", { required: true });
const props = defineProps<{
  side: "left" | "right";
  width: number;
  unit: number;
  /** Con trỏ đang ở đâu theo chiều dọc: panel mở ngang tầm đó cho đỡ phải với. */
  anchor: number;
  interactive: boolean;
}>();
const emit = defineEmits<{ placed: [{ top: number; height: number }] }>();

const hot = ref<string[]>([]);
const hotListing = computed(() =>
  hot.value.length === 1
    ? listings.value.find((l) => l.id === hot.value[0] && l.item)
    : undefined,
);
watch(check, () => (hot.value = []));

const card = ref<HTMLElement>();
const top = ref(0);
const settled = ref(false);
function place() {
  const el = card.value;
  if (!el) return;
  const gap = props.unit * 0.75;
  const height = el.offsetHeight;
  const lowest = viewport.value.h - gap - height;
  top.value = Math.round(Math.max(gap, Math.min(lowest, props.anchor - props.unit * 12)));
  emit("placed", { top: top.value, height });
}
const watcher = new ResizeObserver(place);
onMounted(() => {
  watcher.observe(card.value!);
  place();
  requestAnimationFrame(() => (settled.value = true));
});
onBeforeUnmount(() => watcher.disconnect());
watch([() => props.anchor, check, viewport], () => void nextTick(place));

function back() {
  view.value = view.value !== "item" && check.value ? "item" : "home";
}
/** Mở bằng phím, hoặc đổi trang: Tab kế tiếp phải vào ngay đầu panel. */
watch(
  [() => props.interactive, view],
  () => props.interactive && void nextTick(() => card.value?.focus({ preventScroll: true })),
  { immediate: true },
);
const inner = computed(() => props.width - 2);
</script>
<template>
  <div class="dock" :class="side">
    <div ref="card" class="card cased" role="dialog" aria-label="Loupe" tabindex="-1" :class="{ settled }"
      :style="{ translate: `0 ${top}px`, '--tone': toneOf(view === 'item' ? check?.item : undefined) }">
      <nav>
        <button v-if="view !== 'home'" type="button" :title="t('nav.back')" :aria-label="t('nav.back')" @click="back"><Icon name="back" :size="18" /></button>
        <span class="league">{{ settings.leagueId ?? "Loupe" }}</span>
        <button v-if="rate" type="button" class="link rate" :title="swapHint" :aria-label="`${t('rate', { price: rate })}. ${swapHint}`"
          @click="settings.coreCurrency = other">{{ t("rate", { price: rate }) }}</button>
        <button v-else-if="ratesState === 'failed'" type="button" class="link rate" @click="loadRates(true)">{{ t("rate.failed") }}</button>
        <button type="button" class="end" :title="t('nav.kb')" :aria-label="t('nav.kb')"
          @click="view = view === 'kb' ? (check ? 'item' : 'home') : 'kb'"><Icon name="book" :size="18" /></button>
        <button type="button" class="next" :title="t('nav.settings')" :aria-label="t('nav.settings')"
          @click="view = view === 'settings' ? (check ? 'item' : 'home') : 'settings'"><Icon name="gear" :size="18" /></button>
        <button type="button" :title="t('nav.close')" :aria-label="t('nav.close')" @click="bridge().focusGame()"><Icon name="close" :size="18" /></button>
      </nav>

      <SettingsView v-if="view === 'settings'" />
      <KbView v-else-if="view === 'kb'" />
      <Home v-else-if="view === 'home' || !check" @open="view = 'item'" />
      <template v-else>
        <NamePlate />
        <Verdict :hot="hot" :width="inner" :unit="unit" @hover="hot = $event" @settings="view = 'settings'" />
        <div class="body">
          <div v-if="check.tabs.length > 1" class="tabs">
            <div class="set" role="tablist" @keydown="arrows($event, 'button')"><button v-for="x in check.tabs" :key="x.id" type="button" role="tab" :aria-selected="x.id === check.active" :tabindex="x.id === check.active ? 0 : -1"
              :class="{ on: x.id === check.active }" @click="selectTab(x.id)">{{ t(`tab.${x.id}`) }}</button></div>
            <Tune v-if="check.active === 'mods'" />
          </div>
          <div v-else class="edge" />
          <Filters :key="check.raw + check.active" />
          <ModList :key="check.raw + check.active" />
          <Listings :hot="hot" @hover="hot = $event" />
        </div>
        <p v-if="!interactive && settings.peekKey" class="hint">{{ t("peek.hint", { key: settings.peekMod }) }}</p>
      </template>
    </div>
    <Transition name="fly">
      <Flyout v-if="view === 'item' && hotListing" class="flyout" :listing="hotListing" :unit="unit" />
    </Transition>
  </div>
</template>
<style scoped>
.dock {
  position: absolute;
  inset: 0;
}
.card {
  position: absolute;
  inset: 0 0 auto;
  max-height: calc(100% - 1.5rem);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  pointer-events: auto;
  background: radial-gradient(130% 15rem at 12% 0, color-mix(in srgb, var(--tone) 17%, transparent), transparent 75%),
    var(--panel);
}
.card:focus {
  outline: none;
}
.card.settled {
  transition: translate 0.28s var(--ease);
}
nav {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  height: 2.75rem;
  flex: none;
  padding: 0.25rem 0.875rem 0 1.25rem;
  color: var(--soft);
}
nav button:not(.link) {
  width: 2rem;
  height: 2rem;
  display: grid;
  place-items: center;
  border-radius: 5px;
  transition: background-color 0.14s, color 0.14s;
}
nav button:not(.link):hover {
  background: color-mix(in srgb, var(--text) 9%, transparent);
  color: var(--text);
}
nav button:first-child {
  margin-left: -0.5rem;
  margin-right: -0.5rem;
}
nav button.next,
nav button:last-child {
  margin-left: -0.625rem;
}
.league {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rate {
  color: var(--soft);
  white-space: nowrap;
}
.end {
  margin-left: auto;
}
.body {
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  mask-image: linear-gradient(black calc(100% - 1.25rem), transparent);
}
.body > * {
  flex-shrink: 0;
}
.edge {
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--line) 12%, var(--line) 88%, transparent);
}
.set {
  display: flex;
  gap: 1.5rem;
}
.tabs {
  display: flex;
  gap: 1.5rem;
  align-items: baseline;
  padding: 0 1.25rem;
  border-bottom: 1px solid var(--line);
}
.tabs button[role] {
  position: relative;
  padding: 0.375rem 0 0.5625rem;
  font: 500 calc(1.25 * var(--fs)) / 1.2 var(--f-title);
  color: var(--soft);
  white-space: nowrap;
  transition: color 0.14s;
}
.tabs button[role]:focus-visible {
  outline-offset: -2px;
}
.tabs button[role]::after {
  content: "";
  position: absolute;
  inset: auto 0 -1px;
  height: 2px;
  background: var(--mint);
  scale: 0 1;
  transition: scale 0.22s var(--ease);
}
.tabs button[role]:hover,
.tabs button.on {
  color: var(--text);
}
.tabs button.on::after {
  scale: 1;
}
.hint {
  margin: 0;
  padding: 0.5rem 1.25rem 0.75rem;
  flex: none;
  text-align: center;
  color: var(--faint);
  background: color-mix(in srgb, var(--sunk) 55%, var(--panel));
}
/* nằm ngoài luồng bố cục để panel không xê dịch khi hiện ra */
.flyout {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  pointer-events: none;
}
.right .flyout {
  right: calc(100% + 0.625rem);
}
.left .flyout {
  left: calc(100% + 0.625rem);
}
.fly-enter-active {
  transition: opacity 0.12s;
}
.fly-enter-from {
  opacity: 0;
}
</style>
