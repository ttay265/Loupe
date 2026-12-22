// Dựng chỉ mục nhị phân cho data (cùng định dạng mà engine/src/assets/data đọc).
import fnv1a from "@sindresorhus/fnv1a";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/data");
const hash = (s) => Number(fnv1a(s, { size: 32 }));

function* lines(file) {
  const text = fs.readFileSync(file, "utf8");
  let start = 0;
  while (start < text.length) {
    let end = text.indexOf("\n", start);
    if (end === -1) end = text.length;
    if (end > start) yield [JSON.parse(text.slice(start, end)), start];
    start = end + 1;
  }
}
function write(file, rows) {
  rows.sort((a, b) => a[0] - b[0]);
  fs.writeFileSync(file, new Uint32Array(rows.flat()));
}

for (const lang of fs.readdirSync(DATA)) {
  const dir = path.join(DATA, lang);
  if (!fs.statSync(dir).isDirectory()) continue;

  const refs = [];
  const matchers = [];
  for (const [row, start] of lines(path.join(dir, "stats.ndjson"))) {
    for (const stat of "stats" in row ? row.stats : [row]) {
      refs.push([hash(stat.ref), start]);
      for (const m of stat.matchers) matchers.push([hash(m.advanced ?? m.string), start]);
    }
  }
  write(path.join(dir, "stats-ref.index.bin"), refs);
  write(path.join(dir, "stats-matcher.index.bin"), matchers);

  const seen = new Map();
  for (const [item, start] of lines(path.join(dir, "items.ndjson"))) {
    const key = `${item.namespace}::${item.refName}`;
    if (!seen.has(key))
      seen.set(key, [hash(`${item.namespace}::${item.name}`), hash(key), start]);
  }
  const rows = [...seen.values()];
  write(path.join(dir, "items-name.index.bin"), rows.map((r) => [r[0], r[2]]));
  write(path.join(dir, "items-ref.index.bin"), rows.map((r) => [r[1], r[2]]));
}
