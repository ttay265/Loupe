<script setup lang="ts">
import { KB } from "../logic/kb";
</script>
<template>
  <div class="kb" lang="en">
    <template v-for="page in KB" :key="page.title">
      <h1>{{ page.title }}</h1>
      <table :aria-label="page.title">
        <thead>
          <tr><th v-for="c in page.columns" :key="c" scope="col">{{ c }}</th></tr>
        </thead>
        <tbody v-for="(s, i) in page.sections" :key="i">
          <tr v-if="s.title"><th colspan="4" scope="rowgroup" class="section">{{ s.title }}</th></tr>
          <tr v-for="row in s.rows" :key="row[0]"><td v-for="(cell, n) in row" :key="n">{{ cell }}</td></tr>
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
h1 {
  margin: 0 0 0.5rem;
  padding: 0 0.5rem;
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
</style>
