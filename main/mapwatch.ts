// Khi bản đồ World đang mở thì đọc chữ quanh con trỏ để biết đang rê vào map nào.
// Chỉ nhìn màn hình, không đọc bộ nhớ và không gửi gì vào game.
import { screen, type Rectangle } from "electron";
import { OverlayController } from "electron-overlay-window";
import type { ScreenWord } from "../shared/bridge";
import { ScreenReader } from "./ocr";

/** Đang đánh quái thì chỉ ngó tiêu đề, thưa thôi. */
const IDLE = 700;
const OPEN = 120;

export class MapWatch {
  private reader = new ScreenReader();
  private timer?: ReturnType<typeof setTimeout>;
  private enabled = false;
  private game = false;
  private run = 0;
  private shown = false;

  constructor(private send: (lines: ScreenWord[][]) => void) {}

  enable(on: boolean) {
    if (this.enabled === on) return;
    this.enabled = on;
    if (!on) this.reader.stop();
    this.restart();
  }
  set(game: boolean) {
    if (this.game === game) return;
    this.game = game;
    this.restart();
  }
  stop() {
    this.enable(false);
  }

  private restart() {
    clearTimeout(this.timer);
    const run = ++this.run;
    if (this.enabled && this.game) void this.tick(run);
    else this.show([]);
  }

  private async tick(run: number) {
    const win = OverlayController.targetBounds;
    let open = false;
    if (win.width && win.height) {
      open = isWorldMap(await this.reader.read(headerArea(win)));
      if (run !== this.run) return;
      const lines = open ? await this.reader.read(cursorArea(win, screen.dipToScreenPoint(screen.getCursorScreenPoint()))) : [];
      if (run !== this.run) return;
      this.show(lines.map((l) => l.map((w) => ({ ...w, x: w.x - win.x, y: w.y - win.y }))));
    }
    this.timer = setTimeout(() => void this.tick(run), open ? OPEN : IDLE);
  }

  private show(lines: ScreenWord[][]) {
    if (!lines.length && !this.shown) return;
    this.shown = lines.length > 0;
    this.send(lines);
  }
}

/** Chữ hoa trang trí đầu tiên hay bị đọc hụt nên chỉ cần phần đuôi. */
export const isWorldMap = (lines: ScreenWord[][]) => lines.flat().some((w) => /ORLD$/i.test(w.text));

export const headerArea = (win: Rectangle) =>
  within(win, win.x + win.width / 2 - win.height * 0.15, win.y, win.height * 0.3, win.height * 0.05);

/** Tooltip nằm ngay dưới map, hoặc nhảy lên trên khi map ở sát đáy màn hình. */
export const cursorArea = (win: Rectangle, at: { x: number; y: number }) =>
  within(win, at.x - win.height * 0.4, at.y - win.height * 0.4, win.height * 0.8, win.height * 0.6);

function within(win: Rectangle, x: number, y: number, width: number, height: number): Rectangle {
  const left = Math.round(Math.min(Math.max(x, win.x), win.x + win.width - 1));
  const top = Math.round(Math.min(Math.max(y, win.y), win.y + win.height - 1));
  return {
    x: left,
    y: top,
    width: Math.max(1, Math.round(Math.min(x + width, win.x + win.width)) - left),
    height: Math.max(1, Math.round(Math.min(y + height, win.y + win.height)) - top),
  };
}
