// Engine đọc chữ và tier của từng mod nhưng bỏ mất cờ (fractured, desecrated...)
// và cả bondedMods. File này đọc riêng hai thứ đó từ response của trang trade.
// Không import engine ở đây: shims/IPC.ts dùng nó trong lúc engine còn đang nạp.

export type Mark = "fractured" | "desecrated" | "forgemark" | "breach" | "mutated" | "crafted";
export const MARK_NAMES: Record<Mark, string> = {
  fractured: "Fractured",
  desecrated: "Desecrated",
  forgemark: "Forgemark",
  breach: "Breach",
  mutated: "Mutated",
  crafted: "Crafted",
};
/** Bỏ trùng, xếp theo MARK_NAMES: mod có nhiều nhãn thì màu theo nhãn đứng trước. */
export const tidy = (marks: Mark[]) => (Object.keys(MARK_NAMES) as Mark[]).filter((m) => marks.includes(m));
/** Tên cờ của trang trade. */
const FLAGS: Array<[flag: string, mark: Mark]> = [
  ["fractured", "fractured"],
  ["desecrated", "desecrated"],
  ["forgemark", "forgemark"],
  ["forgemarked", "forgemark"],
  ["breach", "breach"],
  ["mutated", "mutated"],
  ["crafted", "crafted"],
];

const LISTS = [
  "enchantMods", "runeMods", "implicitMods", "explicitMods",
  "fracturedMods", "mutatedMods", "desecratedMods", "craftedMods",
] as const;
export type List = (typeof LISTS)[number];

/** Phần của response mà engine không giữ lại, theo từng món. */
export interface ModNotes {
  /** Cùng thứ tự với mảng mod cùng tên của engine. */
  marks: Partial<Record<List, Mark[][]>>;
  /** Chữ gốc, còn nguyên [Mã|Chữ]. */
  bonded: string[];
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
const listOf = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

function marksOf(mod: unknown): Mark[] {
  const flags = isRecord(mod) && isRecord(mod.flags) ? mod.flags : {};
  return tidy(FLAGS.filter(([flag]) => flags[flag]).map(([, mark]) => mark));
}
function textOf(mod: unknown) {
  const text = isRecord(mod) ? mod.description : mod;
  return typeof text === "string" ? text : "";
}

/**
 * Đọc body của /api/trade2/fetch. Body lạ thì trả về rỗng chứ không báo lỗi.
 * Món không có cờ nào vẫn có mặt, để đè lên cờ cũ của cùng id.
 */
export function readNotes(body: string): Map<string, ModNotes> {
  const out = new Map<string, ModNotes>();
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return out;
  }
  for (const entry of listOf(isRecord(data) && data.result)) {
    if (!isRecord(entry) || typeof entry.id !== "string" || !isRecord(entry.item)) continue;
    const { item } = entry;
    const notes: ModNotes = { marks: {}, bonded: listOf(item.bondedMods).map(textOf).filter(Boolean) };
    for (const list of LISTS) {
      const marks = listOf(item[list]).map(marksOf);
      if (marks.some((m) => m.length)) notes.marks[list] = marks;
    }
    out.set(entry.id, notes);
  }
  return out;
}
