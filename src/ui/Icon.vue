<script setup lang="ts">
import { computed } from "vue";

/** `size` là px ở cỡ chữ gốc; icon lớn nhỏ theo chữ. */
const props = defineProps<{ name: keyof typeof paths; size?: number }>();
const side = computed(() => `calc(${(props.size ?? 16) / 16} * var(--fs))`);
</script>
<script lang="ts">
const paths = {
  close: "M4 4l8 8M12 4l-8 8",
  back: "M9.5 3.5L5 8l4.5 4.5",
  gear: "M2.5 4.5h6M12 4.5h1.5M2.5 11.5H4M7.5 11.5h6M8.5 2.8v3.4M4.7 9.8v3.4",
  book: "M8 4.2C6.5 3.2 4.5 3 2.5 3.2v9c2-.2 4 0 5.5 1 1.5-1 3.5-1.2 5.5-1v-9C11.5 3 9.5 3.2 8 4.2zM8 4.2v9",
  check: "M3.2 8.4l3.1 3.1 6.5-7",
  out: "M6.5 3.5h-3v9h9v-3M9 3h4v4M13 3L7.5 8.5",
  bolt: "M9 1.8L3.8 9H8l-1 5.2L12.2 7H8z",
  minus: "M4 8h8",
  plus: "M4 8h8M8 4v8",
  down: "M4 6.2L8 10l4-3.8",
};
</script>
<template>
  <svg :style="{ width: side, height: side }" viewBox="0 0 16 16" fill="none" stroke="currentColor"
    stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>
