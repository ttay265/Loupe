import path from "node:path";
import { pathToFileURL } from "node:url";
import { app, ipcMain, Menu, nativeImage, net, protocol, shell, Tray } from "electron";
import { uIOhook } from "uiohook-napi";
import type { BootInfo, ItemEvent, Settings, TrackArea } from "../shared/bridge";
import { listFonts, openFonts, readFont } from "./fonts";
import { Hotkeys } from "./hotkeys";
import { MapWatch } from "./mapwatch";
import { fixCloudflareCookies, login, openExternal, proxy } from "./net";
import { Overlay } from "./overlay";
import { flushSettings, loadSettings, saveSettings } from "./settings";

app.setName("Loupe");
if (process.env.LOUPE_HOME) app.setPath("userData", process.env.LOUPE_HOME);
if (!app.requestSingleInstanceLock()) app.exit();

const { settings: initial, imported } = loadSettings();
let settings = initial;
if (!settings.gpu || process.argv.includes("--no-gpu")) app.disableHardwareAcceleration();
// Máy thử nghiệm chạy bằng root hoặc wine thì Chromium không bật được sandbox.
if (!process.argv.includes("--no-sandbox")) app.enableSandbox();

protocol.registerSchemesAsPrivileged([
  { scheme: "loupe", privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } },
]);

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: https://web.poecdn.com",
  "style-src 'self' 'unsafe-inline'",
].join("; ");

let tray: Tray | undefined;

void app.whenReady().then(() => {
  const ui = path.join(import.meta.dirname, "ui");
  protocol.handle("loupe", (req) => {
    const file = path.normalize(path.join(ui, decodeURIComponent(new URL(req.url).pathname)));
    if (!file.startsWith(ui + path.sep)) return new Response(null, { status: 403 });
    return net.fetch(pathToFileURL(file).href).then((res) => {
      if (!file.endsWith(".html")) return res;
      return new Response(res.body, {
        headers: { "content-type": "text/html", "content-security-policy": CSP },
      });
    });
  });
  fixCloudflareCookies();

  // Người dùng có thể bấm phím trước khi giao diện nạp xong.
  let ready = false;
  const queue: Array<[string, unknown]> = [];
  const send = (channel: string, payload?: unknown) =>
    ready ? overlay.window.webContents.send(channel, payload) : void queue.push([channel, payload]);

  const mapWatch = new MapWatch((lines) => send("map-text", lines));
  const overlay = new Overlay({
    active: (game) => {
      hotkeys.set(game);
      mapWatch.set(game);
    },
  });
  const hotkeys = new Hotkeys(overlay, {
    item: (e: ItemEvent) => send("item", e),
    copyFailed: () => send("copy-failed"),
    busy: (keys) => send("hotkey-busy", keys),
  });
  hotkeys.update(settings);
  mapWatch.enable(settings.mapTier);
  app.on("will-quit", () => mapWatch.stop());

  ipcMain.handle("boot", (): BootInfo => ({
    version: app.getVersion(),
    settings,
    importedFromEE2: imported,
  }));
  ipcMain.handle("fetch", (_, url: string, init) => proxy(url, init));
  ipcMain.handle("login", () => {
    overlay.toGame(); // không thì lớp phủ nằm đè lên cửa sổ đăng nhập
    return login();
  });
  ipcMain.handle("fonts", () => listFonts());
  ipcMain.handle("font-data", (_, file: string) => readFont(file));
  ipcMain.on("open-fonts", () => {
    overlay.toGame();
    openFonts();
  });
  ipcMain.on("save", (_, next: Settings) => {
    settings = next;
    saveSettings(next);
    hotkeys.update(next);
    mapWatch.enable(next.mapTier);
  });
  ipcMain.on("track", (_, area: TrackArea, update?: boolean) => overlay.trackArea(area, update));
  ipcMain.on("focus-game", () => overlay.toGame());
  ipcMain.on("typing", (_, on: boolean) => (overlay.typing = on));
  ipcMain.on("open", (_, url: string) => openExternal(url));
  ipcMain.on("restart", restart);
  ipcMain.on("quit", () => app.quit());

  tray = new Tray(nativeImage.createFromPath(path.join(import.meta.dirname, "icon.png")).resize({ width: 16, height: 16 }));
  tray.setToolTip("Loupe");
  const rebuildTray = () =>
    tray!.setContextMenu(
      Menu.buildFromTemplate([
        { label: `Mở trong game: ${settings.overlayKey}`, enabled: false },
        {
          label: "Dùng GPU (tắt nếu màn hình nháy hoặc đen)",
          type: "checkbox",
          checked: settings.gpu,
          click: () => {
            settings = { ...settings, gpu: !settings.gpu };
            saveSettings(settings);
            restart();
          },
        },
        { label: "Mở thư mục cài đặt", click: () => void shell.openPath(app.getPath("userData")) },
        { type: "separator" },
        { label: "Thoát", click: () => app.quit() },
      ]),
    );
  rebuildTray();

  let attached = false;
  ipcMain.on("mounted", () => {
    ready = true;
    for (const [channel, payload] of queue.splice(0)) send(channel, payload);
    if (!attached) overlay.attach(settings.windowTitle);
    attached = true;
  });
  void overlay.window.loadURL("loupe://app/index.html");
  uIOhook.start();
});

function restart() {
  flushSettings();
  app.relaunch();
  app.exit();
}

app.on("before-quit", flushSettings);
app.on("will-quit", () => uIOhook.stop());
app.on("window-all-closed", () => app.quit());
