// Phím tắt chỉ được đăng ký khi cửa sổ game đang ở trước, nên không giành phím
// của ứng dụng khác. Phần nhấn phím copy phỏng theo Shortcuts của EE2 (MIT).
import { globalShortcut, screen } from "electron";
import { uIOhook, UiohookKey } from "uiohook-napi";
import { isModKey, KeyToElectron } from "../engine/ipc/KeyToCode";
import type { ItemEvent, Settings } from "../shared/bridge";
import { lendClipboard, readItem } from "./clipboard";
import type { Overlay } from "./overlay";

type KeyName = keyof typeof UiohookKey;
interface Binding {
  keys: string;
  run: (keys: string) => void;
}

/** Phím game đang dùng, giành mất thì hỏng thao tác cơ bản. */
const RESERVED = new Set(["Ctrl + C", "Ctrl + V", "Ctrl + A", "Ctrl + F", "Enter", "Escape"]);

export class Hotkeys {
  private bindings: Binding[] = [];
  private live = false;
  private settings!: Settings;
  private warned = "";
  private lastChat = 0;

  constructor(
    private overlay: Overlay,
    private send: {
      item: (e: ItemEvent) => void;
      copyFailed: () => void;
      busy: (keys: string[]) => void;
    },
  ) {}

  update(settings: Settings) {
    this.settings = settings;
    const { peekMod, peekKey, lockKey, overlayKey, hideoutKey } = settings;
    const list: Binding[] = [];
    if (peekKey) list.push({ keys: `${peekMod} + ${peekKey}`, run: (k) => this.copy(k, false) });
    if (lockKey) list.push({ keys: lockKey, run: (k) => this.copy(k, true) });
    list.push({
      keys: overlayKey,
      run: (k) => {
        release(k);
        this.overlay.toggle();
      },
    });
    if (hideoutKey) list.push({ keys: hideoutKey, run: (k) => this.chat(k, "/hideout") });
    const seen = new Set(RESERVED);
    this.bindings = list.filter(({ keys }) => !seen.has(keys) && seen.add(keys));
    this.overlay.setKey(overlayKey);
    if (this.live) {
      this.set(false);
      this.set(true);
    }
  }

  set(active: boolean) {
    if (this.live === active) return;
    this.live = active;
    if (!active) return globalShortcut.unregisterAll();
    const busy = this.bindings
      .filter(({ keys, run }) => !globalShortcut.register(toElectron(keys), () => run(keys)))
      .map((b) => b.keys);
    const note = busy.join();
    if (busy.length && note !== this.warned) this.send.busy(busy);
    this.warned = note;
  }

  /** Một lần bấm gửi đúng một lệnh: đè phím thì hệ điều hành lặp lại liên tục, phải bỏ qua. */
  private chat(keys: string, command: string) {
    const now = Date.now();
    const repeated = now - this.lastChat < 1100;
    this.lastChat = now;
    if (repeated) return;
    release(keys);
    if (!lendClipboard(command, sendChat)) this.lastChat = 0;
  }

  private copy(keys: string, locked: boolean) {
    const at = screen.getCursorScreenPoint();
    const held = locked ? [] : keys.split(" + ").filter(isModKey);
    if (locked) release(keys);
    else for (const k of keys.split(" + ")) if (!isModKey(k)) up(k);

    readItem(() => pressCopy(held), {
      delay: this.settings.copyDelay,
      restore: this.settings.restoreClipboard,
    })
      .then((text) => {
        this.overlay.stopTracking();
        this.send.item({ text: text.replaceAll("\r\n", "\n"), x: at.x, y: at.y, locked });
        if (locked) this.overlay.toOverlay();
      })
      .catch(() => this.send.copyFailed());
  }
}

const up = (key: string) => uIOhook.keyToggle(UiohookKey[key as KeyName], "up");
const release = (keys: string) => keys.split(" + ").reverse().forEach(up);

/** Từ bản 1.0 game copy đủ tier và khoảng roll chỉ với Ctrl + C. */
function pressCopy(held: string[]) {
  // Phím người dùng đang giữ thì để yên: nhả hộ sẽ làm panel tưởng là đã buông tay.
  const ctrl = !held.includes("Ctrl");
  if (ctrl) uIOhook.keyToggle(UiohookKey.Ctrl, "down");
  uIOhook.keyTap(UiohookKey.C);
  if (ctrl) setTimeout(() => up("Ctrl"), 10);
}

/** Trình tự của typeInChat trong EE2: mở chat, dán, gửi, rồi trả lại dòng chat trước đó. */
function sendChat() {
  uIOhook.keyTap(UiohookKey.Enter);
  uIOhook.keyTap(UiohookKey.V, [UiohookKey.Ctrl]);
  uIOhook.keyTap(UiohookKey.Enter);
  uIOhook.keyTap(UiohookKey.Enter);
  uIOhook.keyTap(UiohookKey.ArrowUp);
  uIOhook.keyTap(UiohookKey.ArrowUp);
  uIOhook.keyTap(UiohookKey.Escape);
}

const toElectron = (keys: string) =>
  keys
    .split(" + ")
    .map((k) => KeyToElectron[k as keyof typeof KeyToElectron])
    .join("+");
