import { computed, reactive, ref, toRaw, watch } from "vue";
import { defaultSettings, type Settings } from "@shared/bridge";
import { bridge } from "../shims/bridge";

export const settings = reactive<Settings>(defaultSettings());

export function initSettings(loaded: Settings) {
  Object.assign(settings, defaultSettings(), loaded);
  watch(
    settings,
    () => bridge().save(structuredClone(toRaw(settings))),
    { deep: true },
  );
}

export const viewport = ref({ w: 1920, h: 1080 });
if (typeof innerWidth === "number") {
  const read = () => (viewport.value = { w: innerWidth, h: innerHeight });
  read();
  addEventListener("resize", read);
}

const reduced = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : undefined;
/** Người dùng (hoặc Windows) muốn ít chuyển động. */
export const calm = () => settings.calm || Boolean(reduced?.matches);

/** Màn hình càng cao thì panel càng lớn, nhưng chậm hơn tỷ lệ thật. */
export const rem = computed(() => {
  const auto = Math.min(1.5, Math.max(0.85, (viewport.value.h / 1080) ** 0.4));
  return Math.round(16 * auto * settings.scale * 4) / 4;
});
