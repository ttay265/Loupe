import { describe, expect, it } from "vitest";
import { KB } from "../src/logic/kb";

describe("bảng map Grand Expedition", () => {
  const [page] = KB;
  it("đủ bốn phần, 24 dòng", () => {
    expect(page.sections.map((s) => [s.title, s.rows.length])).toEqual([
      [undefined, 11],
      ["Unique Maps", 4],
      ["Bosses", 4],
      ["Sagas", 5],
    ]);
  });
  it("dòng nào cũng có rating hợp lệ", () => {
    for (const row of page.sections.flatMap((s) => s.rows)) expect(row[3]).toMatch(/^(S|A|B|C|D)\+?( \(.+\))?$/);
  });
});
