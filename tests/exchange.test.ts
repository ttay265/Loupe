import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { init, ITEM_BY_REF, ITEMS_ITERATOR } from "@/assets/data";
import { RATE_LIMIT_RULES } from "@/web/price-check/trade/common";
import items from "./fixtures/items.json";
import fixture from "./fixtures/ninja-exchange.json";
import { net } from "./setup";
import { LEAGUE, mockTrade, type MockWorld } from "./mock/trade";
import { exchangeSection, findLine, isThin } from "../src/logic/exchange";
import { settings } from "../src/state/settings";
import { bestWorth, clearHistory, history } from "../src/state/history";
import { check, closeItem, listings, market, ninja, openItem, pricing, run, search } from "../src/state/check";
import { ninjaExchange } from "../src/shims/Prices";

const sections = Object.entries(fixture as unknown as Record<string, Array<[string, string]>>);
const text = (itemClass: string, rarity: string, name: string, ...rest: string[]) =>
  [`Item Class: ${itemClass}`, `Rarity: ${rarity}`, name, "--------", ...rest].join("\r\n") + "\r\n";

const ALCH = text("Stackable Currency", "Currency", "Orb of Alchemy", "Stack Size: 7/20", "--------",
  "Upgrades a Normal or Magic item to a Rare item with 4 modifiers", "--------",
  "Right click this item then left click a normal item to apply it.");
const RUNE = text("Augment", "Currency", "Greater Iron Rune", "Stack Size: 3/10", "--------",
  "Martial Weapon: 20% increased Physical Damage", "Armour: 20% increased Armour, Evasion and Energy Shield", "--------",
  "Place into an empty Augment Socket in a Martial Weapon or Armour to apply its effect to that item.");
const OMEN = text("Omen", "Currency", "Omen of Sinistral Annulment", "Stack Size: 1/10", "--------",
  "While this item is active in your inventory your next Orb of Annulment will remove only prefix modifiers");
const FLUX = text("Stackable Currency", "Currency", "Thaumaturgic Flux (Level 17)", "Stack Size: 1/10");
const LINEAGE = text("Support Gems", "Gem", "Rakiata's Flow", "Support, Attack", "Level: 1", "--------", "Requirements:", "Level: 65",
  "--------", "Supports Skills that Hit enemies.");
const SUPPORT = text("Support Gems", "Gem", "Abiding Hex", "Support, Curse", "Level: 1", "--------", "Supports Curse Skills.");
const world: MockWorld = { item: "", price: 100 };

beforeAll(async () => {
  settings.liveSearch = false;
  await init("en");
});
let n = 0;
beforeEach(async () => {
  openItem("Item Class: Nope\nRarity: Rare\nX\nY\n--------\n"); // đóng món của test trước, kẻo đổi league làm nó hỏi giá lại
  Object.assign(settings, { leagueId: `Market ${++n}`, searchOnOpen: true, useNinja: true });
  await nextTick();
  net.calls.length = 0;
  for (const set of Object.values(RATE_LIMIT_RULES)) for (const rl of set) rl.stack.length = 0;
  for (const k of ["traded", "change", "sellers"] as const) delete world[k];
  clearHistory();
  net.handler = (url, body) => {
    const r = mockTrade(url, body ? JSON.stringify(body) : undefined, world, { items: "", stats: "" });
    return { status: r.status, json: JSON.parse(r.body || "null"), headers: Object.fromEntries(r.headers) };
  };
});
afterEach(() => vi.waitFor(() => expect(pricing.value).toBe(false)));

const open = (raw: string, price = 100) => {
  Object.assign(world, { item: raw, price });
  openItem(raw);
};
const ready = () => vi.waitFor(() => expect(pricing.value).toBe(false));
const settle = () => vi.waitFor(() => expect(["done", "failed"]).toContain(search.phase));
/** Các lần hỏi giá trên web trade, không kể lần lấy tỷ giá dự phòng khi poe.ninja lỗi. */
const tradeCalls = () =>
  net.calls.filter((c) => {
    const want = (c.body as { query?: { want?: string[] } } | undefined)?.query?.want?.[0];
    return /\/api\/trade2\/(search|exchange|fetch)\//.test(c.url) && want !== "divine" && want !== "chaos";
  });
const asked = () => net.calls.filter((c) => c.url.includes("poe.ninja")).map((c) => new URL(c.url).searchParams.get("type"));

describe("chia mục", () => {
  it("mọi món thật trên poe.ninja ra đúng mục và khớp đúng dòng", () => {
    const wrong: string[] = [];
    let found = 0;
    for (const [section, list] of sections) {
      const data = { lines: list.map(([id]) => ({ id })), items: list.map(([id, name]) => ({ id, name })) };
      for (const [id, name] of list) {
        const info = ITEM_BY_REF("ITEM", name)?.[0] ?? ITEM_BY_REF("GEM", name)?.[0];
        if (!info) continue;
        found += 1;
        const got = exchangeSection(info);
        const line = findLine(data, info.refName, info.tradeTag);
        if (got !== section || line?.id !== id) wrong.push(`${name}: ${got}, ${line?.id}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(found).toBe(676);
  });

  it("món data chưa có thì đoán theo tên", () => {
    for (const refName of ["Bloodbound Essence", "Essence of the Sanguar"])
      expect(exchangeSection({ refName, namespace: "ITEM", tags: [], icon: "%NOT_FOUND%", craftable: { category: "Currency" as never } })).toBe("Essences");
  });

  it("trang bị, unique, waystone và gem thường không có trên sàn", () => {
    const sold = new Set<string>();
    for (const info of ITEMS_ITERATOR('"namespace"')) {
      if (info.namespace === "ITEM" && (info.tradeTag || /^(Currency|SoulCore|Omen|MapFragment|QuestItem|Uncut)/.test(info.craftable?.category ?? ""))) continue;
      if (exchangeSection(info)) sold.add(info.refName);
    }
    const lineage = new Set(sections.find(([s]) => s === "LineageSupportGems")![1].map(([, name]) => name));
    expect([...sold].filter((name) => !lineage.has(name)).sort()).toEqual(["Brutus' Brain", "Catha's Brilliance", "Master's Will"]);
  });
});

describe("giá Currency Exchange", () => {
  it.each([
    ["currency", ALCH, "Currency"],
    ["rune", RUNE, "Runes"],
    ["omen", OMEN, "Ritual"],
    ["uncut gem", items.UncutSkillGem, "UncutGems"],
    ["flux", FLUX, "Expedition"],
    ["lineage gem", LINEAGE, "LineageSupportGems"],
    ["essence EE2 chưa có", text("Stackable Currency", "Currency", "Bloodbound Essence", "Stack Size: 1/10"), "Essences"],
    ["essence EE2 chưa có", text("Stackable Currency", "Currency", "Essence of the Sanguar", "Stack Size: 1/10"), "Essences"],
  ])("%s: là con số chính, không gọi web trade", async (_, raw, section) => {
    world.traded = 500;
    world.change = -46;
    open(raw, 602);
    expect(check.value).not.toBeNull();
    expect(pricing.value).toBe(true);
    expect(search.phase).toBe("idle");
    await ready();
    expect(market.value!.ex).toBeCloseTo(602);
    expect(market.value).toMatchObject({ change: -46, url: expect.stringContaining("https://poe.ninja/") });
    expect(market.value!.units).toBeCloseTo(500);
    expect(market.value!.volume).toBeCloseTo(500 * 602);
    expect(search.phase).toBe("idle");
    expect(tradeCalls()).toEqual([]);
    expect(new Set(asked())).toEqual(new Set(["Currency", section]));
    expect(bestWorth(history.value[0])).toBeCloseTo(602);
  });

  it("check lại trong một giờ thì không hỏi poe.ninja nữa", async () => {
    open(RUNE);
    await ready();
    const before = asked().length;
    open(RUNE);
    await ready();
    expect(market.value).not.toBeNull();
    expect(asked().length).toBe(before);
  });

  it("tự tìm mà không ai treo thì vẫn giữ giá", async () => {
    world.sellers = 0;
    open(OMEN, 80);
    await ready();
    await run();
    expect(search.phase).toBe("done");
    expect(listings.value).toEqual([]);
    expect(market.value!.ex).toBeCloseTo(80);
    expect(bestWorth(history.value[0])).toBeCloseTo(80);
  });

  it("có người treo giá khác thì lịch sử vẫn ghi giá Currency Exchange", async () => {
    open(OMEN, 80);
    await ready();
    net.handler = ((inner) => (url: string, body: unknown) => {
      world.price = 400;
      return inner(url, body);
    })(net.handler!);
    await run();
    expect(listings.value.length).toBeGreaterThan(0);
    expect(bestWorth(history.value[0])).toBeCloseTo(80);
  });

  it("bản lưu cũ chưa có khối lượng vẫn ra giá", async () => {
    const saved = { at: Date.now(), data: { core: { primary: "divine", rates: { exalted: 300 } }, lines: [{ id: "x", primaryValue: 2 }], items: [{ id: "x", name: "Rakiata's Flow" }] } };
    vi.stubGlobal("localStorage", { getItem: (k: string) => (k.endsWith("LineageSupportGems") ? JSON.stringify(saved) : null), setItem() {} });
    const price = await ninjaExchange("LineageSupportGems", "Rakiata's Flow");
    vi.stubGlobal("localStorage", undefined); // unstubAllGlobals sẽ gỡ luôn window giả trong setup.ts
    expect(price).toMatchObject({ ex: 600 });
    expect(price!.units).toBeUndefined();
    expect(isThin(price!.units)).toBe(false);
  });

  it.each([
    [[null, null, null, null, null, null, 0], 0, undefined],
    [[null, null, null, null, null, 5, 0], 0, 0],
  ])("mới có giá một ngày thì không nói tăng giảm: %j", async (data, totalChange, change) => {
    net.handler = () => ({ json: {
      core: { primary: "exalted", rates: {} },
      lines: [{ id: "x", primaryValue: 2, sparkline: { totalChange, data } }],
      items: [{ id: "x", name: "X" }],
    } });
    expect((await ninjaExchange("Runes", "X"))!.change).toBe(change);
  });

  it("đổi được vài cái thì coi là ít", () => {
    expect(isThin(3)).toBe(true);
    expect(isThin(500)).toBe(false);
  });
});

describe("không có giá Currency Exchange thì tìm trên web trade như cũ", () => {
  it("poe.ninja lỗi", async () => {
    world.traded = false;
    open(RUNE, 12);
    await settle();
    expect(market.value).toBeNull();
    expect(search.phase).toBe("done");
    expect(listings.value.length).toBeGreaterThan(0);
    expect(tradeCalls().length).toBe(1);
  });

  it("poe.ninja lỗi nhưng đã tắt tự tìm", async () => {
    settings.searchOnOpen = false;
    world.traded = false;
    open(RUNE);
    await ready();
    expect(search.phase).toBe("idle");
    expect(listings.value).toEqual([]);
  });

  it("tắt poe.ninja thì tìm ngay", async () => {
    settings.useNinja = false;
    open(RUNE);
    expect(search.phase).toBe("searching");
    expect(pricing.value).toBe(false);
    await settle();
    expect(asked()).toEqual([]);
  });

  it("món chưa ai đổi trong league", async () => {
    const inner = net.handler!;
    net.handler = (url, body) => {
      const r = inner(url, body)!;
      return url.includes("type=Runes") ? { json: { ...(r.json as object), lines: [], items: [] } } : r;
    };
    open(RUNE);
    await settle();
    expect(market.value).toBeNull();
    expect(listings.value.length).toBeGreaterThan(0);
  });
});

describe("đổi ý giữa lúc chờ poe.ninja", () => {
  /** Giữ câu trả lời của một mục cho tới khi thả. */
  function hold(match: string) {
    const real = window.loupe.fetch;
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    window.loupe.fetch = async (url, init) => {
      if (url.includes(match)) await gate;
      return real(url, init);
    };
    return () => {
      release();
      window.loupe.fetch = real;
      return new Promise((r) => setTimeout(r, 20));
    };
  }

  it("mở món khác: giá cũ không ghi đè, không tìm nhầm", async () => {
    const release = hold("type=Runes");
    open(RUNE, 5);
    open(OMEN, 80);
    await ready();
    await release();
    expect(check.value!.name).toBe("Omen of Sinistral Annulment");
    expect(market.value!.ex).toBeCloseTo(80);
    expect(tradeCalls()).toEqual([]);
    expect(history.value.map((h) => h.name)).toEqual(["Omen of Sinistral Annulment"]);
  });

  it("đóng panel: không tự tìm khi poe.ninja lỗi", async () => {
    world.traded = false;
    const release = hold("type=Runes");
    open(RUNE);
    closeItem();
    await release();
    expect(search.phase).toBe("idle");
    expect(tradeCalls()).toEqual([]);
    expect(listings.value).toEqual([]);
  });

  it("tự bấm tìm: không tìm lại lần nữa", async () => {
    world.traded = false;
    settings.searchOnOpen = true;
    const release = hold("type=Runes");
    open(RUNE);
    await run();
    expect(listings.value.length).toBeGreaterThan(0);
    const before = tradeCalls().length;
    await release();
    expect(tradeCalls().length).toBe(before);
  });

  it("chờ quá lâu thì tìm trên web trade, giá về sau vẫn thành số chính", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const release = hold("type=Runes");
    open(RUNE, 5);
    await vi.advanceTimersByTimeAsync(3900);
    expect(tradeCalls()).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(pricing.value).toBe(false);
    vi.useRealTimers();
    await settle();
    expect(listings.value.length).toBeGreaterThan(0);
    expect(market.value).toBeNull();
    const before = tradeCalls().length;
    await release();
    expect(market.value!.ex).toBeCloseTo(5);
    expect(tradeCalls().length).toBe(before);
  });

  it("đổi league: lấy giá của league mới", async () => {
    const release = hold(`league=Market+${n}&type=Runes`);
    open(RUNE, 5);
    settings.leagueId = `Market ${++n}`;
    world.price = 9;
    await nextTick();
    await ready();
    expect(market.value!.ex).toBeCloseTo(9);
    world.price = 5;
    await release();
    expect(market.value!.ex).toBeCloseTo(9);
    expect(tradeCalls()).toEqual([]);
  });

  it("đổi league sau khi đã tìm: bỏ kết quả của league cũ", async () => {
    open(RUNE, 5);
    await ready();
    await run();
    settings.leagueId = `Market ${++n}`;
    await nextTick();
    expect(listings.value).toEqual([]);
    expect(search.phase).toBe("idle");
    await ready();
    expect(market.value).not.toBeNull();
  });

  it("chưa có league thì chọn league rồi mới lấy giá", async () => {
    settings.leagueId = null;
    open(RUNE, 5);
    await ready();
    expect(settings.leagueId).toBe(LEAGUE);
    expect(market.value!.ex).toBeCloseTo(5);
    expect(tradeCalls()).toEqual([]);
  });

  it("tắt rồi bật poe.ninja khi đang mở món", async () => {
    open(RUNE, 5);
    await ready();
    settings.useNinja = false;
    await settle();
    expect(market.value).toBeNull();
    settings.useNinja = true;
    await nextTick();
    await ready();
    expect(market.value!.ex).toBeCloseTo(5);
  });
});

describe("món thường không đổi", () => {
  it.each(["RareItem", "UniqueItem", "NormalItem", "RareMap"] as const)("%s: tìm ngay trên web trade", async (name) => {
    open(items[name]);
    expect(search.phase).toBe("searching");
    expect(pricing.value).toBe(false);
    await settle();
    expect(market.value).toBeNull();
    expect(tradeCalls().length).toBeGreaterThan(0);
    if (name === "UniqueItem") expect(ninja.value).not.toBeNull();
  });

  it("gem support thường: không kéo thêm lần gọi poe.ninja", async () => {
    open(SUPPORT);
    expect(check.value!.name).toBe("Abiding Hex");
    await settle();
    expect(asked()).not.toContain("LineageSupportGems");
  });
});
