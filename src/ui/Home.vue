<script setup lang="ts">
import { bestWorth, clearHistory, history } from "../state/history";
import { candidates, chooseCandidate, openItem, unreadable } from "../state/check";
import { rates } from "../shims/Prices";
import { formatMoney, humanMoney } from "../logic/money";
import { settings } from "../state/settings";
import { t } from "../i18n";

const emit = defineEmits<{ open: [] }>();
const say = (ex?: number) => (ex ? formatMoney(humanMoney(ex, rates.value, settings.coreCurrency)) : "");
const peek = () => (settings.peekKey ? `${settings.peekMod} + ${settings.peekKey}` : (settings.lockKey ?? ""));
function reopen(raw: string) {
  openItem(raw);
  emit("open");
}
</script>
<template>
  <div class="home">
    <div v-if="unreadable" class="bad">
      <h1>{{ t("bad.title") }}</h1>
      <p>{{ t(unreadable.reason === "item.wrong_language" ? "bad.language" : "bad.hint") }}</p>
      <pre>{{ unreadable.raw }}</pre>
    </div>
    <template v-else-if="candidates.length">
      <h1>{{ t("unid.title") }}</h1>
      <button v-for="u in candidates" :key="u.refName" type="button" class="entry" @click="chooseCandidate(u); emit('open')">
        <img v-if="u.icon && u.icon !== '%NOT_FOUND%'" :src="u.icon" alt="" />
        <span class="name unique" lang="en">{{ u.name }}</span>
      </button>
    </template>
    <template v-else>
      <div v-if="!history.length" class="empty">
        <p>{{ t("home.empty", { key: peek() }) }}</p>
        <p>{{ t("home.paste") }}</p>
      </div>
      <template v-else>
        <header><h1>{{ t("home.title") }}</h1><button type="button" class="link" @click="clearHistory">{{ t("home.clear") }}</button></header>
        <button v-for="h in history" :key="h.raw" type="button" class="entry" @click="reopen(h.raw)">
          <span class="name" lang="en" :class="h.rarity.toLowerCase()">{{ h.name }}</span>
          <span v-if="h.base !== h.name" class="base">{{ h.base }}</span>
          <span class="worth num">{{ say(bestWorth(h)) }}</span>
        </button>
      </template>
    </template>
  </div>
</template>
<style scoped>
.home {
  padding: 0.25rem 0 1.25rem;
  overflow-y: auto;
  flex: 1;
}
header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-right: 1.25rem;
}
h1 {
  margin: 0 0 0.375rem;
  padding: 0 1.25rem;
  font: 600 calc(1.5 * var(--fs)) / 1.2 var(--f-title);
}
.entry {
  display: flex;
  align-items: baseline;
  gap: 0.625rem;
  width: 100%;
  padding: 0.4375rem 1.25rem;
}
.entry:focus-visible {
  outline-offset: -2px;
}
.entry:hover {
  background: linear-gradient(90deg, color-mix(in srgb, var(--brass) 16%, transparent), transparent);
}
.entry img {
  height: 2rem;
  align-self: center;
}
.name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.magic {
  color: var(--magic);
}
.rare {
  color: var(--rare);
}
.unique {
  color: var(--unique);
}
.base {
  color: var(--faint);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1 2 0;
}
.worth {
  margin-left: auto;
  font-size: calc(1.25 * var(--fs));
  color: var(--brass);
  white-space: nowrap;
}
.empty {
  padding: 0.75rem 1.25rem 0.5rem;
  color: var(--soft);
}
.empty p {
  margin: 0 0 0.5rem;
}
.bad {
  padding-bottom: 0.5rem;
}
.bad p {
  margin: 0;
  padding: 0 1.25rem;
  color: var(--soft);
}
pre {
  margin: 0.75rem 1.25rem 0;
  padding: 0.75rem;
  background: var(--sunk);
  border-radius: 4px;
  font: inherit;
  color: var(--soft);
  white-space: pre-wrap;
  user-select: text;
}
</style>
