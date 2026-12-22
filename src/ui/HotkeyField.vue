<script setup lang="ts">
import { ref } from "vue";
import { t } from "../i18n";
import { KeyToCode } from "@ipc/KeyToCode";

const props = defineProps<{ modelValue: string | null; single?: boolean; clearable?: boolean }>();
const emit = defineEmits<{ "update:modelValue": [string | null] }>();
const waiting = ref(false);

function press(e: KeyboardEvent) {
  if (!waiting.value) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.key === "Escape") return stop();
  if (props.clearable && (e.key === "Backspace" || e.key === "Delete")) {
    emit("update:modelValue", null);
    return stop();
  }
  let key = e.code.replace(/^(Key|Digit)/, "");
  if (/^(Control|Shift|Alt|Meta|OS)/.test(key) || !(key in KeyToCode)) return;
  if (!props.single) {
    const mods = [e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt"].filter(Boolean);
    if (!mods.length && !/^F\d+$/.test(key)) return;
    key = [...mods, key].join(" + ");
  }
  emit("update:modelValue", key);
  stop();
}
const stop = () => (waiting.value = false);
</script>
<template>
  <button type="button" class="btn key" :class="{ waiting }" @click="waiting = true" @keydown="press" @blur="stop">
    {{ waiting ? t("set.press") : (modelValue ?? t("set.none")) }}
  </button>
</template>
<style scoped>
.key {
  min-width: 5.5rem;
  text-align: center;
}
.waiting {
  color: var(--mint);
}
</style>
