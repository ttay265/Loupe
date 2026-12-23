<script setup lang="ts">
// Thanh roll của mod: vạch là roll của bạn, phần sáng là khoảng đang tìm.
// Chỉ dành cho chuột: bàn phím và trình đọc màn hình dùng ô số cùng dòng.
import { computed, ref } from "vue";
import { setBound } from "../state/check";
import type { Row } from "../logic/rows";

const props = defineProps<{ row: Row }>();
const track = ref<HTMLElement>();

const roll = computed(() => props.row.stat.roll!);
const span = computed(() => {
  const { lo, hi } = props.row.range!;
  const b = roll.value[props.row.side];
  const lowest = typeof b === "number" ? Math.min(lo, b) : lo;
  const highest = typeof b === "number" ? Math.max(hi, b) : hi;
  return { lo: lowest, size: highest - lowest || 1 };
});
const at = (v: number) => Math.min(1, Math.max(0, (v - span.value.lo) / span.value.size)) * 100;
const from = computed(() => (typeof roll.value.min === "number" ? at(roll.value.min) : 0));
const to = computed(() => (typeof roll.value.max === "number" ? at(roll.value.max) : 100));
const handle = computed(() => (props.row.side === "min" ? from.value : to.value));

function drag(e: PointerEvent) {
  const el = track.value!;
  const box = el.getBoundingClientRect();
  const { lo, size } = span.value;
  const step = roll.value.dp ? 100 : 1;
  const move = (ev: PointerEvent) => {
    const r = Math.min(1, Math.max(0, (ev.clientX - box.left) / box.width));
    setBound(props.row, props.row.side, Math.round((lo + r * size) * step) / step);
  };
  el.setPointerCapture(e.pointerId);
  move(e);
  el.addEventListener("pointermove", move);
  el.addEventListener("lostpointercapture", () => el.removeEventListener("pointermove", move), { once: true });
}
</script>
<template>
  <div ref="track" class="bar" aria-hidden="true" @pointerdown.stop.prevent="drag" @click.stop>
    <i class="rail" />
    <i class="want" :style="{ left: `${from}%`, right: `${100 - to}%` }" />
    <i class="mine" :style="{ left: `${at(roll.value)}%` }" />
    <i class="grip" :style="{ left: `${handle}%` }" />
  </div>
</template>
<style scoped>
.bar {
  position: relative;
  height: 1rem;
  cursor: ew-resize;
  touch-action: none;
}
i {
  position: absolute;
  top: 50%;
}
.rail,
.want {
  height: 4px;
  margin-top: -2px;
  border-radius: 2px;
}
.rail {
  inset-inline: 0;
  background: var(--line);
}
.want {
  background: linear-gradient(90deg, color-mix(in srgb, var(--mint) 55%, var(--line)), var(--mint));
}
.mine {
  width: 2px;
  height: 11px;
  margin: -5.5px 0 0 -1px;
  border-radius: 1px;
  background: var(--text);
}
.grip {
  width: 13px;
  height: 13px;
  margin: -6.5px 0 0 -6.5px;
  border-radius: 50%;
  background: var(--panel);
  border: 2px solid var(--mint);
  scale: 0.72;
  transition: scale 0.18s var(--ease);
}
.bar:hover .grip,
.bar:active .grip {
  scale: 1;
}
</style>
