import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "../shared/bridge";

const on =
  <T>(channel: string) =>
  (cb: (payload: T) => void) => {
    ipcRenderer.on(channel, (_, payload: T) => cb(payload));
  };

const api: Bridge = {
  boot: () => ipcRenderer.invoke("boot"),
  mounted: () => ipcRenderer.send("mounted"),
  save: (s) => ipcRenderer.send("save", s),
  fetch: (url, init) => ipcRenderer.invoke("fetch", url, init),
  trackArea: (a, update) => ipcRenderer.send("track", a, update),
  focusGame: () => ipcRenderer.send("focus-game"),
  typing: (on) => ipcRenderer.send("typing", on),
  openExternal: (url) => ipcRenderer.send("open", url),
  login: () => ipcRenderer.invoke("login"),
  fonts: () => ipcRenderer.invoke("fonts"),
  fontData: (file) => ipcRenderer.invoke("font-data", file),
  openFonts: () => ipcRenderer.send("open-fonts"),
  restart: () => ipcRenderer.send("restart"),
  quit: () => ipcRenderer.send("quit"),
  onItem: on("item"),
  onState: on("state"),
  onLeave: on("leave"),
  onCopyFailed: on("copy-failed"),
  onHotkeyBusy: on("hotkey-busy"),
  onMapText: on("map-text"),
};
contextBridge.exposeInMainWorld("loupe", api);
