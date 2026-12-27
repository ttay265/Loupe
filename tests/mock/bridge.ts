// Cầu nối giả để mở giao diện trong trình duyệt thường: npm run preview-ui
import { defaultSettings, type Bridge, type ItemEvent, type OverlayState, type ScreenWord } from "@shared/bridge";
import tradeItems from "../fixtures/trade-items.json?raw";
import tradeStats from "../fixtures/trade-stats.json?raw";
import { mockTrade, type MockWorld } from "./trade";

let onItem: (e: ItemEvent) => void = () => {};
let onState: (e: OverlayState) => void = () => {};
let onMapText: (lines: ScreenWord[][]) => void = () => {};
const world: MockWorld = { item: "", price: 100 };
const delay = Number(new URLSearchParams(location.search).get("delay") ?? 120);
const calls: Array<{ url: string; body?: string }> = [];

const fake: Bridge = {
  async boot() {
    const q = new URLSearchParams(location.search);
    return {
      version: "preview",
      importedFromEE2: false,
      settings: { ...defaultSettings(), uiLang: q.get("lang") === "en" ? "en" : "vi", theme: (q.get("theme") ?? "verdigris") as "verdigris", font: q.get("font") ?? "grenze", fontEverywhere: q.has("wide"), textScale: Number(q.get("text") ?? 1), scale: Number(q.get("scale") ?? 1) },
    };
  },
  mounted() {},
  save() {},
  async fetch(url, init) {
    calls.push({ url, body: init?.body });
    if (!url.includes("/data/")) await new Promise((r) => setTimeout(r, delay));
    if (mock.fail) return mock.fail;
    return mockTrade(url, init?.body, world, { items: tradeItems, stats: tradeStats });
  },
  trackArea() {},
  typing(on) {
    mock.typing = on;
  },
  focusGame() {
    onState({ attached: true, game: true, interactive: true, byKey: false });
    onState({ attached: true, game: true, interactive: false, byKey: false });
  },
  openExternal(url) {
    calls.push({ url });
  },
  async login() {},
  async fonts() {
    return Object.keys(mock.fonts);
  },
  async fontData(file) {
    return mock.fonts[file] ?? null;
  },
  openFonts() {},
  restart() {},
  quit() {},
  onItem: (cb) => (onItem = cb),
  onState: (cb) => (onState = cb),
  onCopyFailed() {},
  onLeave() {},
  onHotkeyBusy() {},
  onMapText: (cb) => (onMapText = cb),
};

const mock = {
  fonts: {} as Record<string, Uint8Array>,
  calls,
  world,
  typing: false,
  fail: null as null | Awaited<ReturnType<Bridge["fetch"]>>,
  check(text: string, price: number, opts: Partial<MockWorld> & { x?: number; y?: number; locked?: boolean } = {}) {
    delete world.maxFilters;
    delete world.sellers;
    delete world.traded;
    delete world.change;
    delete world.mods;
    Object.assign(world, { item: text, price }, opts);
    onState({ attached: true, game: false, interactive: opts.locked ?? true, byKey: false });
    onItem({ text, x: opts.x ?? innerWidth - 200, y: opts.y ?? 400, locked: opts.locked ?? true });
  },
  mapText(lines: ScreenWord[][]) {
    onMapText(lines);
  },
  overlay() {
    onState({ attached: true, game: false, interactive: true, byKey: true });
  },
};
Object.assign(window, { loupe: fake, mock });
