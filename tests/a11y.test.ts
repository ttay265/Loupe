import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { THEMES } from "@shared/bridge";
import { facesFor, FIT, FONTS } from "../src/logic/fonts";

const css = fs.readFileSync(path.join(import.meta.dirname, "../src/themes.css"), "utf8");
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const palette = (theme: string) =>
  Object.fromEntries(
    [...css.split(`[data-theme="${theme}"] {`)[1].split("}")[0].matchAll(/--([\w-]+): (#\w{6})/g)].map((m) => [m[1], m[2]]),
  );

const mix = (a: string, b: string, part: number) =>
  `#${[1, 3, 5].map((i) => {
    const [x, y] = [a, b].map((hex) => parseInt(hex.slice(i, i + 2), 16));
    return Math.round(x * part + y * (1 - part)).toString(16).padStart(2, "0");
  }).join("")}`;
const band = Number(/--band: (\d+)%/.exec(css)![1]) / 100;

describe.each(THEMES)("theme %s", (theme) => {
  const c = palette(theme);
  const AA = theme === "contrast" ? 7 : 4.5;
  const pairs: Array<[string, string[], number]> = [
    ["chữ", ["text", "soft", "faint"], AA],
    ["màu nghĩa", ["mint", "brass", "rust", "warn", "fractured", "desecrated", "enchant", "crafted", "forgemark", "mutated", "prefix", "suffix", "normal", "magic", "rare", "unique"], AA],
  ];
  it.each(pairs)("%s đủ tương phản trên mọi nền", (_, names, min) => {
    const grounds = names.includes("text") ? ["panel", "sunk", "raised"] : ["panel", "sunk"];
    const low = names.flatMap((n) => grounds.map((g) => [`${n}/${g}`, contrast(c[n], c[g])] as const)).filter(([, r]) => r < min);
    expect(low).toEqual([]);
  });
  it("chữ và tier vẫn đọc được trên dải màu của mod đặc biệt", () => {
    const low = ["fractured", "desecrated", "crafted", "forgemark", "mutated"].flatMap((kind) => {
      const ground = mix(c[kind], c.panel, band);
      return [kind, "prefix", "suffix", "text"].map((n) => [`${n}/${kind}`, contrast(c[n], ground)] as const);
    }).filter(([, r]) => r < AA);
    expect(low).toEqual([]);
  });
  it("bảng sổ tay đủ tương phản", () => {
    const kb = Object.fromEntries([...css.matchAll(/--kb-([\w-]+): (#\w{6})/g)].map((m) => [m[1], m[2]]));
    const tint = Number(/--kb-tint: (\d+)%/.exec(theme === "contrast" ? css.split(`[data-theme="${theme}"] {`)[1] : css)![1]) / 100;
    for (const col of ["rumor", "map", "mods", "rating"]) expect(contrast(c.text, mix(kb[col], c.panel, tint))).toBeGreaterThanOrEqual(AA);
    expect(contrast(kb["on-head"], kb.head)).toBeGreaterThanOrEqual(7);
  });
  it("nút đang chọn, nút chính và viền ô bấm nhìn ra được", () => {
    expect(contrast(c.text, c["mint-dim"])).toBeGreaterThanOrEqual(4.5);
    for (const g of ["mint", "mint-hover"]) expect(contrast(c["on-mint"], c[g])).toBeGreaterThanOrEqual(4.5);
    for (const g of ["panel", "sunk", "raised"]) {
      expect(contrast(c.edge, c[g])).toBeGreaterThanOrEqual(3);
      expect(contrast(c.mint, c[g])).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("thẻ món màu trang trade", () => {
  const block = css.split(".fly {")[1].split("}")[0];
  const own = Object.fromEntries([...block.matchAll(/--([\w-]+): (#\w{6})/g)].map((m) => [m[1], m[2]]));
  const part = Number(/--band: (\d+)%/.exec(block)![1]) / 100;
  // các màu trang trade không có trong ảnh mẫu thì vẫn lấy từ theme
  it.each(THEMES.filter((x) => x !== "contrast"))("đủ tương phản khi app dùng theme %s", (theme) => {
    const c = { ...palette(theme), ...own };
    const names = ["text", "soft", "faint", "rust", "mint", "normal", "magic", "rare", "unique", "enchant", "implicit", "prefix", "suffix",
      "fractured", "desecrated", "desecrated-text", "crafted", "forgemark", "mutated"];
    const low = names.map((n) => [n, contrast(c[n], c.panel)] as const).filter(([, r]) => r < 4.5);
    for (const [side, text] of [["fractured-side", "fractured"], ["desecrated-side", "desecrated-text"], ["crafted", "crafted"], ["forgemark", "forgemark"], ["mutated", "mutated"]])
      for (const n of [text, "prefix", "suffix", "text"]) {
        const r = contrast(c[n], mix(c[side], c.panel, part));
        if (r < 4.5) low.push([`${n}/${side}`, r]);
      }
    expect(low).toEqual([]);
  });
});

describe("font", () => {
  const files = path.join(import.meta.dirname, "../node_modules/@fontsource");
  const slug = (family: string) => family.toLowerCase().replace(/ /g, "-");
  const meta = (family: string) => JSON.parse(fs.readFileSync(path.join(files, slug(family), "metadata.json"), "utf8"));

  it("có khoảng 20 font, id không trùng, có Diablo 2", () => {
    expect(new Set(FONTS.map((f) => f.id)).size).toBe(FONTS.length);
    expect(FONTS.length).toBeGreaterThanOrEqual(20);
    expect(FONTS.some((f) => f.id === "diablo2")).toBe(true);
  });
  it.each(FONTS)("$name: được phép phát hành, và chữ tiếng Việt luôn có dấu", (f) => {
    const shipped = f.family.at(-1)!;
    expect(meta(shipped).license.type).toBe("OFL-1.1");
    expect(meta(f.mate ?? shipped).subsets).toContain("vietnamese");
    if (shipped !== "Grenze" && shipped !== "Grenze Gotisch" && shipped !== "Cormorant SC") expect(FIT).toHaveProperty(slug(shipped));
  });
  it("tên món luôn dùng font đã chọn, nhãn tiếng Việt mượn font có dấu", () => {
    const vi = facesFor("cinzel", false, "vi");
    expect(vi.game).toMatch(/^"Cinzel"/);
    expect(vi.title).toMatch(/^"Alegreya SC"/);
    expect(facesFor("cinzel", false, "en").title).toMatch(/^"Cinzel"/);
    expect(vi.body).toMatch(/^"Archivo/);
    expect(facesFor("cinzel", true, "en").body).toMatch(/^"Cinzel"/);
    expect(facesFor("không có", false, "vi").game).toMatch(/^"Grenze"/);
    expect(facesFor("file:My_Font.ttf", false, "vi", false).title).toMatch(/^"Grenze"/);
  });
});
