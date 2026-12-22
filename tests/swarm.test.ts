import { expect, it } from "vitest";
import { swarm } from "../src/logic/swarm";

it("các hạt không đè nhau, kể cả khi trùng giá hết", () => {
  const xs = [...Array(24).fill(100), 101, 103, 180, 180];
  const spots = swarm(xs, 10, 5);
  expect(spots).toHaveLength(xs.length);
  spots.forEach((a, i) =>
    spots.slice(i + 1).forEach((b) => expect(a.row !== b.row || Math.abs(a.x - b.x) >= 9.9).toBe(true)),
  );
  expect(Math.max(...spots.map((s) => s.row))).toBeLessThan(5);
});
it("còn chỗ thì hạt nằm đúng giá của nó", () => {
  expect(swarm([10, 50, 90], 10, 5)).toEqual([{ x: 10, row: 0 }, { x: 50, row: 0 }, { x: 90, row: 0 }]);
});
