<script setup lang="ts">
import { nextTick, onUnmounted, ref } from "vue";
import { t } from "../i18n";
import { bridge } from "../shims/bridge";
import { addRow, isEdited, kbPages, removeRow, resetPage, setCell, tidyPages } from "../state/kb";
import Icon from "./Icon.vue";

const editing = ref(false);
const sure = ref("");

function toggle() {
  if (editing.value) tidyPages();
  editing.value = !editing.value;
  sure.value = "";
}
function reset(title: string) {
  if (sure.value !== title) return void (sure.value = title);
  sure.value = "";
  resetPage(title);
}
async function add(title: string, section: number, e: MouseEvent) {
  const body = (e.currentTarget as HTMLElement).closest("tbody")!;
  addRow(title, section);
  await nextTick();
  const boxes = body.querySelectorAll("textarea");
  boxes[boxes.length - 4]?.focus();
}
onUnmounted(() => {
  tidyPages();
  bridge().typing(false);
});
</script>
<template>
  <div class="kb" :class="{ editing }">
    <template v-for="page in kbPages" :key="page.title">
      <header>
        <h1 lang="en">{{ page.title }}</h1>
        <button v-if="editing && isEdited(page.title)" type="button" class="link" @click="reset(page.title)">
          {{ t(sure === page.title ? "kb.resetSure" : "kb.reset") }}
        </button>
        <button type="button" class="btn" :aria-pressed="editing" @click="toggle">{{ t(editing ? "kb.done" : "kb.edit") }}</button>
      </header>
      <table :aria-label="page.title" lang="en">
        <thead>
          <tr>
            <th v-for="c in page.columns" :key="c" scope="col">{{ c }}</th>
            <th v-if="editing" class="tool" />
          </tr>
        </thead>
        <tbody v-for="(s, i) in page.sections" :key="i">
          <tr v-if="s.title"><th colspan="4" scope="rowgroup" class="section">{{ s.title }}</th></tr>
          <tr v-for="(row, r) in s.rows" :key="r">
            <td v-for="(cell, n) in row" :key="n">
              <textarea v-if="editing" rows="1" spellcheck="false" :value="cell" :aria-label="page.columns[n]"
                @input="setCell(page.title, i, r, n, ($event.target as HTMLTextAreaElement).value)" @keydown.enter.prevent
                @focus="bridge().typing(true)" @blur="bridge().typing(false)" />
              <template v-else>{{ cell }}</template>
            </td>
            <th v-if="editing" class="tool">
              <button type="button" :title="t('kb.remove', { n: row[1] || row[0] })" :aria-label="t('kb.remove', { n: row[1] || row[0] })"
                @click="removeRow(page.title, i, r)"><Icon name="close" :size="13" /></button>
            </th>
          </tr>
          <tr v-if="editing"><th colspan="5" class="add">
            <button type="button" class="link" @click="add(page.title, i, $event)">{{ t("kb.add") }}</button>
          </th></tr>
        </tbody>
      </table>
    </template>
  </div>
</template>
<style scoped>
.kb {
  padding: 0.25rem 0.625rem 0.75rem;
  overflow-y: auto;
  flex: 1;
}
header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 0 0 0.5rem;
  padding: 0 0.5rem;
}
h1 {
  flex: 1;
  margin: 0;
  font: 600 calc(1.5 * var(--fs)) / 1.2 var(--f-title);
}
table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 1px;
  font-size: var(--small);
}
th,
td {
  padding: 0.1875rem 0.3125rem;
  text-align: left;
}
thead th {
  position: sticky;
  top: 0;
  background: var(--kb-head);
  color: var(--kb-on-head);
  font-weight: 650;
}
.section {
  padding: 0.625rem 0.3125rem 0.125rem;
  font: 600 calc(1.25 * var(--fs)) / 1.2 var(--f-title);
}
td {
  background: color-mix(in srgb, var(--col) var(--kb-tint), var(--panel));
}
td:nth-child(1) {
  --col: var(--kb-rumor);
}
td:nth-child(2) {
  --col: var(--kb-map);
}
td:nth-child(3) {
  --col: var(--kb-mods);
}
td:nth-child(4) {
  --col: var(--kb-rating);
  width: 1px;
  font-weight: 650;
}
.editing table {
  table-layout: fixed;
}
.editing td {
  padding: 0;
}
.editing thead th:nth-child(4) {
  width: 17%;
}
.tool {
  width: calc(1.75 * var(--fs));
  padding: 0;
  text-align: center;
}
thead .tool {
  background: none;
}
.tool button {
  display: grid;
  place-items: center;
  width: 100%;
  height: calc(1.5 * var(--fs));
  border-radius: 4px;
  color: var(--soft);
}
.tool button:hover {
  background: var(--raised);
  color: var(--rust);
}
.add {
  font-weight: inherit;
}
textarea {
  display: block;
  width: 100%;
  field-sizing: content;
  padding: 0.1875rem 0.3125rem;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  resize: none;
  overflow: hidden;
  user-select: text;
}
textarea:hover {
  box-shadow: inset 0 0 0 1px var(--edge);
}
textarea:focus-visible {
  outline-offset: -2px;
}
</style>
