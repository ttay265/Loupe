<script setup lang="ts">
// Thước giá: mỗi hạt là một người bán trên thang log, kính lúp khoanh nhóm giá
// mà ước tính dựa vào. Lúc đang tìm, kính lướt qua một hàng hạt chờ; có kết quả
// thì chính những hạt đó bay về chỗ của mình. Mọi chuyển động là lò xo, nên đổi
// trạng thái giữa chừng cũng không bị giật.
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { listings, search, stale, verdict } from "../state/check";
import { divInEx, rates } from "../shims/Prices";
import { formatMoney, humanMoney, smallUnit } from "../logic/money";
import { swarm } from "../logic/swarm";
import { calm, settings } from "../state/settings";

const props = defineProps<{ hot: string[]; width: number; unit: number; label: string }>();
const emit = defineEmits<{ hover: [string[]] }>();

const GHOSTS = 23;
const ROWS = 5;
const canvas = ref<HTMLCanvasElement>();

const u = computed(() => props.unit / 16);
const height = computed(() => Math.round(72 * u.value));
const pad = computed(() => 30 * u.value);
const size = computed(() => 9.5 * u.value);
const floor = computed(() => height.value - 9 * u.value);

const domain = computed(() => {
  const all = listings.value.filter((l) => l.ex).map((l) => l.ex!);
  if (!all.length) return null;
  const v = verdict.value;
  let lo = Math.min(...all) * 0.85;
  let hi = Math.max(...all) * 1.18;
  if (v) {
    lo = Math.max(lo, v.low / 15);
    hi = Math.min(hi, v.high * 40);
  }
  const lack = Math.log(4) - Math.log(hi / lo);
  if (lack > 0) {
    lo /= Math.exp(lack / 2);
    hi *= Math.exp(lack / 2);
  }
  return { lo: Math.log(lo), hi: Math.log(hi) };
});
function x(ex: number) {
  const d = domain.value!;
  const at = Math.min(1, Math.max(0, (Math.log(ex) - d.lo) / (d.hi - d.lo)));
  return pad.value + at * (props.width - pad.value * 2);
}

const spots = computed(() => {
  if (!domain.value) return [];
  const sorted = listings.value.filter((l) => l.ex).sort((a, b) => a.ex! - b.ex!);
  const where = swarm(sorted.map((l) => x(l.ex!)), size.value, ROWS);
  return sorted.map((l, i) => ({
    id: l.id,
    x: where[i].x,
    y: floor.value - (where[i].row + 0.62) * size.value,
    ex: l.ex!,
    bait: Boolean(verdict.value?.bait.has(l.id)),
    currency: l.currency,
  }));
});
const lensAt = computed(() => {
  const v = verdict.value;
  if (!v || spots.value.length < 3) return null;
  const inside = spots.value.filter((s) => s.ex >= v.low * 0.999 && s.ex <= v.high * 1.001);
  const edge = size.value * 1.35;
  const a = Math.min(x(v.low), ...inside.map((s) => s.x)) - edge;
  const b = Math.max(x(v.high), ...inside.map((s) => s.x)) + edge;
  return { x: (a + b) / 2, w: Math.max(b - a, 52 * u.value) };
});

const ticks = computed(() => {
  const d = domain.value;
  if (!d) return [];
  const div = divInEx.value ?? Infinity;
  const small = smallUnit(rates.value, settings.coreCurrency).ex;
  const steps: number[] = [];
  for (let p = -2; p <= 6; p++) for (const m of [1, 2, 5]) steps.push(m * 10 ** p);
  const values = [
    ...steps.map((s) => s * small).filter((s) => s < div * 0.95),
    ...(Number.isFinite(div) ? steps.filter((s) => s >= 1).map((s) => s * div) : []),
  ].filter((v) => Math.log(v) > d.lo && Math.log(v) < d.hi);
  // Ưu tiên mốc tròn (1, 10, 100, 1 div), rồi chêm mốc khác nếu còn chỗ.
  const rank = (v: number) => {
    const n = v >= div * 0.95 ? v / div : v / small;
    return Number.isInteger(Math.log10(Number(n.toPrecision(3)))) ? 0 : 1;
  };
  const room = 58 * u.value * settings.textScale;
  const out: Array<{ x: number; label: string }> = [];
  for (const v of values.sort((a, b) => rank(a) - rank(b) || a - b)) {
    const at = x(v);
    if (out.every((o) => Math.abs(o.x - at) > room))
      out.push({ x: at, label: formatMoney(humanMoney(v, rates.value, settings.coreCurrency)) });
  }
  return out;
});

const busy = computed(() => search.phase === "searching" || search.phase === "waiting");

// ---- mô phỏng ----

type RGB = [number, number, number];
interface Bead {
  id?: string;
  x: number; y: number; r: number; a: number; c: RGB;
  vx: number; vy: number;
  tx: number; ty: number; tr: number; ta: number; tc: RGB;
  bait: number;
  isBait: boolean;
}
const beads: Bead[] = [];
const lens = { x: 0, w: 0, a: 0, zoom: 0, vx: 0, vw: 0, phase: 0, sweeping: false };
let paint: Record<"line" | "faint" | "brass" | "text" | "rust" | "div" | "ex" | "chaos" | "other", RGB>;
let frame = 0;
let last = 0;

const hex = (s: string): RGB => {
  const n = parseInt(s.trim().slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
function readColors() {
  const css = getComputedStyle(canvas.value!);
  const get = (k: string) => hex(css.getPropertyValue(`--${k}`));
  paint = {
    line: get("line"), faint: get("faint"), brass: get("brass"), text: get("text"), rust: get("rust"),
    div: get("div"), ex: get("ex"), chaos: get("chaos"), other: get("other"),
  };
}
const colorOf = (currency: string) =>
  currency === "divine" ? paint.div
  : currency === "exalted" ? paint.ex
  : currency === "chaos" ? paint.chaos
  : paint.other;
const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

function spawn(at: number): Bead {
  return {
    x: at, y: floor.value, r: 0, a: 0, c: [...paint.line], vx: 0, vy: 0,
    tx: at, ty: floor.value, tr: 0, ta: 0, tc: paint.line, bait: 0, isBait: false,
  };
}

/** Giao đích đến mới cho từng hạt, giữ hạt cũ nếu là cùng một người bán. */
function retarget() {
  if (!paint) return;
  const list = spots.value;
  if (list.length) {
    const byId = new Map(beads.filter((b) => b.id).map((b) => [b.id, b]));
    const kept = new Set(list.map((s) => s.id));
    const free = beads.filter((b) => !b.id || !kept.has(b.id)).sort((a, b) => a.x - b.x);
    // hạt rảnh chia đều theo thứ tự trái sang phải để đường bay không đan chéo
    const need = list.filter((s) => !byId.has(s.id));
    const step = Math.max(1, free.length / Math.max(1, need.length));
    need.forEach((s, i) => {
      const at = Math.min(free.length - 1, Math.floor(i * step));
      let b = free[at];
      if (!b || b.id === "taken") {
        b = spawn(s.x);
        beads.push(b);
      }
      b.id = "taken";
      byId.set(s.id, b);
    });
    for (const b of beads) b.ta = 0;
    for (const s of list) {
      const b = byId.get(s.id)!;
      Object.assign(b, {
        id: s.id, tx: s.x, ty: s.y, tr: size.value * 0.42,
        ta: stale.value ? 0.35 : 0.72, tc: s.bait ? paint.rust : colorOf(s.currency), isBait: s.bait,
      });
    }
    for (const b of beads) if (!b.ta) b.id = undefined;
  } else {
    const waiting = busy.value || search.phase === "idle";
    while (beads.length < GHOSTS) beads.push(spawn(props.width / 2));
    [...beads].sort((a, b) => a.x - b.x).forEach((b, i) => {
      const seat = pad.value + (Math.min(i, GHOSTS - 1) / (GHOSTS - 1)) * (props.width - pad.value * 2);
      Object.assign(b, {
        id: undefined, isBait: false, tx: seat, ty: floor.value - size.value * 2.7,
        tr: size.value * 0.3, ta: waiting && i < GHOSTS ? 0.55 : 0, tc: paint.faint,
      });
    });
  }
  wake();
}

function wake() {
  if (frame || !canvas.value) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

function tick(now: number) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (calm()) dt = 5;
  const moving = step(dt);
  draw();
  frame = moving && !calm() ? requestAnimationFrame(tick) : 0;
}

const near = (k: number, dt: number) => 1 - Math.exp(-k * dt);

function step(total: number) {
  const target = lensAt.value;
  // có trang giá đầu tiên là kính dừng lại ngay, phần còn lại về sau thì chỉnh dần
  const sweep = busy.value && (stale.value || !spots.value.length);
  const mid = props.width / 2;
  const reach = mid - pad.value;
  if (sweep && !lens.sweeping) {
    // bắt đầu lướt từ đúng chỗ kính đang đứng
    lens.phase = Math.asin(Math.max(-1, Math.min(1, lens.a > 0.02 ? (lens.x - mid) / reach : -0.9)));
    if (lens.a <= 0.02) Object.assign(lens, { x: mid - reach * 0.9, w: 40 * u.value, vx: 0, vw: 0 });
  }
  lens.sweeping = sweep;

  let left = total;
  let energy = 0;
  if (calm()) {
    for (const b of beads) Object.assign(b, { x: b.tx, y: b.ty });
    if (target) Object.assign(lens, { x: target.x, w: target.w });
    left = 0;
  }
  while (left > 0) {
    const dt = Math.min(1 / 240, left);
    left -= dt;
    let goal: { x: number; w: number } | null = target;
    let k = 95;
    if (sweep) {
      lens.phase += dt * 2.5;
      goal = { x: mid + Math.sin(lens.phase) * reach, w: 54 * u.value };
      k = 240;
    }
    if (goal) {
      const c = 2 * Math.sqrt(k) * (sweep ? 1 : 0.82);
      lens.vx += ((goal.x - lens.x) * k - lens.vx * c) * dt;
      lens.vw += ((goal.w - lens.w) * k - lens.vw * c) * dt;
      lens.x += lens.vx * dt;
      lens.w += lens.vw * dt;
    }
    for (const b of beads) {
      b.vx += ((b.tx - b.x) * 130 - b.vx * 19) * dt;
      b.vy += ((b.ty - b.y) * 130 - b.vy * 19) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
  }
  const f = near(9, total);
  const show = sweep || target ? 1 : 0;
  lens.a += (show - lens.a) * f;
  lens.zoom += ((sweep ? 1 : 0.42) - lens.zoom) * f;
  for (let i = beads.length - 1; i >= 0; i--) {
    const b = beads[i];
    b.r += (b.tr - b.r) * f;
    b.a += (b.ta - b.a) * f;
    b.bait += (Number(b.isBait) - b.bait) * f;
    for (let n = 0; n < 3; n++) b.c[n] += (b.tc[n] - b.c[n]) * f;
    energy = Math.max(energy, Math.abs(b.vx) + Math.abs(b.vy), Math.abs(b.ta - b.a) * 60, Math.abs(b.tr - b.r) * 40);
    if (!b.ta && b.a < 0.01 && beads.length > GHOSTS) beads.splice(i, 1);
  }
  energy = Math.max(energy, Math.abs(lens.vx), Math.abs(lens.vw), Math.abs(show - lens.a) * 60);
  return sweep || energy > 0.4;
}

function draw() {
  const el = canvas.value!;
  const g = el.getContext("2d")!;
  const dpr = devicePixelRatio;
  const [w, h] = [props.width, height.value];
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);

  const axis = g.createLinearGradient(0, 0, w, 0);
  axis.addColorStop(0, rgba(paint.line, 0));
  axis.addColorStop(0.08, rgba(paint.line, 1));
  axis.addColorStop(0.92, rgba(paint.line, 1));
  axis.addColorStop(1, rgba(paint.line, 0));
  g.fillStyle = axis;
  g.fillRect(0, floor.value, w, Math.max(1, u.value));

  const half = lens.w / 2;
  const hotIds = new Set(props.hot);
  const drawBead = (b: Bead, hot: boolean) => {
    if (b.a < 0.01) return;
    const d = (b.x - lens.x) / (half + size.value * 0.6);
    const under = lens.a * Math.max(0, 1 - d * d);
    const swell = lens.sweeping ? 1 + under * lens.zoom * 1.1 : 1 + (under > 0 ? lens.zoom * 0.45 : 0);
    const r = b.r * (hot ? 1.7 : swell);
    // dưới kính thì hạt dạt nhẹ ra mép, như nhìn qua thấu kính thật
    const bx = b.x + (lens.sweeping ? d * under * 5 * u.value : 0);
    const lift = lens.sweeping ? under * lens.zoom * size.value * 0.35 : 0;
    const a = hot ? 1 : Math.min(1, b.a + under * 0.45);
    const tint: RGB = lens.sweeping && !b.id
      ? (b.c.map((v, n) => v + (paint.brass[n] - v) * under) as RGB)
      : b.c;
    g.beginPath();
    g.arc(bx, b.y - lift, Math.max(0.1, r), 0, Math.PI * 2);
    if (b.bait > 0.5) {
      g.lineWidth = 1.6 * u.value;
      g.strokeStyle = rgba(tint, a);
      g.stroke();
      return;
    }
    const shade = g.createRadialGradient(bx - r * 0.35, b.y - lift - r * 0.4, r * 0.1, bx, b.y - lift, r * 1.05);
    shade.addColorStop(0, rgba(tint.map((v) => v + (255 - v) * 0.5) as RGB, a));
    shade.addColorStop(0.55, rgba(tint, a));
    shade.addColorStop(1, rgba(tint.map((v) => v * 0.62) as RGB, a));
    g.fillStyle = shade;
    g.fill();
    if (hot) {
      g.lineWidth = 1.5 * u.value;
      g.strokeStyle = rgba(paint.text, 0.9);
      g.stroke();
    }
  };
  for (const b of beads) if (!b.id || !hotIds.has(b.id)) drawBead(b, false);
  if (lens.a > 0.01) drawLens(g, half);
  for (const b of beads) if (b.id && hotIds.has(b.id)) drawBead(b, true);
}

function drawLens(g: CanvasRenderingContext2D, half: number) {
  const rim = 2.4 * u.value;
  const top = rim + u.value;
  const tall = floor.value + 6 * u.value - top;
  const [l, w] = [lens.x - half, lens.w];
  const round = Math.max(0, Math.min(tall, w) / 2);
  const pill = (inset: number) => {
    g.beginPath();
    g.roundRect(l + inset, top + inset, Math.max(1, w - inset * 2), tall - inset * 2, Math.max(0, round - inset));
  };
  g.save();
  g.globalAlpha = lens.a;

  pill(0);
  const glass = g.createLinearGradient(0, top, 0, top + tall);
  glass.addColorStop(0, rgba(paint.brass, 0.2));
  glass.addColorStop(0.45, rgba(paint.brass, 0.05));
  glass.addColorStop(1, rgba(paint.brass, 0.13));
  g.fillStyle = glass;
  g.fill();

  // vành kim loại: sáng ở góc trên trái, tối dần, hắt sáng lại ở dưới phải
  const metal = g.createLinearGradient(l, top, l + w, top + tall);
  const bright = paint.brass.map((v) => v + (255 - v) * 0.55) as RGB;
  const deep = paint.brass.map((v) => v * 0.55) as RGB;
  metal.addColorStop(0, rgba(bright, 1));
  metal.addColorStop(0.35, rgba(paint.brass, 1));
  metal.addColorStop(0.7, rgba(deep, 1));
  metal.addColorStop(1, rgba(paint.brass, 1));
  // quầng sáng bằng vài nét rộng mờ dần: rẻ hơn shadowBlur nhiều khi tắt GPU
  for (const [wide, alpha] of [[5, 0.05], [3.4, 0.09], [2, 0.14]]) {
    g.lineWidth = rim * wide;
    g.strokeStyle = rgba(paint.brass, alpha);
    g.stroke();
  }
  g.lineWidth = rim;
  g.strokeStyle = metal;
  g.stroke();

  // vệt phản chiếu trên mặt kính
  g.beginPath();
  g.arc(l + round, top + round, Math.max(0, round - rim * 2.3), Math.PI * 1.08, Math.PI * 1.42);
  g.lineWidth = 2 * u.value;
  g.lineCap = "round";
  g.strokeStyle = rgba([255, 255, 255], 0.42);
  g.stroke();
  g.restore();
}

// ---- rê chuột ----

let over = "";
function point(e: MouseEvent) {
  let best: Bead | undefined;
  let gap = 11 * u.value;
  for (const b of beads) {
    if (!b.id) continue;
    const d = Math.hypot(b.x - e.offsetX, b.y - e.offsetY);
    if (d < gap) [best, gap] = [b, d];
  }
  if ((best?.id ?? "") === over) return;
  over = best?.id ?? "";
  emit("hover", over ? [over] : []);
}
function leave() {
  if (over) emit("hover", []);
  over = "";
}

onMounted(() => {
  readColors();
  // mở lại món đã có giá: kính hiện ra đúng chỗ, không chạy từ mép vào
  if (lensAt.value) Object.assign(lens, lensAt.value);
  for (const s of spots.value) beads.push({ ...spawn(s.x), y: s.y, id: s.id });
  retarget();
});
onBeforeUnmount(() => cancelAnimationFrame(frame));
watch([spots, lensAt, busy, stale], retarget, { flush: "post" });
watch(() => props.hot, wake);
watch(
  () => [settings.theme, settings.calm],
  () => {
    readColors();
    retarget();
  },
  { flush: "post" },
);
</script>
<template>
  <div class="strip">
    <canvas ref="canvas" role="img" :aria-label="label" :style="{ width: `${width}px`, height: `${height}px` }" @mousemove="point" @mouseleave="leave" />
    <TransitionGroup name="tick" tag="div" class="ticks" aria-hidden="true" :class="{ dim: stale }">
      <span v-for="k in ticks" :key="k.label" :style="{ transform: `translateX(${k.x}px)` }"><b>{{ k.label }}</b></span>
    </TransitionGroup>
  </div>
</template>
<style scoped>
canvas {
  display: block;
}
.ticks {
  position: relative;
  height: calc(1.35 * var(--fs));
  transition: opacity 0.25s;
}
.ticks.dim {
  opacity: 0.4;
}
.ticks span {
  position: absolute;
  left: 0;
  top: 0;
  transition: transform 0.45s var(--ease), opacity 0.25s;
}
.ticks b {
  position: absolute;
  transform: translateX(-50%);
  white-space: nowrap;
  font-weight: 500;
  font-size: var(--small);
  color: var(--faint);
}
.tick-enter-from,
.tick-leave-to {
  opacity: 0;
}
</style>
