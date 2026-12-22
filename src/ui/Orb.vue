<script setup lang="ts">
// Chấm màu theo loại currency, cùng bảng màu với thước giá.
import { computed } from "vue";
const props = defineProps<{ currency: string }>();
const color = computed(() => orbColor(props.currency));
</script>
<script lang="ts">
export function orbColor(currency: string) {
  if (currency === "divine" || currency === "div") return "var(--div)";
  if (currency === "exalted" || currency === "ex") return "var(--ex)";
  if (currency === "chaos" || currency === "c") return "var(--chaos)";
  return "var(--other)";
}
</script>
<template><i class="orb" :style="{ background: color }" /></template>
<style scoped>
.orb {
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  flex: none;
}
</style>
