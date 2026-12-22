<script setup lang="ts">
// Không ra giá: nói vì sao và bấm gì tiếp, ngay chỗ đáng lẽ là con số.
import { computed } from "vue";
import { bridge } from "../shims/bridge";
import { check, run, search, setTolerance, toggle, weakest } from "../state/check";
import { t } from "../i18n";

const emit = defineEmits<{ settings: [] }>();
const problem = computed(() => (search.phase === "failed" ? search.problem : null));
const weak = computed(() => (problem.value ? undefined : weakest()));
const looser = computed(() => {
  const c = check.value!;
  if (problem.value || (c.active !== "mods" && c.active !== "unique")) return;
  return [10, 20, 30, 40].find((p) => p > c.tolerance);
});
function relax(p: number) {
  setTolerance(p);
  void run();
}
function drop() {
  toggle(weak.value!, false);
  void run();
}
</script>
<template>
  <div class="trouble">
    <template v-if="problem">
      <h2>{{ t(`problem.${problem.kind}`) }}</h2>
      <p v-if="problem.kind === 'other'">{{ problem.message }}</p>
      <p v-else>{{ t(`problem.${problem.kind}.fix`, problem.kind === "wait" ? { s: problem.seconds } : undefined) }}</p>
      <div class="acts">
        <button v-if="problem.kind === 'blocked' || problem.kind === 'complex'" type="button" class="btn main"
          @click="bridge().login().then(() => run())">{{ t("action.login") }}</button>
        <button v-if="problem.kind === 'league'" type="button" class="btn main" @click="emit('settings')">{{ t("action.settings") }}</button>
        <button v-else type="button" class="btn" @click="run()">{{ t("action.retry") }}</button>
      </div>
    </template>
    <template v-else>
      <h2>{{ t("none.title") }}</h2>
      <p>{{ t("none.hint") }}</p>
      <div class="acts">
        <button v-if="looser" type="button" class="btn main" @click="relax(looser)">{{ t("none.roll", { p: looser }) }}</button>
        <button v-if="weak" type="button" class="btn drop" @click="drop">{{ t("none.drop", { mod: weak.text }) }}</button>
      </div>
    </template>
  </div>
</template>
<style scoped>
.trouble {
  padding: 0.25rem 1.25rem 0.75rem;
}
h2 {
  margin: 0;
  font: 600 calc(1.625 * var(--fs)) / 1.2 "Grenze", serif;
}
p {
  margin: 0.25rem 0 0.75rem;
  color: var(--soft);
  text-wrap: pretty;
}
.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.drop {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
