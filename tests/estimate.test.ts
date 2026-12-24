import { describe, expect, it } from "vitest";
import { estimate, headline } from "../src/logic/estimate";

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

  // Twilight Reliquary Key: 8 người treo 1 chaos, 8 người treo 1 div
  const key = q(...Array(8).fill(10.7), ...Array(8).fill(303));

  it("hai nhóm giá cách xa thì không gộp làm một khoảng", () => {
    const e = estimate(key)!;
    expect(e.high).toBeCloseTo(10.7);
    expect(e.next).toEqual({ ex: 303, count: 8 });
    expect(e.confidence).toBe("medium");
  });

  it("giá tham khảo xác nhận nhóm rẻ là thật", () => {
    const e = estimate(key, 11.7)!;
    expect(e.fair).toBeCloseTo(10.7);
    expect(e.bait.size).toBe(0);
    expect(e.confidence).toBe("high");
  });

  it("giá tham khảo khớp nhóm đắt thì nhóm rẻ là mồi", () => {
    const e = estimate(key, 280)!;
    expect(e.fair).toBeCloseTo(303);
    expect(e.bait.size).toBe(8);
  });

  it("giá tham khảo không khớp nhóm nào thì bỏ qua nó", () => {
    expect(estimate(key, 5000)!.fair).toBeCloseTo(10.7);
  });

  it("con số to: giá nên treo, hoặc đầu dưới của vùng giá chứ không phải món mồi", () => {
    const e = estimate(q(5, 100, 105, 110, 110, 120, 125, 130, 140))!;
    expect(headline(e, "fair")).toBe(e.fair);
    expect(headline(e, "low")).toBe(e.low);
    expect(e.low).toBeGreaterThanOrEqual(100);
    expect(e.low).toBeLessThan(e.fair);
  });
});
