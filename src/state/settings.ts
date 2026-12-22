import { reactive, toRaw, watch } from "vue";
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
