<script setup lang="ts" generic="T extends string | number">
import { computed } from "vue";
import { arrows } from "./arrows";

const props = defineProps<{ label: string; options: Array<{ value: T; label: string; title?: string }>; modelValue: T; fill?: boolean }>();
defineEmits<{ "update:modelValue": [T] }>();
/** Giá trị không nằm trong các nút thì Tab vẫn phải vào được nhóm. */
const stop = computed(() => (props.options.some((o) => o.value === props.modelValue) ? props.modelValue : props.options[0]?.value));
</script>
<template>
  <div class="seg" :class="{ fill }" role="radiogroup" :aria-label="label" @keydown="arrows($event, 'button')">
    <button v-for="o in options" :key="o.value" type="button" role="radio" :aria-checked="o.value === modelValue" :tabindex="o.value === stop ? 0 : -1"
      :title="o.title" :class="{ on: o.value === modelValue }" @click="$emit('update:modelValue', o.value)">
      {{ o.label }}
    </button>
  </div>
</template>
<style scoped>
.seg {
  display: inline-flex;
  background: var(--sunk);
  border-radius: 6px;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--line) 70%, transparent);
  padding: 3px;
  gap: 1px;
}
.seg.fill {
  display: flex;
}
.seg.fill button {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
}
button {
  height: calc(1.75 * var(--fs));
  padding: 0 0.625rem;
  border-radius: 4px;
  color: var(--soft);
  white-space: nowrap;
  transition: background-color 0.12s, color 0.12s;
}
button:hover {
  color: var(--text);
}
button.on {
  background: var(--mint-dim);
  box-shadow: inset 0 0 0 1px var(--mint);
  color: var(--text);
}
</style>
