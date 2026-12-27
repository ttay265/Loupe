import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { init } from "@/assets/data";
import items from "./fixtures/items.json";
import recorded from "./fixtures/fetchResponses.json";
import { net } from "./setup";
import { mockTrade, type MockWorld } from "./mock/trade";
import { initSettings, settings } from "../src/state/settings";
import { history } from "../src/state/history";
import { buildBlocks, rollsOf } from "../src/logic/card";
import {
  asking, check, dirty, listings, openItem, rows, run, search, selectTab, setBound, setTolerance, tab, toggle, verdict, weakest,
} from "../src/state/check";
import { RATE_LIMIT_RULES } from "@/web/price-check/trade/common";

const world: MockWorld = { item: "", price: 100 };
type Name = keyof typeof items;

beforeAll(async () => {
  settings.leagueId = "Conquerors of Wraeclast";
  settings.searchOnOpen = false;
  settings.liveSearch = false;
  await init("en");
});
let n = 0;
beforeEach(() => {
  // engine nhớ kết quả 5 phút theo câu tìm + league
  settings.leagueId = `League ${++n}`;
  net.calls.length = 0;
  for (const set of Object.values(RATE_LIMIT_RULES)) for (const rl of set) rl.stack.length = 0;
  world.maxFilters = undefined;
  world.mods = undefined;
  settings.mainPrice = "fair";
  net.handler = (url, body) => {
    const r = mockTrade(url, body ? JSON.stringify(body) : undefined, world, { items: "", stats: "" });
    return { status: r.status, json: JSON.parse(r.body || "null"), headers: Object.fromEntries(r.headers) };
  };
});
const open = (name: Name) => {
  world.item = items[name];
  openItem(items[name]);
};
const sent = () => net.calls.filter((c) => c.url.includes("/search/")).at(-1)!.body as {
  query: { type?: string; name?: string; stats: Array<{ type: string; filters: Array<{ id: string; disabled?: boolean; value?: { min?: number } }> }>; filters: Record<string, { filters: Record<string, { option?: string; min?: number }> }> };
};

describe("mọi món mẫu", () => {
  it.each(Object.keys(items) as Name[])("%s: đọc được, tạo được câu tìm", async (name) => {
    open(name);
    expect(check.value, name).not.toBeNull();
    for (const t of check.value!.tabs) {
      selectTab(t.id);
      await run();
      expect(search.problem).toBeNull();
      expect(["done"]).toContain(search.phase);
    }
  });
});

describe("base", () => {
  it("phôi trắng: đúng base, đúng ilvl, chỉ đồ trắng chưa corrupted", async () => {
    open("NormalItem");
    expect(check.value!.active).toBe("base");
    await run();
    const { query } = sent();
    expect(query.type).toBe("Divine Crown");
    expect(query.filters.type_filters.filters).toMatchObject({ rarity: { option: "normal" }, ilvl: { min: 81 } });
    expect(query.filters.misc_filters.filters.corrupted.option).toBe("false");
  });

  it("đồ rare tính làm phôi: chỉ giữ mod fractured", async () => {
    open("FracturedItem");
    selectTab("base");
    const on = rows.value.filter((r) => !r.stat.disabled);
    expect(on.map((r) => r.text)).toEqual(["Adds 32 to 59 Physical Damage", "50% reduced Projectile Range"].slice(0, on.length));
    expect(on[0].mark).toBe("Fractured");
    await run();
    expect(sent().query.type).toBe("Obliterator Bow");
    expect(sent().query.filters.type_filters.filters.quality.min).toBe(25);
  });

  it("đồ corrupted không có tab base", () => {
    open("ItemAllTheModifierTypes");
    expect(check.value!.tabs.map((t) => t.id)).toEqual(["mods"]);
  });
});

describe("rare", () => {
  it("chọn sẵn mod đáng tiền, tìm theo loại đồ", async () => {
    open("NewExplicitTypeDefinitions");
    const on = rows.value.filter((r) => !r.stat.disabled).map((r) => r.text);
    expect(on).toContain("3 to Level of all Spell Skills");
    expect(on).toContain("30 to Spirit");
    expect(on.length).toBeLessThanOrEqual(5);
    await run();
    const { query } = sent();
    expect(query.type).toBeUndefined();
    expect(query.filters.type_filters.filters.category.option).toBe("accessory.amulet");
  });

  it("vũ khí chỉ bật một loại DPS", () => {
    for (const name of ["RareItem", "HighDamageRareItem", "FracturedItem", "BowThreeAugments"] as Name[]) {
      open(name);
      const dps = rows.value.filter((r) => /dps/.test(r.stat.tradeId[0]) && !r.stat.disabled);
      expect(dps.length, name).toBe(1);
    }
  });

  it("prefix và suffix nằm đúng nhóm", () => {
    open("NewExplicitTypeDefinitions");
    const at = (t: string) => rows.value.find((r) => r.text === t)?.section;
    expect(at("29% increased Spell Damage")).toBe("prefix");
    expect(at("3 to Level of all Spell Skills")).toBe("suffix");
  });

  it("nới roll hạ min, nhưng không đụng dòng đã tự chỉnh", () => {
    open("RareWithImplicit");
    const row = (t: RegExp) => rows.value.find((r) => t.test(r.text))!;
    setBound(row(/Evasion/), "min", 140);
    const res = row(/total Elemental/).stat.roll!.min as number;
    setTolerance(30);
    expect(row(/Evasion/).stat.roll!.min).toBe(140);
    expect(row(/total Elemental/).stat.roll!.min).toBeLessThan(res);
  });

  it("sửa rồi sửa lại như cũ thì không cần tìm lại", async () => {
    open("NewExplicitTypeDefinitions");
    await run();
    expect(dirty.value).toBe(false);
    const row = rows.value.find((r) => !r.stat.disabled)!;
    toggle(row, false);
    expect(dirty.value).toBe(true);
    toggle(rows.value[row.index] ?? row, true);
    expect(dirty.value).toBe(false);
  });

  it("không có kết quả thì gợi ý bỏ mod yếu nhất", async () => {
    world.maxFilters = 1;
    open("NewExplicitTypeDefinitions");
    await run();
    expect(search.phase).toBe("done");
    expect(listings.value).toEqual([]);
    expect(verdict.value).toBeNull();
    expect(weakest()).toBeDefined();
  });
});

describe("unique", () => {
  it("tìm theo tên, roll xoàng thì không siết", async () => {
    open("UniqueItem");
    expect(rows.value.filter((r) => !r.hidden && !r.stat.disabled)).toEqual([]);
    await run();
    expect(sent().query).toMatchObject({ name: "The Eternal Spark", type: "Crystal Focus" });
    expect(verdict.value!.fair).toBeGreaterThan(0);
  });

  it("roll đẹp thì bật sẵn", () => {
    openItem(items.UniqueItem.replace("56(50-70)", "70(50-70)"));
    const on = rows.value.filter((r) => !r.stat.disabled);
    expect(on.map((r) => r.text)).toEqual(["70% increased Energy Shield"]);
  });
});

describe("con số to", () => {
  it("cài đặt cũ chưa có mục này thì vẫn là giá nên treo", () => {
    const old = JSON.parse(JSON.stringify(settings)) as Partial<typeof settings>;
    delete old.mainPrice;
    initSettings(old as typeof settings);
    expect(settings.mainPrice).toBe("fair");
  });

  it("đổi cài đặt thì số và giá trong lịch sử đổi ngay, không tìm lại", async () => {
    open("NewExplicitTypeDefinitions");
    await run();
    const { fair, low } = verdict.value!;
    expect(low).toBeLessThan(fair);
    const saved = () => history.value[0].worth.mods;
    expect([asking.value, saved()]).toEqual([fair, fair]);
    const calls = net.calls.length;
    settings.mainPrice = "low";
    await nextTick();
    expect([asking.value, saved()]).toEqual([low, low]);
    expect(net.calls.length).toBe(calls);
  });

  it("đổi cài đặt thì mọi tab đã tìm của món đang mở đều đổi giá trong lịch sử", async () => {
    open("NewExplicitTypeDefinitions");
    const lows: Record<string, number> = {};
    for (const id of ["mods", "base"] as const) {
      selectTab(id);
      await run();
      lows[id] = verdict.value!.low;
    }
    settings.mainPrice = "low";
    await nextTick();
    expect(history.value[0].worth).toMatchObject(lows);
  });
});

describe("thẻ món của người bán", () => {
  it.each(["flags", "split", "text"] as const)("mod dạng %s: đủ dòng, đúng nhãn, đúng tier", async (shape) => {
    world.mods = shape;
    open("ItemAllTheModifierTypes");
    await run();
    const first = listings.value.find((l) => l.id.includes("-0-"))!;
    const blocks = buildBlocks(first.item!, first.notes, rollsOf(check.value!.item));
    expect(blocks.map((b) => [b.id, b.lines.length])).toEqual([["enchant", 3], ["skill", 1], ["implicit", 1], ["explicit", 6]]);
    const mods = blocks[3].lines;
    expect(mods[0]).toMatchObject({ tier: "P2", side: "prefix", marks: ["fractured"] });
    expect(mods.filter((l) => l.marks.length).map((l) => l.marks)).toEqual([["fractured"], ["desecrated"]]);
    expect(mods.every((l) => l.own !== undefined)).toBe(true);
  });

  it("lần sau engine lấy từ bộ nhớ, không qua mạng, vẫn còn nhãn", async () => {
    open("ItemAllTheModifierTypes");
    await run();
    const before = listings.value.map((l) => l.notes);
    const calls = net.calls.length;
    await run();
    expect(net.calls.length).toBe(calls);
    expect(before.some(Boolean)).toBe(true);
    expect(listings.value.map((l) => l.notes)).toEqual(before);
  });
});

describe("kết quả thật đã ghi lại", () => {
  it("đọc được giá, người bán và mod", async () => {
    open("NormalItem");
    net.handler = (url) =>
      url.includes("/search/")
        ? { json: { id: "x", total: 21, result: recorded.result.slice(0, 10).map((r) => r.id) } }
        : url.includes("/fetch/")
          ? { json: { result: recorded.result.slice(0, 10) } }
          : undefined;
    await run();
    expect(search.problem).toBeNull();
    expect(listings.value.reduce((sum, l) => sum + l.count, 0)).toBe(10);
    const first = listings.value[0];
    expect(first).toMatchObject({ amount: 2, currency: "regal", instant: true, seller: "nguoiban1#0000" });
    expect(first.item!.explicitMods!.map((m) => m.text)).toContain("14% increased Rarity of Items found");
  });
});

describe("trang trade trục trặc", () => {
  it("Cloudflare chặn", async () => {
    open("NormalItem");
    net.handler = () => ({ status: 403, text: "<html>Just a moment" });
    await run();
    expect(search.phase).toBe("failed");
    expect(search.problem).toEqual({ kind: "blocked" });
  });

  it("mất mạng", async () => {
    open("NormalItem");
    net.handler = undefined;
    await run();
    expect(search.problem).toEqual({ kind: "offline" });
  });

  it("bị giới hạn tốc độ thì đếm ngược rồi tự tìm lại, không gửi thêm yêu cầu", async () => {
    vi.useFakeTimers();
    open("NormalItem");
    const good = net.handler;
    net.handler = (url) => (url.includes("/search/") ? { status: 429, json: {}, headers: { "retry-after": "5" } } : undefined);
    await run();
    expect(search).toMatchObject({ phase: "waiting", countdown: 5 });
    const before = net.calls.length;
    await vi.advanceTimersByTimeAsync(3000);
    expect(net.calls.length).toBe(before);
    net.handler = good;
    await vi.advanceTimersByTimeAsync(4000);
    vi.useRealTimers();
    await vi.waitFor(() => expect(search.phase).toBe("done"));
  });
});

it("món khác mở ra giữa chừng thì kết quả cũ không ghi đè", async () => {
  open("NormalItem");
  const slow = run();
  open("UniqueItem");
  await slow;
  expect(check.value!.name).toBe("The Eternal Spark");
  expect(listings.value).toEqual([]);
});

it("text lạ thì báo không đọc được", () => {
  openItem("Item Class: Nope\nRarity: Rare\nX\nY\n--------\n");
  expect(check.value).toBeNull();
  expect(tab.value).toBeNull();
});
