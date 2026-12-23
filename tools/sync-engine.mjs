// Lấy parser + data + trade query của Exiled Exchange 2 (MIT) về thư mục engine/.
//   npm run sync-engine                 -> clone bản mới nhất từ GitHub
//   npm run sync-engine -- D:\code\ee2  -> dùng bản có sẵn trên máy
// Không sửa tay file nào trong engine/: mọi khác biệt nằm ở src/shims.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO = "https://github.com/Kvan7/Exiled-Exchange-2.git";

const SOURCE = [
  "parser",
  "assets/data/index.ts",
  "assets/data/interfaces.ts",
  "assets/client-string-loader.ts",
  "web/background/TradeData.ts",
  "web/price-check/item-editor/augment.ts",
  "web/price-check/filters",
  "web/price-check/trade",
  "web/price-check/trends/getDetailsId.ts",
];
const LANGS = ["en"];
const DATA_FILES = ["client_strings.js", "items.ndjson", "stats.ndjson"];

let src = process.argv[2];
let tmp;
if (!src) {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ee2-"));
  execFileSync("git", ["clone", "--depth", "1", REPO, tmp], { stdio: "inherit" });
  src = tmp;
}

const from = path.join(src, "renderer/src");
const to = path.join(ROOT, "engine/src");
fs.rmSync(to, { recursive: true, force: true });
for (const entry of SOURCE) {
  fs.cpSync(path.join(from, entry), path.join(to, entry), {
    recursive: true,
    filter: (f) => !f.endsWith(".vue"),
  });
}
fs.cpSync(path.join(src, "ipc"), path.join(ROOT, "engine/ipc"), { recursive: true });
fs.copyFileSync(path.join(src, "LICENSE"), path.join(ROOT, "engine/LICENSE"));

const dataFrom = path.join(src, "renderer/public/data");
const dataTo = path.join(ROOT, "public/data");
fs.rmSync(dataTo, { recursive: true, force: true });
for (const lang of LANGS) {
  fs.mkdirSync(path.join(dataTo, lang), { recursive: true });
  for (const f of DATA_FILES)
    fs.copyFileSync(path.join(dataFrom, lang, f), path.join(dataTo, lang, f));
}
fs.copyFileSync(path.join(dataFrom, "item-drop.json"), path.join(dataTo, "item-drop.json"));
// Engine có đọc file này, nhưng danh sách người ủng hộ là của EE2 nên không chép theo.
fs.writeFileSync(path.join(dataTo, "patrons.json"), "[]\n");

const commit = execFileSync("git", ["-C", src, "rev-parse", "HEAD"]).toString().trim();
const date = execFileSync("git", ["-C", src, "log", "-1", "--format=%cs"]).toString().trim();
fs.writeFileSync(
  path.join(ROOT, "engine/UPSTREAM.json"),
  JSON.stringify({ repo: REPO, commit, date }, null, 2) + "\n",
);
if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
console.log(`engine/ <- Exiled Exchange 2 @ ${commit.slice(0, 8)} (${date})`);
