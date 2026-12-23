import { Settings as Luxon } from "luxon";
import { createApp, watch, watchEffect } from "vue";
import { CATALYST_TYPES, init } from "@/assets/data";
import "./fonts";
import "./style.css";
import App from "./App.vue";
import { bridge } from "./shims/bridge";
import { loadRates } from "./shims/Prices";
import { faces, initFonts } from "./state/fonts";
import { loadLeagues } from "./state/leagues";
import { initSettings, rem, settings } from "./state/settings";

if (import.meta.env.MODE === "preview-ui") await import("../tests/mock/bridge");

const boot = await bridge().boot();
initSettings(boot.settings);
initFonts();
watchEffect(() => {
  const root = document.documentElement;
  root.style.fontSize = `${rem.value}px`;
  root.style.setProperty("--text-scale", String(settings.textScale));
  root.style.setProperty("--f-game", faces.value.game);
  root.style.setProperty("--f-title", faces.value.title);
  root.style.setProperty("--f-body", faces.value.body);
  // font tiêu đề được canh theo Grenze, thấp hơn Archivo chừng này
  root.style.setProperty("--body-fit", faces.value.bodyIsGame ? "1.13" : "1");
  root.dataset.theme = settings.theme;
  root.toggleAttribute("data-calm", settings.calm);
  root.lang = settings.uiLang;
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
