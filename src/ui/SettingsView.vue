<script setup lang="ts">
import { computed } from "vue";
import upstream from "../../engine/UPSTREAM.json";
import { bridge } from "../shims/bridge";
import { leagueProblem, leagues, loadLeagues } from "../state/leagues";
import { settings } from "../state/settings";
import { THEMES, type ListingType } from "@shared/bridge";
import { t } from "../i18n";
import FontPicker from "./FontPicker.vue";
import { arrows } from "./arrows";
import HotkeyField from "./HotkeyField.vue";
import Seg from "./Seg.vue";

const listing: ListingType[] = ["securable", "available", "online", "any"];
const names = computed(() =>
  settings.leagueId && !leagues.value.includes(settings.leagueId)
    ? [settings.leagueId, ...leagues.value]
    : leagues.value,
);
const switches = [
  ["onOpen", "searchOnOpen"],
  ["live", "liveSearch"],
  ["ninja", "useNinja"],
  ["clipboard", "restoreClipboard"],
  ["mapTier", "mapTier"],
] as const;
const gpuAtStart = settings.gpu;
</script>
<template>
  <div class="settings">
    <h1>{{ t("set.title") }}</h1>

    <div class="themes" role="radiogroup" :aria-label="t('set.theme')" @keydown="arrows($event, 'button')">
      <button v-for="x in THEMES" :key="x" type="button" role="radio" :aria-checked="settings.theme === x" :tabindex="settings.theme === x ? 0 : -1"
        :data-theme="x" @click="settings.theme = x">
        <span class="dots"><i style="background: var(--brass)" /><i style="background: var(--mint)" /><i style="background: var(--rare)" /></span>
        {{ t(`theme.${x}`) }}
      </button>
    </div>

    <label class="row"><span>{{ t("set.text") }}</span>
      <span class="slide">
        <input v-model.number="settings.textScale" type="range" min="0.85" max="1.6" step="0.05" :aria-valuetext="`${Math.round(settings.textScale * 100)}%`" />
        <b>{{ Math.round(settings.textScale * 100) }}%</b>
      </span>
    </label>
    <div class="row"><span>{{ t("set.scale") }}</span>
      <Seg v-model="settings.scale" :label="t('set.scale')" :options="[0.85, 1, 1.15, 1.3].map((v) => ({ value: v, label: `${Math.round(v * 100)}%` }))" />
    </div>
    <FontPicker />
    <label class="row check"><input v-model="settings.calm" type="checkbox" />
      <span>{{ t("set.calm") }}<small>{{ t("set.calm.hint") }}</small></span>
    </label>

    <hr />
    <label class="row"><span>{{ t("set.league") }}</span>
      <select v-model="settings.leagueId" class="btn"><option v-for="l in names" :key="l" :value="l">{{ l }}</option></select>
    </label>
    <button v-if="leagueProblem" type="button" class="link warn" @click="loadLeagues">{{ t("set.leagueFailed") }}</button>
    <label class="row"><span>{{ t("set.listing") }}</span>
      <select v-model="settings.listing" class="btn"><option v-for="x in listing" :key="x" :value="x">{{ t(`listing.${x}`) }}</option></select>
    </label>
    <div class="row"><span>{{ t("set.core") }}</span>
      <Seg v-model="settings.coreCurrency" :label="t('set.core')" :options="[{ value: 'exalted', label: 'Exalted' }, { value: 'chaos', label: 'Chaos' }]" />
    </div>
    <div class="row"><span>{{ t("set.main") }}<small>{{ t("set.main.hint") }}</small></span>
      <Seg v-model="settings.mainPrice" :label="t('set.main')" :options="[{ value: 'fair', label: t('set.main.fair') }, { value: 'low', label: t('set.main.low') }]" />
    </div>
    <div class="row"><span>{{ t("set.tolerance") }}</span>
      <Seg v-model="settings.tolerance" :label="t('set.tolerance')" :options="[0, 5, 10, 20, 30].map((v) => ({ value: v, label: `${v}%` }))" />
    </div>

    <hr />
    <div class="row"><span>{{ t("set.peek") }}<small>{{ t("set.peek.hint") }}</small></span>
      <span class="combo">
        <Seg v-model="settings.peekMod" :label="t('set.peek')" :options="[{ value: 'Ctrl', label: 'Ctrl' }, { value: 'Alt', label: 'Alt' }]" />
        <HotkeyField v-model="settings.peekKey" :label="t('set.peek')" single clearable />
      </span>
    </div>
    <div class="row"><span>{{ t("set.lock") }}</span><HotkeyField v-model="settings.lockKey" :label="t('set.lock')" clearable /></div>
    <div class="row"><span>{{ t("set.overlay") }}</span>
      <HotkeyField :label="t('set.overlay')" :model-value="settings.overlayKey" @update:model-value="$event && (settings.overlayKey = $event)" />
    </div>
    <div class="row"><span>{{ t("set.hideout") }}<small>{{ t("set.hideout.hint") }}</small></span>
      <HotkeyField v-model="settings.hideoutKey" :label="t('set.hideout')" clearable />
    </div>

    <hr />
    <label v-for="[key, field] in switches" :key="key" class="row check">
      <input v-model="settings[field]" type="checkbox" /><span>{{ t(`set.${key}`) }}</span>
    </label>
    <label class="row check"><input v-model="settings.gpu" type="checkbox" />
      <span>{{ t("set.gpu") }}<small>{{ t("set.gpu.hint") }}</small></span>
      <button v-if="settings.gpu !== gpuAtStart" type="button" class="btn" @click="bridge().restart()">{{ t("set.restart") }}</button>
    </label>

    <hr />
    <div class="row"><span>{{ t("set.lang") }}</span>
      <Seg v-model="settings.uiLang" :label="t('set.lang')" :options="[{ value: 'vi', label: 'Tiếng Việt' }, { value: 'en', label: 'English' }]" />
    </div>
    <label class="row"><span>{{ t("set.account") }}<small>{{ t("set.account.hint") }}</small></span>
      <input v-model.lazy.trim="settings.accountName" class="field" spellcheck="false" />
    </label>
    <div class="row"><span>{{ t("set.login") }}<small>{{ t("set.login.hint") }}</small></span>
      <button type="button" class="btn" @click="bridge().login()">{{ t("action.login") }}</button>
    </div>

    <footer>
      <span>{{ t("set.data", { date: upstream.date }) }}</span>
      <button type="button" class="link" @click="bridge().quit()">{{ t("set.quit") }}</button>
    </footer>
  </div>
</template>
<style scoped>
.settings {
  padding: 0.25rem 1.25rem 1.25rem;
  overflow-y: auto;
  flex: 1;
}
h1 {
  margin: 0 0 0.625rem;
  font: 600 calc(1.5 * var(--fs)) / 1.2 var(--f-title);
}
.themes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}
.themes button {
  padding: 0.5rem 0.625rem;
  border-radius: 4px;
  background: var(--panel);
  color: var(--text);
  box-shadow: inset 0 0 0 1px var(--line);
}
/* theme thứ bảy nằm riêng một hàng */
.themes button:last-child {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.themes button:last-child .dots {
  margin: 0;
}
.themes button:hover {
  background: var(--raised);
}
.themes button[aria-checked="true"] {
  box-shadow: inset 0 0 0 2px var(--mint);
}
.dots {
  display: flex;
  gap: 0.25rem;
  margin-bottom: 0.375rem;
}
.dots i {
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 50%;
}
.settings :deep(.row) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: calc(2.5 * var(--fs));
}
.settings :deep(.row.check) {
  justify-content: flex-start;
  gap: 0.625rem;
  min-height: calc(2.0625 * var(--fs));
}
.check .btn {
  margin-left: auto;
}
.settings :deep(small) {
  display: block;
  font-size: 0.875em;
  color: var(--faint);
}
select.btn {
  max-width: 14rem;
}
.slide {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.slide input {
  width: 11rem;
  accent-color: var(--mint);
}
.slide b {
  font-weight: 600;
  min-width: calc(2.75 * var(--fs));
  text-align: right;
}
.combo {
  display: flex;
  gap: 0.375rem;
  align-items: center;
}
.settings :deep(input[type="checkbox"]) {
  accent-color: var(--mint);
  width: calc(1.125 * var(--fs));
  height: calc(1.125 * var(--fs));
  margin: 0;
  flex: none;
}
.field {
  width: 12rem;
  height: calc(2.125 * var(--fs));
  padding: 0 0.625rem;
  background: var(--sunk);
  border: 1px solid var(--edge);
  border-radius: 4px;
  user-select: text;
}
hr {
  border: 0;
  border-top: 1px solid var(--line);
  margin: 0.5rem 0;
}
.warn {
  color: var(--warn);
}
footer {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 1rem;
  color: var(--faint);
}
</style>
