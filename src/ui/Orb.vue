<script setup lang="ts">
// Icon thật của orb; chưa tải được thì hiện chấm màu cùng tông với thước giá.
import { computed } from "vue";
import { missing, orbColor, orbIcon } from "./orbs";

const props = defineProps<{ currency: string }>();
const src = computed(() => {
  const icon = orbIcon(props.currency);
  return icon && !missing.has(icon) ? icon : "";
});
</script>
<template>
  <img v-if="src" class="orb" :src="src" alt="" @error="missing.add(src)" />
  <i v-else class="orb dot" :style="{ '--c': orbColor(currency) }" />
</template>
<style scoped>
.orb {
  display: inline-block;
  width: 1.35em;
  height: 1.35em;
  flex: none;
  object-fit: contain;
}
.dot {
  background: radial-gradient(circle at 36% 32%, color-mix(in srgb, var(--c) 45%, white), var(--c) 55%, color-mix(in srgb, var(--c) 60%, black));
  border-radius: 50%;
  scale: 0.62;
}
</style>
