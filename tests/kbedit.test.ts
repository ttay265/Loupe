import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { defaultSettings, type Settings } from "@shared/bridge";
import { KB } from "../src/logic/kb";
import { findMapTier, indexMaps } from "../src/logic/maptier";
import { addRow, isEdited, kbPages, removeRow, resetPage, setCell, tidyPages } from "../src/state/kb";
import { initSettings, settings } from "../src/state/settings";

const { title } = KB[0];
const rows = (section = 0) => kbPages.value[0].sections[section].rows;
const lush = () => rows().findIndex((r) => r[0] === "It's Warm");
const screen = (text: string) => [text.split(" ").map((t, i) => ({ text: t, x: i * 100, y: 0, w: 92, h: 20 }))];
const tierOf = (text: string) => findMapTier(screen(text), indexMaps(kbPages.value))?.ratings;

const save = vi.fn<(s: Settings) => void>();
vi.stubGlobal("window", { loupe: { save } });

describe("sửa bảng trong sổ tay", () => {
  beforeEach(() => resetPage(title));

  it("sửa tên map thì nhãn trên bản đồ nhận theo tên mới", () => {
    expect(tierOf("LUSH ISLE")).toEqual(["B"]);
    setCell(title, 0, lush(), 1, "Lush Garden");
    setCell(title, 0, lush(), 3, "S");
    expect(tierOf("LUSH GARDEN")).toEqual(["S"]);
    expect(tierOf("LUSH ISLE")).toBeUndefined();
  });
  it("bảng gốc không bị đụng tới và lấy lại được", () => {
    const before = JSON.stringify(KB);
    setCell(title, 0, 0, 1, "Khác");
    removeRow(title, 1, 0);
    expect(JSON.stringify(KB)).toBe(before);
    expect(isEdited(title)).toBe(true);
    resetPage(title);
    expect(isEdited(title)).toBe(false);
    expect(rows()).toEqual(KB[0].sections[0].rows);
  });
  it("thêm dòng, rồi dọn dòng trống và dấu cách thừa", () => {
    const count = rows().length;
    addRow(title, 0);
    addRow(title, 0);
    setCell(title, 0, count, 1, " New\nMap ");
    tidyPages();
    expect(rows().length).toBe(count + 1);
    expect(rows().at(-1)).toEqual(["", "New Map", "", ""]);
    expect(tierOf("NEW MAP")).toBeUndefined();
  });
  it("lưu xuống máy rồi nạp lại vẫn đúng bảng đã sửa", async () => {
    initSettings(defaultSettings());
    setCell(title, 0, lush(), 1, "Lush Garden");
    addRow(title, 3);
    tidyPages();
    await nextTick();
    const saved = structuredClone(save.mock.lastCall![0]);
    resetPage(title);
    expect(tierOf("LUSH GARDEN")).toBeUndefined();
    Object.assign(settings, saved);
    expect(tierOf("LUSH GARDEN")).toEqual(["B"]);
  });
  it("chỉ mở ra xem thì không lưu gì", () => {
    tidyPages();
    expect(settings.kb).toEqual({});
  });
});
