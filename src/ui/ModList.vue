<script setup lang="ts">
import { computed, ref } from "vue";
import { check, rows, run } from "../state/check";
import type { SectionId } from "../logic/rows";
import { explicitModifierCount } from "@/web/price-check/filters/common";
import { t } from "../i18n";
import Icon from "./Icon.vue";
import ModRow from "./ModRow.vue";

const ORDER: SectionId[] = [
  "property", "roll", "combined", "prefix", "suffix", "implicit", "fixed", "extra",
];
const BASE_ORDER: SectionId[] = ["implicit", "prefix", "suffix", "extra"];

const more = ref(false);
const sections = computed(() => {
  const isBase = check.value!.active === "base";
  const shown = rows.value.filter((r) => !r.hidden);
  return (isBase ? BASE_ORDER : ORDER)
    .map((id) => ({ id, rows: shown.filter((r) => r.section === id) }))
    .filter((s) => s.rows.length);
});
const hidden = computed(() => rows.value.filter((r) => r.hidden));
const counts = computed(() => {
  const { item } = check.value!;
  const n = explicitModifierCount(item);
  return { prefix: n.prefixes, suffix: n.suffixes } as Partial<Record<SectionId, number>>;
});
const unknown = computed(() => check.value!.item.unknownModifiers);
</script>
<template>
  <div class="mods">
    <section v-for="s in sections" :key="s.id">
      <h2>{{ t(`section.${s.id}`) }}<span v-if="counts[s.id]">{{ counts[s.id] }}</span></h2>
      <ModRow v-for="r in s.rows" :key="`${check!.active}:${r.index}`" :row="r" @submit="run()" />
    </section>
    <p v-if="unknown.length" class="unknown" :title="unknown.map((u) => u.text).join('\n')">
      {{ t("mods.unknown", { n: unknown.length }) }}
    </p>
    <template v-if="hidden.length">
      <button type="button" class="more" :aria-expanded="more" @click="more = !more">
        <Icon name="down" :size="14" :class="{ up: more }" />{{ t("mods.hidden", { n: hidden.length }) }}
      </button>
      <template v-if="more">
        <ModRow v-for="r in hidden" :key="`${check!.active}:${r.index}`" :row="r" @submit="run()" />
      </template>
    </template>
  </div>
</template>
<style scoped>
.mods {
  padding: 0.25rem 0 0.75rem;
}
section + section {
  margin-top: 0.375rem;
}
h2 {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 0;
  padding: 0.25rem 1.25rem 0.0625rem;
  font: 500 calc(1.0938 * var(--fs)) / 1.3 "Grenze", serif;
  color: var(--soft);
}
h2::after {
  content: "";
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, var(--line), transparent);
}
h2 span {
  margin-left: -0.375rem;
  color: var(--faint);
}
.unknown {
  margin: 0.5rem 1.25rem 0;
  color: var(--warn);
}
.more {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 1.25rem;
  color: var(--faint);
}
.more:hover {
  color: var(--text);
}
.more svg {
  margin: 0 1px;
  transition: transform 0.15s;
}
.more .up {
  transform: rotate(180deg);
}
</style>
