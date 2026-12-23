<script setup lang="ts">
import { check, setTolerance } from "../state/check";
import { t } from "../i18n";

const STEPS = [0, 5, 10, 15, 20, 30, 40];
function tune(dir: 1 | -1) {
  const now = check.value!.tolerance;
  const next = dir > 0 ? STEPS.find((s) => s > now) : STEPS.findLast((s) => s < now);
  if (next !== undefined) setTolerance(next);
}
</script>
<template>
  <span class="tune" :title="t('tolerance.hint')" @wheel.prevent.stop="tune($event.deltaY > 0 ? 1 : -1)">
    {{ t("tolerance") }}
    <button type="button" :disabled="check!.tolerance <= STEPS[0]" :aria-label="t('tolerance.less')" @click="tune(-1)">−</button>
    <b aria-live="polite">{{ check!.tolerance }}%</b>
    <button type="button" :disabled="check!.tolerance >= STEPS.at(-1)!" :aria-label="t('tolerance.more')" @click="tune(1)">+</button>
  </span>
</template>
<style scoped>
.tune {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.125rem;
  color: var(--faint);
  white-space: nowrap;
}
b {
  font-weight: 600;
  color: var(--text);
  min-width: calc(2.5 * var(--fs));
  text-align: center;
}
button {
  width: calc(1.5 * var(--fs));
  height: calc(1.625 * var(--fs));
  text-align: center;
  border-radius: 4px;
  color: var(--soft);
}
button:hover:not(:disabled) {
  background: var(--raised);
}
button:disabled {
  opacity: 0.45;
}
</style>
