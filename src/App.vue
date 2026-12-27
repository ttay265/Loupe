<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef } from "vue";
import type { ItemEvent, OverlayState, ScreenWord } from "@shared/bridge";
import { bridge } from "./shims/bridge";
import { check, closeItem, openItem } from "./state/check";
import { kbPages } from "./state/kb";
import { rem, settings, viewport } from "./state/settings";
import { findMapTier, indexMaps, sameTooltip, type MapTier } from "./logic/maptier";
import { t } from "./i18n";
import MapTierTag from "./ui/MapTierTag.vue";
import Panel from "./ui/Panel.vue";

const props = defineProps<{ imported: boolean; preview?: boolean }>();

const open = ref(false);
const interactive = ref(false);
const view = ref<"item" | "home" | "settings" | "kb">("home");
const side = ref<"left" | "right">("right");
const toast = shallowRef("");
const anchor = ref(0);
const mapTier = shallowRef<MapTier | null>(null);
const size = viewport;

/** Chữ to thì panel rộng ra theo, chậm hơn chữ một chút, để dòng không bị gãy vụn. */
const widen = computed(() => 1 + Math.max(0, settings.textScale - 1) * 0.6);
const width = computed(() => Math.round(Math.min(29 * rem.value * widen.value, size.value.w)));
/** Túi đồ và rương trong PoE2 rộng 370/600 chiều cao cửa sổ. */
const gamePanel = computed(() =>
  Math.min(Math.round((size.value.h * 370) / 600), Math.max(0, size.value.w - width.value)),
);
const edge = computed(() =>
  side.value === "right"
    ? { right: `${gamePanel.value + inset.value}px` }
    : { left: `${gamePanel.value + inset.value}px` },
);

/** Khoảng hở giữa panel và khung túi đồ của game. */
const inset = computed(() => Math.round(rem.value * 0.5));

const HOLD = 2.5;
let peek: { from: { x: number; y: number }; sent: boolean } | null = null;

function onItem(e: ItemEvent) {
  side.value = e.x - window.screenX > size.value.w / 2 ? "right" : "left";
  anchor.value = e.y - window.screenY;
  peek = e.locked ? null : { from: { x: e.x, y: e.y }, sent: false };
  openItem(e.text);
  view.value = check.value ? "item" : "home";
  open.value = true;
}

/** Panel cao thấp tùy món, nên vùng rê chuột phải đi theo khung thật của nó. */
function onPlaced({ top, height }: { top: number; height: number }) {
  if (!peek) return;
  const left =
    side.value === "right"
      ? size.value.w - gamePanel.value - inset.value - width.value
      : gamePanel.value + inset.value;
  bridge().trackArea(
    {
      from: peek.from,
      area: { x: window.screenX + left, y: window.screenY + top, width: width.value, height },
      holdKey: settings.peekMod,
      threshold: HOLD * rem.value,
      dpr: devicePixelRatio,
    },
    peek.sent,
  );
  peek.sent = true;
}

let toastTimer: ReturnType<typeof setTimeout>;
function say(text: string, ms = 5000) {
  toast.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = ""), ms);
}

const peekName = () =>
  settings.peekKey ? `${settings.peekMod} + ${settings.peekKey}` : (settings.lockKey ?? "");

let last: OverlayState = { attached: false, game: false, interactive: false, byKey: false };
function onState(s: OverlayState) {
  if (s.attached && !last.attached)
    say([props.imported && t("imported"), t("attached", { key: peekName() })].filter(Boolean).join(" "));
  if (s.interactive && s.byKey) {
    if (!open.value) view.value = check.value ? "item" : "home";
    open.value = true;
  }
  if (last.interactive && !s.interactive) close();
  interactive.value = s.interactive;
  last = s;
}
/** Lớp màu phủ lên tên map làm OCR có lúc đọc hụt: tooltip còn đó thì giữ nhãn để không nhấp nháy. */
let missed = false;
const maps = computed(() => indexMaps(kbPages.value));
function onMapText(lines: ScreenWord[][]) {
  const found = findMapTier(lines, maps.value);
  if (!found && mapTier.value && sameTooltip(mapTier.value, lines)) return;
  if (!found && lines.length && mapTier.value && !missed) {
    missed = true;
    return;
  }
  missed = false;
  mapTier.value = found;
}
function close() {
  open.value = false;
  closeItem();
}

onMounted(() => {
  const b = bridge();
  b.onItem(onItem);
  b.onState(onState);
  b.onLeave(close);
  b.onCopyFailed(() => say(t("copy.failed"), 3500));
  b.onHotkeyBusy((keys) => say(t("hotkey.busy", { key: keys.join(", ") }), 9000));
  b.onMapText(onMapText);
  b.mounted();
});

// Dán item đã copy, tiện khi thử ngoài game.
addEventListener("paste", (e) => {
  if ((e.target as HTMLElement).closest?.("input, textarea")) return;
  const text = e.clipboardData?.getData("text/plain") ?? "";
  if (!/^(Item Class|Rarity): /.test(text)) return;
  openItem(text);
  view.value = check.value ? "item" : "home";
  void nextTick();
});
</script>
<template>
  <MapTierTag v-if="mapTier && !interactive" :tier="mapTier" />
  <!-- bấm ra ngoài panel là trả chuột về cho game -->
  <div v-if="interactive" class="outside" @mousedown="bridge().focusGame()" />
  <Transition :name="side">
    <div v-if="open" class="place" :style="{ ...edge, width: `${width}px` }">
      <Panel v-model:view="view" :side="side" :width="width" :unit="rem" :anchor="anchor" :interactive="interactive" @placed="onPlaced" />
    </div>
  </Transition>
  <Transition name="toast">
    <p v-if="toast && !open" class="toast cased" aria-hidden="true">{{ toast }}</p>
  </Transition>
  <p class="sr" role="status">{{ open ? "" : toast }}</p>
</template>
<style scoped>
.outside {
  position: absolute;
  inset: 0;
}
.place {
  position: absolute;
  top: 0;
  bottom: 0;
  pointer-events: none;
  will-change: transform, opacity;
}
.left-enter-active,
.right-enter-active {
  transition: transform 0.26s var(--ease), opacity 0.14s;
}
.left-leave-active,
.right-leave-active {
  transition: transform 0.1s ease-in, opacity 0.1s;
}
.left-enter-from,
.left-leave-to {
  transform: translateX(-28px);
  opacity: 0;
}
.right-enter-from,
.right-leave-to {
  transform: translateX(28px);
  opacity: 0;
}
.toast {
  position: absolute !important;
  left: 50%;
  top: 3rem;
  margin: 0;
  max-width: 34rem;
  padding: 0.75rem 1.5rem;
  transform: translateX(-50%);
  text-wrap: balance;
  text-align: center;
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.2s;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
}
</style>
