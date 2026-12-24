import { expect, it, vi } from "vitest";
import { formatAmount, formatMoney, humanMoney, smallUnit, toEx } from "../src/logic/money";
import { loadRates, primaryInEx, rates, ratesFromNinja } from "../src/shims/Prices";
import { settings } from "../src/state/settings";
import { net } from "./setup";
import { mockTrade } from "./mock/trade";
import { pickLeague } from "../src/state/leagues";
import { toProblem } from "../src/logic/errors";
import { fromEE2 } from "../main/settings";

vi.mock("electron", () => ({ app: { getPath: () => "" } }));

const league = ratesFromNinja({
  core: { primary: "divine", rates: { exalted: 300, chaos: 24.6 } },
  lines: [{ id: "annul", primaryValue: 0.3468 }, { id: "chaos", primaryValue: 0.04065 }],
  items: [],
})!;

it("đổi tỷ giá khi poe.ninja tính bằng divine", () => {
  expect(league.get("divine")).toBe(300);
  expect(league.get("chaos")).toBeCloseTo(300 / 24.6);
  expect(league.get("annul")).toBeCloseTo(104.04);
});

it("đổi tỷ giá khi poe.ninja tính bằng exalted (Standard)", () => {
  const r = ratesFromNinja({
    core: { primary: "exalted", rates: { divine: 0.0525, chaos: 0.6707 } },
    lines: [{ id: "alch", primaryValue: 1 }],
    items: [],
  })!;
  expect(r.get("divine")).toBeCloseTo(19.05, 1);
  expect(r.get("alch")).toBe(1);
  expect(primaryInEx({ primary: "exalted", rates: {} })).toBe(1);
});

it("quy đổi cả orb bậc cao mà engine đã rút gọn tên", () => {
  const r = new Map([["exalted", 1], ["greater-chaos-orb", 20]]);
  expect(toEx(3, "G. chaos", r)).toBe(60);
  expect(toEx(3, "unknown", r)).toBeUndefined();
});

it("nói bằng div khi đủ lớn", () => {
  expect(formatMoney(humanMoney(1180, league))).toBe("3.9 div");
  expect(formatMoney(humanMoney(35, league))).toBe("35 ex");
  expect(formatMoney(humanMoney(35, league, "chaos"))).toBe("2.9 c");
  expect(formatMoney(humanMoney(290, league))).toBe("1 div");
});

it("đơn vị dưới 1 div theo cài đặt, thiếu tỷ giá chaos thì về ex", () => {
  expect(smallUnit(league)).toEqual({ unit: "ex", ex: 1 });
  expect(smallUnit(league, "chaos").unit).toBe("c");
  expect(300 / smallUnit(league, "chaos").ex).toBeCloseTo(24.6);
  expect(smallUnit(new Map([["exalted", 1]]), "chaos")).toEqual({ unit: "ex", ex: 1 });
});

it("hàng mã rẻ vẫn ra con số có nghĩa", () => {
  expect(formatAmount(0.006744)).toBe("0.0067");
  expect(formatAmount(0.0275)).toBe("0.028");
  expect(formatAmount(0.0999)).toBe("0.1");
  expect(formatAmount(0.0000002)).toBe("0.0000002");
  expect(formatAmount(0.25)).toBe("0.25");
  expect(formatAmount(0)).toBe("0");
});

it("chọn đúng league đang chạy", () => {
  expect(pickLeague(["Standard", "Hardcore", "Conquerors of Wraeclast", "HC Conquerors of Wraeclast"])).toBe(
    "Conquerors of Wraeclast",
  );
  expect(pickLeague(["Standard", "Hardcore"])).toBe("Standard");
  expect(pickLeague([])).toBeNull();
});

it("dịch lỗi của trang trade", () => {
  expect(toProblem(new Error("net:offline:0"))).toEqual({ kind: "offline" });
  expect(toProblem(new Error("Retry after 7 seconds"))).toEqual({ kind: "wait", seconds: 7, auto: true });
  expect(toProblem(new Error("net:limited:300"))).toEqual({ kind: "wait", seconds: 300, auto: false });
  expect(toProblem(new Error("Query is too complex"))).toEqual({ kind: "complex" });
  expect(toProblem(new Error("lạ"))).toEqual({ kind: "other", message: "lạ" });
});

it("lấy cài đặt từ Exiled Exchange 2, bỏ qua giá trị lạ", () => {
  const s = fromEE2({
    leagueId: "HC X",
    overlayKey: "F6",
    accountName: "",
    widgets: [{ wmType: "price-check", hotkey: "Q", hotkeyHold: "Alt", hotkeyLocked: null, listingType: "onlineleague", searchStatRange: 95 }],
  });
  expect(s).toMatchObject({
    leagueId: "HC X", overlayKey: "F6", peekMod: "Alt", peekKey: "Q", lockKey: null, listing: "securable", tolerance: 40,
  });
  expect(fromEE2({}).peekKey).toBe("D");
  expect(fromEE2({}).hideoutKey).toBe("F5");
  expect(fromEE2({ commands: [{ text: "/hideout", hotkey: "F7", send: true }] }).hideoutKey).toBe("F7");
  expect(fromEE2({ commands: [{ text: "/hideout", hotkey: null, send: true }] }).hideoutKey).toBeNull();
});

it("poe.ninja tắt thì lấy tỷ giá từ sàn currency của trang trade", async () => {
  settings.useNinja = false;
  settings.leagueId = "Rates";
  net.handler = (url, body) => {
    const r = mockTrade(url, JSON.stringify(body), { item: "", price: 1 }, { items: "", stats: "" });
    return { json: JSON.parse(r.body) };
  };
  await loadRates();
  settings.useNinja = true;
  expect(net.calls.some((c) => c.url.includes("poe.ninja"))).toBe(false);
  expect(rates.value.get("divine")).toBeGreaterThan(250);
  expect(rates.value.get("divine")).toBeLessThan(400);
});
