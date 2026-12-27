// Cửa sổ trong suốt phủ lên game. Cách bám cửa sổ và chuyển focus phỏng theo
// OverlayWindow / WidgetAreaTracker của Exiled Exchange 2 (MIT).
import path from "node:path";
import { BrowserWindow, dialog, screen } from "electron";
import { OVERLAY_WINDOW_OPTS, OverlayController } from "electron-overlay-window";
import { uIOhook, type UiohookMouseEvent } from "uiohook-napi";
import type { OverlayState, TrackArea } from "../shared/bridge";
import { openExternal } from "./net";

export class Overlay {
  readonly window: BrowserWindow;
  gameActive = false;
  interactive = false;
  private attached = false;
  private byKey = false;
  private overlayKey = "";
  /** Đang gõ chữ: Shift + Space lúc này là dấu cách, không phải lệnh đóng. Esc vẫn đóng. */
  typing = false;
  private track?: { opts: TrackArea; from: Point; area: Rect; threshold: number };

  constructor(private hooks: { active: (game: boolean) => void }) {
    this.window = new BrowserWindow({
      ...OVERLAY_WINDOW_OPTS,
      width: 800,
      height: 600,
      icon: path.join(import.meta.dirname, "icon.png"),
      webPreferences: {
        preload: path.join(import.meta.dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        spellcheck: false,
        backgroundThrottling: false,
      },
    });
    this.window.webContents.setWindowOpenHandler(({ url }) => {
      openExternal(url);
      return { action: "deny" };
    });
    this.window.webContents.on("will-navigate", (e) => e.preventDefault());
    this.window.webContents.on("before-input-event", (e, input) => {
      if (input.type !== "keyDown") return;
      const combo = comboOf(input);
      if (combo === "Escape" || (combo === this.overlayKey && !(this.typing && combo === "Shift + Space"))) {
        e.preventDefault();
        setImmediate(() => this.toGame());
      } else if (combo === "F12" && process.env.LOUPE_DEV) {
        this.window.webContents.openDevTools({ mode: "detach" });
      }
    });
    uIOhook.on("mousemove", this.onMove);
    uIOhook.on("mousedown", this.onDown);
  }

  attach(title: string) {
    const events = OverlayController.events;
    events.on("focus", () => this.setGame(true));
    events.on("blur", () => this.setGame(false));
    events.on("attach", (e: { hasAccess?: boolean }) => {
      if (e.hasAccess === false) {
        dialog.showErrorBox(
          "Loupe",
          "Path of Exile 2 đang chạy với quyền administrator nên Loupe không bám vào được.\n" +
            "Mở lại Loupe bằng Run as administrator, hoặc chạy game không cần quyền đó.",
        );
        return;
      }
      this.attached = true;
      this.report();
    });
    OverlayController.attachByTitle(this.window, title);
  }

  setKey(key: string) {
    this.overlayKey = key;
  }

  toggle() {
    this.stopTracking();
    if (this.interactive) return this.toGame();
    this.byKey = true;
    this.toOverlay();
  }

  toOverlay() {
    if (this.interactive) return;
    this.interactive = true;
    OverlayController.activateOverlay();
    this.setGame(false, true);
  }

  toGame() {
    this.typing = false;
    this.stopTracking();
    if (!this.interactive) {
      // đang xem nhanh, chưa bấm vào panel: chỉ cần đóng lại
      this.window.webContents.send("leave");
      return;
    }
    this.interactive = false;
    OverlayController.focusTarget();
    this.setGame(true, true);
  }

  private setGame(active: boolean, force = false) {
    if (this.gameActive === active && !force) return;
    this.gameActive = active;
    if (active) this.interactive = false;
    this.hooks.active(active);
    this.report();
  }

  private report() {
    const state: OverlayState = {
      attached: this.attached,
      game: this.gameActive,
      interactive: this.interactive,
      byKey: this.byKey,
    };
    this.byKey = false;
    this.window.webContents.send("state", state);
  }

  // ---- xem nhanh: panel sống theo con trỏ ----

  trackArea(opts: TrackArea, update = false) {
    // Người dùng đã ghim panel hoặc đã đóng nó thì khung mới không còn ý nghĩa.
    if (update && !this.track) return;
    // uIOhook báo tọa độ pixel thật, còn renderer nói bằng DIP.
    const win = process.platform === "win32";
    this.track = {
      opts,
      threshold: opts.threshold * (win ? opts.dpr : 1),
      from: win ? screen.dipToScreenPoint(opts.from) : opts.from,
      area: win ? screen.dipToScreenRect(null, rounded(opts.area)) : opts.area,
    };
  }
  stopTracking() {
    this.track = undefined;
  }

  private onMove = (e: UiohookMouseEvent) => {
    const t = this.track;
    if (!t) return;
    const held = e.ctrlKey ? "Ctrl" : e.altKey ? "Alt" : undefined;
    if (inside(e, t.area)) {
      this.toOverlay();
    } else if (this.interactive) {
      this.toGame();
    } else if (held !== t.opts.holdKey && Math.hypot(e.x - t.from.x, e.y - t.from.y) > t.threshold) {
      this.stopTracking();
      this.window.webContents.send("leave");
    }
  };
  private onDown = (e: UiohookMouseEvent) => {
    if (!this.track || !inside(e, this.track.area)) return;
    // Đã bấm vào panel thì giữ nó mở cho tới khi bấm ra ngoài.
    this.stopTracking();
    this.toOverlay();
  };
}

type Point = { x: number; y: number };
type Rect = Point & { width: number; height: number };

const inside = (p: Point, r: Rect) =>
  p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;
const rounded = (r: Rect): Rect => ({
  x: Math.round(r.x),
  y: Math.round(r.y),
  width: Math.round(r.width),
  height: Math.round(r.height),
});

function comboOf({ code, control, shift, alt }: Electron.Input) {
  const key = code.replace(/^(Key|Digit)/, "");
  return [control && "Ctrl", shift && "Shift", alt && "Alt", key].filter(Boolean).join(" + ");
}
