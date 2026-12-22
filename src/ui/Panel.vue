<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { bridge } from "../shims/bridge";
import { check, listings, selectTab } from "../state/check";
import { divInEx, loadRates, ratesState } from "../shims/Prices";
import { formatAmount } from "../logic/money";
import { settings } from "../state/settings";
import { t } from "../i18n";
import Filters from "./Filters.vue";
import Flyout from "./Flyout.vue";
import Home from "./Home.vue";
import Icon from "./Icon.vue";
import Listings from "./Listings.vue";
import ModList from "./ModList.vue";
import NamePlate from "./NamePlate.vue";
import SettingsView from "./SettingsView.vue";
import Verdict from "./Verdict.vue";

const view = defineModel<"item" | "home" | "settings">("view", { required: true });
const props = defineProps<{ side: "left" | "right"; width: number }>();

const hot = ref<string | null>(null);
const hotListing = computed(() => listings.value.find((l) => l.id === hot.value && l.item));
watch(check, () => (hot.value = null));

function back() {
  view.value = view.value === "settings" && check.value ? "item" : "home";
}
</script>
<template>
  <div class="dock" :class="side">
    <div class="panel" :style="{ width: `${width}px` }">
      <nav>
        <button v-if="view !== 'home'" type="button" :title="t('nav.back')" :aria-label="t('nav.back')" @click="back"><Icon name="back" /></button>
        <span class="league">{{ settings.leagueId ?? "Loupe" }}</span>
        <span v-if="divInEx" class="rate">{{ t("rate", { n: formatAmount(divInEx) }) }}</span>
        <button v-else-if="ratesState === 'failed'" type="button" class="link rate" @click="loadRates(true)">{{ t("rate.failed") }}</button>
        <button type="button" class="end" :title="t('nav.settings')" :aria-label="t('nav.settings')"
          @click="view = view === 'settings' ? (check ? 'item' : 'home') : 'settings'"><Icon name="gear" /></button>
        <button type="button" :title="t('nav.close')" :aria-label="t('nav.close')" @click="bridge().focusGame()"><Icon name="close" /></button>
      </nav>

      <SettingsView v-if="view === 'settings'" />
      <Home v-else-if="view === 'home' || !check" @open="view = 'item'" />
      <template v-else>
        <NamePlate />
        <Verdict :hot="hot" :width="width" @hover="hot = $event" />
        <div class="body">
          <div v-if="check.tabs.length > 1" class="tabs" role="tablist">
            <button v-for="x in check.tabs" :key="x.id" type="button" role="tab" :aria-selected="x.id === check.active"
              :class="{ on: x.id === check.active }" @click="selectTab(x.id)">{{ t(`tab.${x.id}`) }}</button>
          </div>
          <Filters :key="check.raw + check.active" />
          <ModList :key="check.raw + check.active" />
          <Listings :hot="hot" @hover="hot = $event" @settings="view = 'settings'" />
        </div>
      </template>
    </div>
    <Flyout v-if="view === 'item' && hotListing" class="flyout" :listing="hotListing" />
  </div>
</template>
<style scoped>
.dock {
  position: absolute;
  inset: 0;
}
.panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--panel);
  box-shadow: 0 0 24px rgb(0 0 0 / 0.55);
  pointer-events: auto;
  overflow: hidden;
}
nav {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  height: 2.25rem;
  flex: none;
  padding: 0 0.5rem 0 1rem;
  color: var(--soft);
}
nav button:not(.link) {
  width: 1.75rem;
  height: 1.75rem;
  display: grid;
  place-items: center;
  border-radius: 4px;
}
nav button:not(.link):hover {
  background: var(--raised);
  color: var(--text);
}
nav button:first-child {
  margin-left: -0.5rem;
  margin-right: -0.375rem;
}
nav button:last-child {
  margin-left: -0.5rem;
}
.league {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rate {
  color: var(--faint);
  white-space: nowrap;
}
.end {
  margin-left: auto;
}
.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}
.body > * {
  flex-shrink: 0;
}
.tabs {
  display: flex;
  gap: 1.25rem;
  padding: 0.25rem 1rem 0;
  border-bottom: 1px solid var(--line);
  background: var(--sunk);
}
.tabs button {
  padding: 0.375rem 0 0.4375rem;
  color: var(--soft);
  font-size: 0.875rem;
  box-shadow: inset 0 0 0 transparent;
  transition: box-shadow 0.15s, color 0.12s;
}
.tabs button:hover {
  color: var(--text);
}
.tabs button.on {
  color: var(--text);
  box-shadow: inset 0 -2px 0 var(--mint);
}
/* nằm ngoài luồng bố cục để panel không xê dịch khi hiện ra */
.flyout {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  pointer-events: none;
}
.right .flyout {
  right: calc(100% + 0.5rem);
}
.left .flyout {
  left: calc(100% + 0.5rem);
}
</style>
