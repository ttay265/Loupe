// Tăng số phiên bản và chốt CHANGELOG.
//   npm run release -- patch|minor|major
//   node tools/release.mjs --notes   in ghi chú của phiên bản hiện tại (release.yml dùng)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOG = path.join(ROOT, "CHANGELOG.md");
const OPEN = "## Chưa phát hành";

export function bump(version, kind) {
  const [major, minor, patch] = version.split(".").map(Number);
  if (kind === "major") return `${major + 1}.0.0`;
  if (kind === "minor") return `${major}.${minor + 1}.0`;
  if (kind === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error("Dùng: npm run release -- patch|minor|major");
}
/** Phần nội dung dưới một tiêu đề "## ...", tới tiêu đề kế tiếp. */
export function section(log, heading) {
  const parts = log.replaceAll("\r\n", "\n").split(/^(?=## )/m);
  const found = parts.find((p) => p === heading || p.startsWith(`${heading}\n`) || p.startsWith(`${heading} (`));
  return found?.split("\n").slice(1).join("\n").trim() ?? "";
}
export function close(log, version, date) {
  if (!section(log, OPEN)) throw new Error(`Chưa có dòng nào dưới "${OPEN}" trong CHANGELOG.md`);
  return log.replace(OPEN, `${OPEN}\n\n## ${version} (${date})`);
}

function main(arg) {
  const file = path.join(ROOT, "package.json");
  const { version } = JSON.parse(fs.readFileSync(file, "utf8"));
  const log = fs.readFileSync(LOG, "utf8");
  if (arg === "--notes") {
    const notes = section(log, `## ${version}`);
    if (!notes) throw new Error(`CHANGELOG.md chưa có mục cho ${version}`);
    return console.log(notes);
  }
  const next = bump(version, arg);
  const closed = close(log, next, new Date().toISOString().slice(0, 10));
  for (const name of ["package.json", "package-lock.json"]) {
    const p = path.join(ROOT, name);
    const json = JSON.parse(fs.readFileSync(p, "utf8"));
    json.version = next;
    if (json.packages) json.packages[""].version = next;
    fs.writeFileSync(p, `${JSON.stringify(json, null, 2)}\n`);
  }
  fs.writeFileSync(LOG, closed);
  console.log(next);
}
if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv[2]);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
