<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import { bridge } from "../shims/bridge";
import { facesFor, FONT_GROUPS, FONTS, ownFile, ownId, ownName } from "../logic/fonts";
import { hasExocet, ownFonts, refreshFonts } from "../state/fonts";
import { settings } from "../state/settings";
import { t } from "../i18n";
import { arrows } from "./arrows";
import Icon from "./Icon.vue";

const open = ref(false);
const list = ref<HTMLElement>();
const current = computed(() => {
  const file = ownFile(settings.font);
  return file ? ownName(file) : (FONTS.find((f) => f.id === settings.font)?.name ?? "Grenze");
});
const face = (id: string) => ({ fontFamily: facesFor(id, false, "en").game });
const groups = computed(() => [
  ...FONT_GROUPS.map((id) => ({ id, fonts: FONTS.filter((f) => f.group === id) })),
  { id: "own" as const, fonts: ownFonts.value.map((f) => ({ id: ownId(f), name: ownName(f) })) },
]);
async function toggle() {
  open.value = !open.value;
  if (!open.value) return;
  void refreshFonts();
  await nextTick();
  list.value?.querySelector<HTMLElement>("[aria-checked=true]")?.focus({ preventScroll: true });
}
// Bỏ file vào thư mục xong quay lại là thấy ngay.
const look = () => open.value && void refreshFonts();
addEventListener("focus", look);
onBeforeUnmount(() => removeEventListener("focus", look));
</script>
<template>
  <div class="row">
    <span id="font-label">{{ t("set.font") }}</span>
    <button type="button" class="btn now" :aria-expanded="open" aria-controls="fonts" aria-describedby="font-label" @click="toggle">
      <span :style="face(settings.font)">{{ current }}</span><Icon name="down" :size="14" :class="{ up: open }" />
    </button>
  </div>
  <p class="sample" aria-hidden="true"><b lang="en">Kitava’s Thirst</b><span class="num">12.5 div</span></p>
  <div v-if="open" id="fonts" ref="list" class="fonts" role="radiogroup" :aria-label="t('set.font')" @keydown="arrows($event, '[role=radio]')">
    <template v-for="g in groups" :key="g.id">
      <h2>{{ t(`font.${g.id}`) }}</h2>
      <button v-for="f in g.fonts" :key="f.id" type="button" role="radio" :aria-checked="settings.font === f.id"
        :tabindex="settings.font === f.id ? 0 : -1" :style="face(f.id)" @click="settings.font = f.id">{{ f.name }}</button>
      <p v-if="g.id === 'dark' && settings.font === 'diablo2' && !hasExocet" class="note">{{ t("font.exocet") }}</p>
      <p v-if="g.id === 'own'" class="note">{{ t("font.own.hint") }}
        <button type="button" class="link" @click="bridge().openFonts()">{{ t("font.folder") }}</button></p>
    </template>
  </div>
  <label class="row check"><input v-model="settings.fontEverywhere" type="checkbox" />
    <span>{{ t("set.fontEverywhere") }}<small>{{ t("set.fontEverywhere.hint") }}</small></span>
  </label>
</template>
<style scoped>
.now {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  font-size: calc(1.125 * var(--fs));
}
.now svg {
  transition: transform 0.15s;
}
.now .up {
  transform: rotate(180deg);
}
.fonts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.25rem;
  margin: 0.25rem 0 0.5rem;
  padding: 0.625rem;
  border-radius: 6px;
  background: var(--sunk);
}
.fonts h2 {
  grid-column: 1 / -1;
  margin: 0.375rem 0 0 0.375rem;
  font: 500 var(--small) / 1.4 var(--f-body);
  color: var(--faint);
}
.fonts h2:first-child {
  margin-top: 0;
}
.fonts [role="radio"] {
  min-height: calc(2 * var(--fs));
  padding: 0.125rem 0.625rem;
  border-radius: 4px;
  font-size: calc(1.1875 * var(--fs));
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.fonts [role="radio"]:hover {
  background: var(--raised);
}
.fonts [aria-checked="true"] {
  background: var(--mint-dim);
  box-shadow: inset 0 0 0 1px var(--mint);
}
.note {
  grid-column: 1 / -1;
  margin: 0.125rem 0.375rem 0.25rem;
  color: var(--soft);
  text-wrap: pretty;
}
.sample {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
  margin: 0.25rem 0 0.375rem;
  font: 600 calc(1.625 * var(--fs)) / 1.25 var(--f-game);
}
.sample b {
  font-weight: inherit;
  color: var(--rare);
}
.sample span {
  color: var(--brass);
  white-space: nowrap;
}
</style>
