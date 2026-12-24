import { beforeEach, expect, it, vi } from "vitest";

const board = vi.hoisted(() => ({ text: "" }));
vi.mock("electron", () => ({
  clipboard: { readText: () => board.text, writeText: (t: string) => void (board.text = t) },
}));
import { lendClipboard, readItem } from "../main/clipboard";

const OLD = "Item Class: Rings\nmón cũ";
const NEW = "Item Class: Rings\nmón mới";
beforeEach(() => void (board.text = "của tôi"));
const opts = { delay: 5, restore: true };

it("gửi lệnh chat xong thì trả lại clipboard", async () => {
  let pasted = "";
  expect(lendClipboard("/hideout", () => (pasted = board.text))).toBe(true);
  expect(lendClipboard("/hideout", () => {})).toBe(false);
  await vi.waitFor(() => expect(board.text).toBe("của tôi"));
  expect(pasted).toBe("/hideout");
});

it("check giá ngay sau lệnh chat không đọc nhầm món cũ", async () => {
  board.text = OLD;
  lendClipboard("/hideout", () => {});
  const item = await readItem(() => setTimeout(() => (board.text = NEW), 150), { delay: 5, restore: false });
  expect(item).toBe(NEW);
});

it("đang đọc món đồ thì không chen lệnh chat vào", async () => {
  const reading = readItem(() => setTimeout(() => (board.text = NEW), 30), opts);
  await Promise.resolve();
  expect(lendClipboard("/hideout", () => {})).toBe(false);
  expect(await reading).toBe(NEW);
  expect(board.text).toBe("của tôi");
});
