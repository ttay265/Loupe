import { describe, expect, it } from "vitest";
import { estimate } from "../src/logic/estimate";

const q = (...ex: number[]) => ex.map((v, i) => ({ id: String(i), ex: v }));

describe("estimate", () => {
  it("không có giá thì không đoán", () => {
    expect(estimate([])).toBeNull();
    expect(estimate(q(0, NaN, -5))).toBeNull();
  });

  it("bỏ món câu giá ở đầu danh sách", () => {
    const e = estimate(q(5, 100, 105, 110, 110, 120, 125, 130, 140))!;
    expect([...e.bait]).toEqual(["0"]);
    expect(e.fair).toBeGreaterThan(100);
    expect(e.fair).toBeLessThan(120);
    expect(e.confidence).toBe("high");
  });

  it("ít người bán thì không coi ai là mồi", () => {
    const e = estimate(q(10, 100, 120))!;
    expect(e.bait.size).toBe(0);
    expect(e.confidence).toBe("low");
    expect(e.low).toBeCloseTo(10);
  });

  it("nửa danh sách rẻ thì đó là giá thật, không phải mồi", () => {
    const e = estimate(q(10, 10, 11, 11, 12, 100, 110, 120))!;
    expect(e.bait.size).toBe(0);
    expect(e.fair).toBeLessThan(13);
  });

  it("thứ tự đầu vào không quan trọng", () => {
    const a = estimate(q(100, 5, 130, 110, 105, 120, 110, 125, 140))!;
    const b = estimate(q(5, 100, 105, 110, 110, 120, 125, 130, 140))!;
    expect(a.fair).toBeCloseTo(b.fair);
  });

  it("low <= fair <= high", () => {
    const e = estimate(q(3, 9, 4, 80, 7, 7, 12, 500))!;
    expect(e.low).toBeLessThanOrEqual(e.fair);
    expect(e.fair).toBeLessThanOrEqual(e.high);
  });
});
