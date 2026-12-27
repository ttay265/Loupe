import { describe, expect, it, vi } from "vitest";
import { findMapTier, sameTooltip } from "../src/logic/maptier";

vi.mock("electron", () => ({ screen: {} }));
vi.mock("electron-overlay-window", () => ({ OverlayController: {} }));
const { cursorArea, headerArea, isWorldMap } = await import("../main/mapwatch");
const { parseWords } = await import("../main/ocr");

/** Mỗi chữ rộng 10, cách nhau 8, cao 20. */
const line = (text: string, gap = 8) => {
  let x = 100;
  return text.split(" ").map((t) => {
    const word = { text: t, x, y: 50, w: t.length * 10, h: 20 };
    x += word.w + gap;
    return word;
  });
};

describe("tìm tier của map trong chữ đọc được", () => {
  it("nhận ra map trong tooltip và khoanh đúng cả tên", () => {
    const found = findMapTier([line("STAGNANT BASIN"), line("BIOME: OCEAN")]);
    expect(found).toMatchObject({ map: "Stagnant Basin", ratings: ["A"], x: 100, y: 50, w: 138, h: 20 });
  });
  it("dải màu rộng theo dòng dài nhất của tooltip, không theo chữ ở chỗ khác", () => {
    const row = (x: number, y: number, w: number) => [{ text: "MODS", x, y, w, h: 20 }];
    const name = line("STAGNANT BASIN");
    expect(findMapTier([name])).toMatchObject({ left: -40, right: 378 });
    expect(findMapTier([name, row(-131, 90, 600), row(700, 95, 900)])).toMatchObject({ left: -161, right: 499 });
    expect(findMapTier([name, row(-51, 90, 520)])).toMatchObject({ left: -161, right: 499 });
    expect(findMapTier([name, row(-431, 400, 1200)])).toMatchObject({ left: -40, right: 378 });
  });
  it("đọc sai một chữ vẫn nhận ra", () => {
    expect(findMapTier([line("STAGNANT 8ASIN")])?.map).toBe("Stagnant Basin");
    expect(findMapTier([line("FRIGIDBLUFFS")])?.map).toBe("Frigid Bluffs");
  });
  it("nhãn của chính mình nằm cạnh tên không làm mất dấu", () => {
    const tag = { text: "TierA", x: 270, y: 50, w: 50, h: 20 };
    expect(findMapTier([[...line("STAGNANT BASIN"), tag]])?.w).toBe(138);
  });
  it("map có hai mức thì hiện cả hai", () => {
    expect(findMapTier([line("SECLUDED TEMPLE")])?.ratings).toEqual(["A", "B+"]);
    expect(findMapTier([line("OBSCURE ISLAND")])?.ratings).toEqual(["A"]);
  });
  it("đọc hụt tên mà tooltip còn nguyên chỗ thì biết là vẫn đang xem map đó", () => {
    const biome = (y: number) => [{ text: "BIOME:", x: 110, y, w: 60, h: 20 }, { text: "OCEAN", x: 178, y, w: 50, h: 20 }];
    const tier = findMapTier([line("STAGNANT BASIN"), biome(90)])!;
    expect(sameTooltip(tier, [biome(91)])).toBe(true);
    expect(sameTooltip(tier, [biome(300)])).toBe(false);
    expect(sameTooltip(tier, [])).toBe(false);
  });
  it("bỏ qua chat, map khác tên gần giống và map không có trong bảng", () => {
    for (const text of ["anyone doing Stagnant Basin now", "Castaway", "FETID MOOR", "MOOR KEEP", "MOON", "SAVANNAH"])
      expect(findMapTier([line(text)])).toBeNull();
  });
});

describe("vùng đọc trên màn hình", () => {
  const win = { x: 0, y: 0, width: 2560, height: 1600 };
  it("nhận ra bản đồ World kể cả khi hụt chữ đầu", () => {
    expect(isWorldMap([line("ORLD")])).toBe(true);
    expect(isWorldMap([line("INVENTORY")])).toBe(false);
  });
  it("luôn nằm trong cửa sổ game", () => {
    for (const at of [{ x: 0, y: 0 }, { x: 2559, y: 1599 }, { x: 1551, y: 1094 }, { x: 9000, y: -50 }])
      for (const r of [cursorArea(win, at), headerArea(win)]) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.width).toBeGreaterThan(0);
        expect(r.height).toBeGreaterThan(0);
        expect(r.x + r.width).toBeLessThanOrEqual(win.width);
        expect(r.y + r.height).toBeLessThanOrEqual(win.height);
      }
  });
  it("tách đúng từng từ và tọa độ", () => {
    expect(parseWords("A\t1\t2\t3\t4\tB\t5\t6\t7\t8")).toEqual([
      { text: "A", x: 1, y: 2, w: 3, h: 4 },
      { text: "B", x: 5, y: 6, w: 7, h: 8 },
    ]);
  });
});
