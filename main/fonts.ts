// Font người dùng tự thêm: bỏ file vào thư mục "fonts" cạnh cài đặt.
import fs from "node:fs";
import path from "node:path";
import { app, shell } from "electron";

const dir = () => path.join(app.getPath("userData"), "fonts");
const LIMIT = 20 * 1024 * 1024;

export function listFonts(): string[] {
  try {
    return fs.readdirSync(dir()).filter((f) => /\.(ttf|otf|woff2?)$/i.test(f)).slice(0, 40);
  } catch {
    return [];
  }
}
/** Chỉ đọc file có trong danh sách, nên tên lạ không ra khỏi thư mục được. */
export function readFont(name: string): Uint8Array | null {
  if (!listFonts().includes(name)) return null;
  const file = path.join(dir(), name);
  return fs.statSync(file).size > LIMIT ? null : fs.readFileSync(file);
}
export function openFonts() {
  fs.mkdirSync(dir(), { recursive: true });
  void shell.openPath(dir());
}
