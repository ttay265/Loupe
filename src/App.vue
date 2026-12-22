<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef } from "vue";
import type { ItemEvent, OverlayState } from "@shared/bridge";
import { bridge } from "./shims/bridge";
import { check, closeItem, openItem } from "./state/check";
import { settings } from "./state/settings";
import { t } from "./i18n";
import Panel from "./ui/Panel.vue";

const props = defineProps<{ imported: boolean; preview?: boolean }>();

const open = ref(false);
const interactive = ref(false);
const view = ref<"item" | "home" | "settings">("home");
const side = ref<"left" | "right">("right");
const toast = shallowRef("");
const size = ref({ w: innerWidth, h: innerHeight });
addEventListener("resize", () => (size.value = { w: innerWidth, h: innerHeight }));

const rem = computed(() => 16 * settings.scale);
const width = computed(() => Math.round(Math.min(27.5 * rem.value, size.value.w)));
/** Túi đồ và rương trong PoE2 rộng 370/600 chiều cao cửa sổ. */
const gamePanel = computed(() =>
  Math.min(Math.round((size.value.h * 370) / 600), Math.max(0, size.value.w - width.value)),
);
const edge = computed(() =>
  side.value === "right"
    ? { right: `${gamePanel.value}px` }
    : { left: `${gamePanel.value}px` },
);

const HOLD = 2.5;
function onItem(e: ItemEvent) {
  const x = e.x - window.screenX;
  side.value = x > size.value.w / 2 ? "right" : "left";
  if (!e.locked) {
    const left =
      side.value === "right"
        ? size.value.w - gamePanel.value - width.value
        : gamePanel.value;
    bridge().trackArea({
      from: { x: e.x, y: e.y },
      area: { x: window.screenX + left, y: window.screenY, width: width.value, height: size.value.h },
      holdKey: settings.peekMod,
      threshold: HOLD * rem.value,
      dpr: devicePixelRatio,
    });
  }
  openItem(e.text);
  view.value = check.value ? "item" : "home";
  open.value = true;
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
    view.value = check.value ? "item" : "home";
    open.value = true;
  }
  if (last.interactive && !s.interactive) close();
  interactive.value = s.interactive;
  last = s;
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
  b.mounted();
});

// Dán item đã copy, tiện khi thử ngoài game.
addEventListener("paste", (e) => {
  if ((e.target as HTMLElement).closest?.("input")) return;
  const text = e.clipboardData?.getData("text/plain") ?? "";
  if (!/^(Item Class|Rarity): /.test(text)) return;
  openItem(text);
  view.value = check.value ? "item" : "home";
  void nextTick();
});
</script>
<template>
  <!-- bấm ra ngoài panel là trả chuột về cho game -->
  <div v-if="interactive" class="outside" @mousedown="bridge().focusGame()" />
  <Transition :name="side">
    <div v-if="open" class="place" :style="{ ...edge, width: `${width}px` }">
      <Panel v-model:view="view" :side="side" :width="width" />
    </div>
  </Transition>
  <Transition name="toast">
    <p v-if="toast && !open" class="toast" role="status">{{ toast }}</p>
  </Transition>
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
  transition: transform 0.18s var(--ease), opacity 0.12s;
}
.left-leave-active,
.right-leave-active {
  transition: transform 0.1s ease-in, opacity 0.1s;
}
.left-enter-from,
.left-leave-to {
  transform: translateX(-20px);
  opacity: 0;
}
.right-enter-from,
.right-leave-to {
  transform: translateX(20px);
  opacity: 0;
}
.toast {
  position: absolute;
  left: 50%;
  top: 3rem;
  margin: 0;
  max-width: 34rem;
  padding: 0.625rem 1rem;
  background: var(--panel);
  border-radius: 6px;
  box-shadow: 0 4px 20px rgb(0 0 0 / 0.5);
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
