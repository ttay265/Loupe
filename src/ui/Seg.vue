<script setup lang="ts" generic="T extends string | number">
defineProps<{ options: Array<{ value: T; label: string; title?: string }>; modelValue: T; fill?: boolean }>();
defineEmits<{ "update:modelValue": [T] }>();
</script>
<template>
  <div class="seg" :class="{ fill }" role="radiogroup">
    <button v-for="o in options" :key="o.value" type="button" role="radio" :aria-checked="o.value === modelValue"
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
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.08), 0 1px 3px rgb(0 0 0 / 0.3);
  color: var(--text);
}
</style>
