<script setup lang="ts">
// Thước giá: mỗi hạt là một người bán, đặt theo thang log. Vòng kính lúp
// khoanh nhóm giá mà ước tính dựa vào.
import { computed } from "vue";
import { listings, stale, verdict, search } from "../state/check";
import { divInEx, rates } from "../shims/Prices";
import { formatMoney, humanMoney } from "../logic/money";
import { orbColor } from "./Orb.vue";
import { settings } from "../state/settings";

const props = defineProps<{ hot: string | null; width: number }>();
defineEmits<{ hover: [string | null] }>();

const PAD = 14;
const BEAD = 8;

const domain = computed(() => {
  const all = listings.value.filter((l) => l.ex).map((l) => l.ex!);
  if (!all.length) return null;
  const v = verdict.value;
  let lo = Math.min(...all) * 0.8;
  let hi = Math.max(...all) * 1.25;
  if (v) {
    lo = Math.max(lo, v.low / 15);
    hi = Math.min(hi, v.high * 15);
  }
  const want = Math.log(4);
  const have = Math.log(hi / lo);
  if (have < want) {
    const grow = Math.exp((want - have) / 2);
    lo /= grow;
    hi *= grow;
  }
  return { lo: Math.log(lo), hi: Math.log(hi) };
});

function x(ex: number) {
  const d = domain.value!;
  const at = (Math.log(ex) - d.lo) / (d.hi - d.lo);
  return PAD + Math.min(1, Math.max(0, at)) * (props.width - PAD * 2);
}

const lens = computed(() => {
  const v = verdict.value;
  if (!v || !domain.value || listings.value.length < 3) return null;
  let a = x(v.low) - 12;
  let b = x(v.high) + 12;
  const short = 40 - (b - a);
  if (short > 0) {
    a -= short / 2;
    b += short / 2;
  }
  return { left: a, width: b - a, mark: x(v.fair) };
});

const beads = computed(() => {
  if (!domain.value) return [];
  const rows: number[] = [];
  const l = lens.value;
  return listings.value
    .filter((i) => i.ex)
    .sort((a, b) => a.ex! - b.ex!)
    .map((i) => {
      const at = x(i.ex!);
      const inside = Boolean(l && at >= l.left && at <= l.left + l.width);
      const size = inside ? BEAD + 2 : BEAD;
      let row = rows.findIndex((last) => at - last >= size + 1);
      if (row === -1) row = rows.length < 4 ? rows.length : rows.indexOf(Math.min(...rows));
      rows[row] = at;
      return {
        id: i.id,
        x: at,
        y: row * (BEAD + 1.5),
        inside,
        bait: Boolean(verdict.value?.bait.has(i.id)),
        color: orbColor(i.currency),
      };
    });
});

const ticks = computed(() => {
  const d = domain.value;
  if (!d) return [];
  const div = divInEx.value ?? Infinity;
  const steps: number[] = [];
  for (let p = -2; p <= 6; p++) for (const m of [1, 2, 5]) steps.push(m * 10 ** p);
  const values = [
    ...steps.filter((s) => s < div * 0.95),
    ...(Number.isFinite(div) ? steps.filter((s) => s >= 1).map((s) => s * div) : []),
  ].filter((v) => Math.log(v) > d.lo && Math.log(v) < d.hi);
  // Ưu tiên mốc tròn (1, 10, 100, 1 div), rồi chêm mốc khác nếu còn chỗ.
  const round = (v: number) => {
    const n = v >= div * 0.95 ? v / div : v;
    return Number.isInteger(Math.log10(Number(n.toPrecision(3)))) ? 0 : 1;
  };
  const out: Array<{ x: number; label: string }> = [];
  for (const v of values.sort((a, b) => round(a) - round(b) || a - b)) {
    const at = x(v);
    if (out.every((o) => Math.abs(o.x - at) > 46) && at > 12 && at < props.width - 12)
      out.push({ x: at, label: formatMoney(humanMoney(v, rates.value, settings.coreCurrency)) });
  }
  return out;
});
const busy = computed(() => search.phase === "searching" || search.phase === "waiting");
</script>
<template>
  <div class="strip" :class="{ dim: stale, busy: busy && !beads.length }">
    <div v-if="lens" class="lens" :style="{ transform: `translateX(${lens.left}px)`, width: `${lens.width}px` }" />
    <i v-for="b in beads" :key="b.id" class="bead" :class="{ inside: b.inside, bait: b.bait, hot: b.id === hot }"
      :style="{ translate: `${b.x}px ${-b.y}px`, '--c': b.color }"
      @mouseenter="$emit('hover', b.id)" @mouseleave="$emit('hover', null)" />
    <div class="axis" />
    <span v-for="k in ticks" :key="k.label" class="tick" :style="{ transform: `translateX(${k.x}px)` }">
      <b>{{ k.label }}</b>
    </span>
  </div>
</template>
<style scoped>
.strip {
  position: relative;
  height: 4.75rem;
  transition: opacity 0.2s;
}
.strip.dim {
  opacity: 0.45;
}
.axis {
  position: absolute;
  inset: auto 14px 1.25rem;
  height: 1px;
  background: var(--line);
}
.busy .axis::after {
  content: "";
  position: absolute;
  inset: -1px auto -1px 0;
  width: 25%;
  background: var(--mint);
  border-radius: 2px;
  animation: seek 1s ease-in-out infinite alternate;
}
@keyframes seek {
  to {
    transform: translateX(300%);
  }
}
.bead {
  position: absolute;
  left: -4px;
  bottom: calc(1.25rem + 4px);
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c);
  opacity: 0.6;
  transition: translate 0.35s var(--ease), opacity 0.2s, scale 0.15s;
}
.bead::after {
  content: "";
  position: absolute;
  inset: -3px;
}
.bead.inside {
  opacity: 1;
  scale: 1.25;
}
.bead.bait {
  background: transparent;
  box-shadow: inset 0 0 0 1.5px var(--rust);
  opacity: 0.8;
}
.bead.hot {
  opacity: 1;
  scale: 1.8;
  z-index: 2;
}
.lens {
  position: absolute;
  left: 0;
  bottom: calc(1.25rem - 7px);
  height: 3.6rem;
  border: 2px solid var(--brass);
  border-radius: 1.8rem;
  background: color-mix(in srgb, var(--brass) 10%, transparent);
  transition: transform 0.35s var(--ease), width 0.35s var(--ease);
}
.tick {
  position: absolute;
  left: 0;
  bottom: 0;
}
.tick b {
  position: absolute;
  bottom: 0;
  transform: translateX(-50%);
  white-space: nowrap;
  font-weight: 450;
  font-size: 0.6875rem;
  color: var(--faint);
}
.tick::before {
  content: "";
  position: absolute;
  bottom: 1.0625rem;
  width: 1px;
  height: 5px;
  background: var(--faint);
}
</style>
