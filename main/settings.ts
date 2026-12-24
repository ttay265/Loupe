import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import { defaultSettings, type ListingType, type Settings } from "../shared/bridge";

const file = () => path.join(app.getPath("userData"), "settings.json");
const ee2File = () =>
  path.join(app.getPath("appData"), "exiled-exchange-2", "apt-data", "config.json");

export function loadSettings(): { settings: Settings; imported: boolean } {
  const saved = readJson(file());
  if (saved) return { settings: { ...defaultSettings(), ...saved } as Settings, imported: false };
  const ee2 = readJson(ee2File());
  if (ee2) return { settings: fromEE2(ee2), imported: true };
  return { settings: defaultSettings(), imported: false };
}

let pending: ReturnType<typeof setTimeout> | undefined;
let latest: Settings | undefined;
export function saveSettings(settings: Settings) {
  latest = settings;
  clearTimeout(pending);
  pending = setTimeout(flushSettings, 300);
}
export function flushSettings() {
  clearTimeout(pending);
  if (!latest) return;
  const target = file();
  fs.mkdirSync(path.dirname(target), { recursive: true });
  // Ghi ra file tạm rồi đổi tên, tắt máy giữa chừng cũng không hỏng cài đặt.
  fs.writeFileSync(`${target}.tmp`, JSON.stringify(latest, null, 2));
  fs.renameSync(`${target}.tmp`, target);
  latest = undefined;
}

type Loose = Record<string, unknown>;
function readJson(p: string): Loose | null {
  try {
    const data = JSON.parse(fs.readFileSync(p, "utf8"));
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

/** Chỉ đọc config của EE2, không bao giờ ghi vào đó. */
export function fromEE2(cfg: Loose): Settings {
  const out = defaultSettings();
  const widgets = Array.isArray(cfg.widgets) ? (cfg.widgets as Loose[]) : [];
  const pc = widgets.find((w) => w.wmType === "price-check") ?? {};
  const text = (v: unknown) => (typeof v === "string" && v ? v : undefined);

  out.leagueId = text(cfg.leagueId) ?? null;
  out.windowTitle = text(cfg.windowTitle) ?? out.windowTitle;
  out.accountName = text(cfg.accountName) ?? "";
  out.overlayKey = text(cfg.overlayKey) ?? out.overlayKey;
  if (pc.hotkeyHold === "Ctrl" || pc.hotkeyHold === "Alt") out.peekMod = pc.hotkeyHold;
  if ("hotkey" in pc) out.peekKey = text(pc.hotkey) ?? null;
  if ("hotkeyLocked" in pc) out.lockKey = text(pc.hotkeyLocked) ?? null;
  const commands = Array.isArray(cfg.commands) ? (cfg.commands as Loose[]) : [];
  const home = commands.find((c) => c.text === "/hideout");
  if (home) out.hideoutKey = text(home.hotkey) ?? null;
  if (["securable", "available", "online", "any"].includes(pc.listingType as string))
    out.listing = pc.listingType as ListingType;
  if (pc.coreCurrency === "chaos") out.coreCurrency = "chaos";
  if (typeof pc.searchStatRange === "number")
    out.tolerance = Math.min(40, Math.max(0, pc.searchStatRange));
  if (typeof pc.initialDelay === "number") out.copyDelay = pc.initialDelay;
  if (typeof cfg.restoreClipboard === "boolean") out.restoreClipboard = cfg.restoreClipboard;
  return out;
}
