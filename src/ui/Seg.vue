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
  border-radius: 4px;
  padding: 2px;
  gap: 1px;
}
.seg.fill {
  display: flex;
}
.seg.fill button {
  flex: 1;
  text-align: center;
}
button {
  height: 1.5rem;
  padding: 0 0.5rem;
  border-radius: 3px;
  color: var(--soft);
  white-space: nowrap;
  transition: background-color 0.12s, color 0.12s;
}
button:hover {
  color: var(--text);
}
button.on {
  background: var(--mint-dim);
  color: var(--text);
}
</style>
