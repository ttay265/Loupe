// Phỏng theo HostClipboard của Awakened PoE Trade / Exiled Exchange 2 (MIT).
import { clipboard } from "electron";

const STEP = 24;
const LIMIT = 500;
const isItem = (text: string) =>
  /^(Item Class|Rarity): |^(Класс предмета|Classe d'objet|Gegenstandsklasse|Classe do Item|Clase de objeto|아이템 종류|物品種類|物品类别|アイテムクラス|ชนิดไอเทม): /.test(text);

let reading: Promise<string> | undefined;

/** Bấm phím copy trong game rồi đợi text món đồ hiện ra trong clipboard. */
export function readItem(pressCopy: () => void, opts: { delay: number; restore: boolean }) {
  return (reading ??= read(pressCopy, opts).finally(() => (reading = undefined)));
}

async function read(pressCopy: () => void, { delay, restore }: { delay: number; restore: boolean }) {
  await lent; // vừa gửi lệnh chat: đợi trả clipboard, không thì đọc nhầm món cũ
  let before = clipboard.readText();
  if (isItem(before)) {
    // Text cũ còn đó thì không phân biệt được với text mới.
    before = "";
    clipboard.writeText("");
  }
  pressCopy();
  await sleep(delay);
  for (let waited = delay; waited < LIMIT; waited += STEP) {
    const text = clipboard.readText();
    if (isItem(text)) {
      if (restore) clipboard.writeText(before);
      return text;
    }
    await sleep(STEP);
  }
  if (restore) clipboard.writeText(before);
  throw new Error("no item text");
}

let lent: Promise<void> | undefined;

/** Mượn clipboard để dán một đoạn vào game rồi trả lại như cũ. Trả về false nếu clipboard đang bận. */
export function lendClipboard(text: string, paste: () => void) {
  if (lent || reading) return false;
  const before = clipboard.readText();
  clipboard.writeText(text);
  paste();
  lent = sleep(120).then(() => {
    if (clipboard.readText() === text) clipboard.writeText(before);
    lent = undefined;
  });
  return true;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
