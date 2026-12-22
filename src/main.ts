import { Settings as Luxon } from "luxon";
import { createApp, watch, watchEffect } from "vue";
import { CATALYST_TYPES, init } from "@/assets/data";
import "./style.css";
import App from "./App.vue";
import { bridge } from "./shims/bridge";
import { loadRates } from "./shims/Prices";
import { loadLeagues } from "./state/leagues";
import { initSettings, settings } from "./state/settings";

if (import.meta.env.MODE === "preview-ui") await import("../tests/mock/bridge");

const boot = await bridge().boot();
initSettings(boot.settings);
watchEffect(() => {
  document.documentElement.style.fontSize = `${16 * settings.scale}px`;
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.lang = settings.uiLang;
  Luxon.defaultLocale = settings.uiLang;
});

// init() còn chờ tải danh sách mod từ trang trade; data đi kèm app đã đủ để
// check, nên không bắt người dùng đợi mạng.
const loading = init("en");
await Promise.race([loading, dataReady()]);
createApp(App, { imported: boot.importedFromEE2 }).mount("#app");
void loadLeagues();
watch(() => settings.leagueId, () => void loadRates(), { immediate: true });

async function dataReady() {
  while (!CATALYST_TYPES.Normal.length) await new Promise((r) => setTimeout(r, 20));
}
