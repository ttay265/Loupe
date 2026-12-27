import type { ScreenWord } from "@shared/bridge";
import { KB, type KbPage } from "./kb";

export interface MapTier {
  map: string;
  ratings: string[];
  x: number;
  y: number;
  w: number;
  h: number;
  /** Hai mép tooltip, ước theo dòng dài nhất nằm cùng trục giữa với tên map. */
  left: number;
  right: number;
  /** Các dòng khác của cùng tooltip, để biết nó còn mở khi tên map bị đọc hụt. */
  rest: ScreenWord[][];
}

const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

type Maps = Map<string, { map: string; ratings: string[] }>;

export function indexMaps(pages: KbPage[]): Maps {
  const maps: Maps = new Map();
  for (const row of pages.flatMap((p) => p.sections.flatMap((s) => s.rows))) {
    const [, map, , rating] = row.map((cell) => cell.trim());
    if (letters(map).length < 3 || !rating) continue;
    const entry = maps.get(letters(map)) ?? { map, ratings: [] };
    if (!entry.ratings.includes(rating)) entry.ratings.push(rating);
    maps.set(letters(map), entry);
  }
  return maps;
}
const original = indexMaps(KB);

/** Tìm tên map trong chữ đọc được: phải viết hoa như tiêu đề và đứng riêng, không dính chữ khác. */
export function findMapTier(lines: ScreenWord[][], maps = original): MapTier | null {
  for (const line of lines)
    for (let from = 0; from < line.length; from++)
      for (let to = from + 1; to <= Math.min(line.length, from + 5); to++) {
        const words = line.slice(from, to);
        const text = words.map((w) => w.text).join("");
        const entry = lookup(letters(text), maps);
        if (!entry || !shouted(text)) continue;
        if (touching(line[from - 1], words[0]) || touching(words.at(-1), line[to])) continue;
        const x = Math.min(...words.map((w) => w.x));
        const y = Math.min(...words.map((w) => w.y));
        const box = {
          x,
          y,
          w: Math.max(...words.map((w) => w.x + w.w)) - x,
          h: Math.max(...words.map((w) => w.y + w.h)) - y,
        };
        return { ...entry, ...box, ...edges(lines, box) };
      }
  return null;
}

function edges(lines: ScreenWord[][], { x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const middle = x + w / 2;
  const rest: ScreenWord[][] = [];
  let half = w / 2 + h * 7;
  let bottom = y + h;
  const below = lines.filter((l) => l.length && l[0].y > bottom).sort((a, b) => a[0].y - b[0].y);
  for (const line of below) {
    const from = line[0].x;
    const last = line.at(-1)!;
    const to = last.x + last.w;
    if (Math.abs((from + to) / 2 - middle) > h * 2.5) continue;
    if (line[0].y - bottom > h * 3) break;
    bottom = line[0].y + line[0].h;
    rest.push(line);
    // đọc sót từ đầu hay cuối dòng thì phía còn lại vẫn đúng
    half = Math.max(half, Math.max(middle - from, to - middle) + h * 1.5);
  }
  return { left: Math.round(middle - half), right: Math.round(middle + half), rest };
}

const say = (line: ScreenWord[]) => letters(line.map((w) => w.text).join(""));

/** Tooltip lúc trước vẫn nằm nguyên chỗ cũ. */
export const sameTooltip = ({ rest, h }: MapTier, lines: ScreenWord[][]) =>
  rest.some((a) =>
    lines.some((b) => say(b) === say(a) && Math.abs(a[0].x - b[0].x) < h / 2 && Math.abs(a[0].y - b[0].y) < h / 2),
  );

/** Tên càng dài càng được phép đọc sai vài chữ. */
function lookup(text: string, maps: Maps) {
  const exact = maps.get(text);
  if (exact) return exact;
  for (const [name, entry] of maps) {
    const slack = Math.floor(name.length / 6);
    if (Math.abs(name.length - text.length) <= slack && distance(name, text) <= slack) return entry;
  }
}

const shouted = (s: string) => s.replace(/[^A-Z]/g, "").length > letters(s).length * 0.6;

const touching = (a?: ScreenWord, b?: ScreenWord) =>
  !!a && !!b && letters(a.text + b.text).length > 0 && b.x - (a.x + a.w) < Math.max(a.h, b.h) * 0.8;

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length];
}
