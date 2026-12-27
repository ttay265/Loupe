<script setup lang="ts">
import { computed } from "vue";
import type { MapTier } from "../logic/maptier";

const props = defineProps<{ tier: MapTier }>();
const px = (n: number) => `${n / devicePixelRatio}px`;
const place = computed(() => ({
  left: px(props.tier.left),
  top: px(props.tier.y),
  width: px(props.tier.right - props.tier.left),
  height: px(props.tier.h),
  fontSize: px(props.tier.h),
}));
</script>
<template>
  <p class="map" :data-tier="tier.ratings[0][0].toUpperCase()" :style="place" aria-hidden="true" lang="en">Tier {{ tier.ratings.join(" / ") }}</p>
</template>
<style scoped>
/* Dải màu đậm sau tên map, nhạt dần ra hai mép tooltip. Giữ màu tối và vừa phải:
   phủ sáng quá thì bộ đọc chữ không còn thấy tên map. */
.map {
  --tier: #cfc4ab;
  --band: #6b6250;
  position: absolute;
  display: flex;
  align-items: center;
  box-sizing: content-box;
  margin: -0.22em 0 0;
  padding: 0.22em 0;
  text-indent: 1.6em;
  pointer-events: none;
  white-space: nowrap;
  font: small-caps 700 1.05em / 1 "Fontin SmallCaps", "Philosopher", serif;
  color: var(--tier);
  text-shadow: 0 1px 2px #000;
  background: linear-gradient(
    90deg,
    transparent,
    rgb(from var(--band) r g b / 0.14) 16%,
    rgb(from var(--band) r g b / 0.38) 36% 64%,
    rgb(from var(--band) r g b / 0.14) 84%,
    transparent
  );
}
[data-tier="S"] {
  --tier: #ffd874;
  --band: #a87400;
}
[data-tier="A"] {
  --tier: #b4e07f;
  --band: #4f7d12;
}
[data-tier="B"] {
  --tier: #aebcff;
  --band: #35459e;
}
[data-tier="D"] {
  --tier: #f09a86;
  --band: #8c1f18;
}
</style>
