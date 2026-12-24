// Giả lập trang trade và poe.ninja để chạy thử giao diện. Dạng dữ liệu theo
// response thật mà EE2 ghi lại (tests/fixtures/fetchResponses.json); giá là bịa.

import exchange from "../fixtures/ninja-exchange.json";

export interface MockWorld {
  /** Text món đồ đang check, để sinh ra những món tương tự. */
  item: string;
  /** Mức giá giữa, tính bằng ex. */
  price: number;
  /** Buộc trả về 0 kết quả khi có nhiều hơn chừng này mod được bật. */
  maxFilters?: number;
  sellers?: number;
  /** Currency Exchange: số cái đã đổi, mức thay đổi 7 ngày; `false` là poe.ninja lỗi. */
  traded?: number | false;
  change?: number;
  /** Dạng dữ liệu mod trong /fetch, xem `explicitFields`. */
  mods?: "flags" | "split" | "text";
}

export const LEAGUE = "Conquerors of Wraeclast";
const DIV = 301;
const CHAOS = DIV / 26.5;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

type Reply = { status: number; headers: Array<[string, string]>; body: string };
const json = (data: unknown, extra: Array<[string, string]> = []): Reply => ({
  status: 200,
  headers: [["content-type", "application/json"], ...extra],
  body: typeof data === "string" ? data : JSON.stringify(data),
});

const limits = (rule: string, state: string): Array<[string, string]> => [
  ["x-rate-limit-rules", "Ip"],
  ["x-rate-limit-ip", rule],
  ["x-rate-limit-ip-state", state],
];

let searches = 0;

export function mockTrade(
  url: string,
  body: string | undefined,
  world: MockWorld,
  data: { items: string; stats: string },
): Reply {
  const u = new URL(url);
  if (u.pathname.endsWith("/data/leagues"))
    return json({
      result: [
        { id: "Standard", realm: "poe2", text: "Standard" },
        { id: "Hardcore", realm: "poe2", text: "Hardcore" },
        { id: LEAGUE, realm: "poe2", text: LEAGUE },
        { id: `HC ${LEAGUE}`, realm: "poe2", text: `HC ${LEAGUE}` },
      ],
    });
  if (u.pathname.endsWith("/data/items")) return json(data.items);
  if (u.pathname.endsWith("/data/stats")) return json(data.stats);

  if (u.host === "poe.ninja") {
    if (world.traded === false) return { status: 500, headers: [["content-type", "application/json"]], body: "{}" };
    const core = { items: [], rates: { exalted: DIV, chaos: DIV / CHAOS }, primary: "divine", secondary: "chaos" };
    if (u.pathname.includes("/exchange/")) return json({ core, ...exchangeOverview(u.searchParams.get("type") ?? "", world) });
    const name = world.item.split("\n")[2];
    const base = world.item.split("\n")[3];
    return json({
      core,
      lines: [{ id: 1, name, baseType: base, primaryValue: world.price / DIV, listingCount: 479, corrupted: false }],
    });
  }

  const search = /\/api\/trade2\/search\/(.+)$/.exec(u.pathname);
  if (search) {
    searches += 1;
    const query = JSON.parse(body!).query;
    const enabled = query.stats
      .flatMap((g: { disabled?: boolean; type: string; filters: Array<{ disabled?: boolean }> }) =>
        g.disabled || g.type === "not" ? [] : g.filters)
      .filter((f: { disabled?: boolean }) => !f.disabled).length;
    const none = world.maxFilters !== undefined && enabled > world.maxFilters;
    const n = none ? 0 : (world.sellers ?? 38);
    return json(
      {
        id: `mock${searches}`,
        complexity: 5,
        result: Array.from({ length: Math.min(n, 100) }, (_, i) => `r${enabled}-${i}-${searches}`),
        total: n > 30 ? n * 7 : n,
      },
      limits("5:10:60,15:60:300,30:300:1800", `${Math.min(4, searches)}:10:0,${searches}:60:0,${searches}:300:0`),
    );
  }

  if (u.pathname.includes("/api/trade2/exchange/")) {
    const { have, want } = JSON.parse(body!).query as { have: string[]; want: string[] };
    const worth: Record<string, number> = { divine: DIV, exalted: 1, chaos: CHAOS };
    const goal = worth[want[0]] ?? world.price;
    const result = Object.fromEntries(
      Array.from({ length: world.sellers ?? 30 }, (_, i) => {
        const currency = have[i % have.length];
        const lot = Math.max(1, Math.ceil(worth[currency] / goal));
        return [`x${i}`, {
          id: `x${i}`,
          listing: {
            indexed: new Date(Date.now() - i * 600_000).toISOString(),
            account: { name: `${SELLERS[i % 8]}#${i}`, lastCharacterName: "", online: {} },
            offers: [{
              exchange: { currency, amount: Math.max(1, Math.round(((lot * goal) / worth[currency]) * (1 + i / 60))) },
              item: { amount: lot, stock: lot * (3 + i) },
            }],
          },
        }];
      }),
    );
    return json({ id: "xchg", total: world.sellers ?? 30, result }, limits("5:15:60,10:90:300", "1:15:0,1:90:0"));
  }

  const fetched = /\/api\/trade2\/fetch\/([^?]+)$/.exec(u.pathname);
  if (fetched)
    return json(
      { result: decodeURIComponent(fetched[1]).split(",").map((id) => listing(id, world)) },
      limits("12:4:60,16:12:60", "1:4:0,1:12:0"),
    );
  return { status: 404, headers: [], body: "" };
}

/**
 * Một mục của Currency Exchange: tên và id thật, giá bịa; món đang check thì theo `world`.
 * Mục Currency được tải từ lúc mở app, nên currency trong preview-ui giữ giá bịa ở đây.
 */
function exchangeOverview(type: string, world: MockWorld) {
  const list = (exchange as unknown as Record<string, Array<[string, string]>>)[type] ?? [];
  const core: Record<string, number> = { divine: 1, exalted: 1 / DIV, chaos: CHAOS / DIV };
  const usual: Record<string, number> = {
    annul: 0.3468, regal: 0.0028, vaal: 0.0155, alch: 0.0044, wisdom: 0.0000225, mirror: 2000,
  };
  const checked = world.item.split(/\r?\n/).find((_, i, all) => all[i - 1]?.startsWith("Rarity: "));
  return {
    lines: list.map(([id, name]) => {
      const mine = name === checked;
      const r = rng(hash(id));
      const primaryValue = core[id] ?? (mine ? world.price / DIV : (usual[id] ?? 10 ** (r() * 4 - 3)));
      const totalChange = (mine ? world.change : undefined) ?? Math.round(r() * 160 - 70);
      return {
        id,
        primaryValue,
        volumePrimaryValue: primaryValue * ((mine && world.traded) || 30 + Math.floor(r() * 5000)),
        maxVolumeCurrency: "divine",
        maxVolumeRate: 1 / primaryValue,
        sparkline: { totalChange, data: Array.from({ length: 7 }, (_, i) => (totalChange * (i + 1)) / 7) },
      };
    }),
    items: list.map(([id, name]) => ({ id, name, image: "", category: type, detailsId: id })),
  };
}

const SELLERS = ["brana", "TideCaller", "mossy_oak", "Kestrelin", "vexhart", "Quillon", "sundew", "Orrery"];

interface Explicit {
  text: string;
  name: string;
  tier: string;
  flags: Record<string, true>;
}

const listOf = (m: Explicit) =>
  Object.keys(m.flags).find((f) => ["fractured", "desecrated", "mutated", "crafted"].includes(f)) ?? "explicit";

/**
 * Mod trong response. `flags`: dạng tài liệu API mô tả, cờ nằm trong từng mod.
 * `split`: object nhưng mod đặc biệt nằm ở mảng riêng. `text`: dạng cũ, chỉ có chữ.
 */
function explicitFields(explicit: Explicit[], shape: NonNullable<MockWorld["mods"]>) {
  const rich = (m: Explicit) => ({
    description: m.text,
    hash: "",
    ...(shape === "flags" && Object.keys(m.flags).length ? { flags: m.flags } : {}),
    mods: [{ name: m.name, tier: m.tier, level: 1, magnitudes: [] }],
  });
  if (shape === "flags") return { explicitMods: explicit.map(rich) };
  const lists: Record<string, Explicit[]> = { explicit: [] };
  for (const m of explicit) {
    (lists[listOf(m)] ??= []).push(m);
  }
  const entries = Object.entries(lists);
  return Object.fromEntries(entries.map(([k, list]) => [`${k}Mods`, shape === "split" ? list.map(rich) : list.map((m) => m.text)]));
}
/** Tier của dạng cũ nằm riêng trong `extended`. */
function tierTables(explicit: Explicit[]) {
  const mods: Record<string, Array<{ tier: string }>> = {};
  const hashes: Record<string, Array<[string, number[]]>> = {};
  for (const m of explicit) {
    const own = listOf(m);
    (hashes[own] ??= []).push(["", [(mods[own] ??= []).push({ tier: m.tier }) - 1]]);
  }
  return { mods, hashes };
}

function listing(id: string, world: MockWorld) {
  const [picks, index] = id.slice(1).split("-").map(Number);
  const r = rng(hash(world.item) + index * 7919 + picks * 31);
  // Rẻ trước. Món đầu là mồi, rồi một cụm sát nhau, rồi thưa dần lên cao.
  const curve = index === 0 ? 0.28 : 0.78 + (index / 12) ** 1.7 * 0.9 + r() * 0.05;
  let ex = world.price * (1 + picks * 0.06) * curve;
  let currency = "exalted";
  if (ex > DIV * 0.8) {
    currency = "divine";
    ex = Math.max(0.5, Math.round((ex / DIV) * 2) / 2);
  } else if (r() < 0.18) {
    currency = "chaos";
    ex = Math.max(1, Math.round(ex / CHAOS));
  } else ex = Math.max(1, ex > 30 ? Math.round(ex / 5) * 5 : Math.round(ex));

  const lines = world.item.split("\n");
  const rarity = lines[1].replace("Rarity: ", "");
  const named = rarity === "Rare" || rarity === "Unique";
  const mods: Record<string, string[]> = { implicit: [], rune: [], enchant: [] };
  const explicit: Explicit[] = [];
  let kind = "";
  let mod: Omit<Explicit, "text"> = { name: "", tier: "", flags: {} };
  for (const line of lines) {
    const head = /^\{ (.*?)(?: "([^"]*)")?(?: \(Tier: (\d+)\))?(?: — .*)? \}$/.exec(line);
    if (head) {
      kind = /Implicit/.test(head[1]) ? "implicit" : "explicit";
      const flag = /Fractured|Desecrated|Crafted/.exec(head[1])?.[0].toLowerCase();
      const affix = /Prefix/.test(head[1]) ? "P" : /Suffix/.test(head[1]) ? "S" : "";
      mod = { name: head[2] ?? "", tier: affix && `${affix}${head[3] ?? 1}`, flags: flag ? { [flag]: true } : {} };
      continue;
    }
    if (line.startsWith("----")) kind = "";
    const tag = / \((rune|enchant|fractured|desecrated|crafted)\)$/.exec(line)?.[1];
    if (!line || (!kind && !tag)) continue;
    const text = line
      .replace(/ \(\w+\)$/, "")
      .replace(/([\d.]+)\(([\d.]+)-([\d.]+)\)/g, (_, v, a, b) => {
        const dp = String(v).includes(".") ? 2 : 0;
        return String(Number((Number(a) + r() * (Number(b) - Number(a))).toFixed(dp)));
      });
    const list = mods[tag ?? kind];
    if (list) list.push(text);
    else explicit.push({ ...mod, text, flags: tag ? { ...mod.flags, [tag]: true } : mod.flags });
  }
  // Rải đều các loại mod đặc biệt cho dễ nhìn; món đầu và cứ món thứ bảy là món thường.
  const extra = rarity === "Rare" ? [[], ["fractured"], ["forgemark"], ["crafted", "desecrated"], ["breach"], ["forgemarked", "mutated"], ["fractured", "desecrated", "forgemark"]][index % 7] : [];
  extra.forEach((flag, n) => {
    const at = explicit[(index + n * 2) % explicit.length];
    if (at && !Object.keys(at.flags).length) at.flags = { [flag]: true };
  });
  const hidden = rarity === "Rare" && index % 7 === 3 ? ["Suffix"] : [];
  const prop = (name: string) => lines.find((l) => l.startsWith(`${name}: `))?.replace(/[^\d.]/g, "");
  const vary = (v: string | undefined) => (v ? Math.round(Number(v) * (0.9 + r() * 0.25)) : undefined);
  const hours = Math.round(r() ** 3 * 200);
  return {
    id: `${id}x`,
    listing: {
      method: "psapi",
      indexed: new Date(Date.now() - hours * 3600_000 - 240_000).toISOString(),
      price: { type: "~b/o", amount: ex, currency },
      ...(r() < 0.8 ? { fee: 1200 } : {}),
      account: { name: `${SELLERS[index % 8]}${Math.floor(index / 8) || ""}#${1000 + index}`, online: r() < 0.6 ? {} : null },
    },
    item: {
      realm: "poe2",
      w: 2,
      h: 2,
      icon: "",
      league: LEAGUE,
      name: named ? (rarity === "Unique" ? lines[2] : ["Doom Veil", "Grim Song", "Vortex Turn", "Oblivion Coil", "Soul Loop"][index % 5]) : "",
      typeLine: named ? lines[3] : lines[2],
      baseType: named ? lines[3] : lines[2],
      rarity,
      ilvl: 78 + Math.floor(r() * 8),
      identified: true,
      sockets: [],
      properties: [
        ["[Quality]", "Quality", 6], ["Spirit", "Spirit", 25], ["[Physical] Damage", "Physical Damage", 9],
        ["[Critical|Critical Hit] Chance", "Critical Hit Chance", 12], ["Attacks per Second", "Attacks per Second", 13],
        ["[Armour]", "Armour", 16], ["[Evasion|Evasion Rating]", "Evasion Rating", 17], ["[EnergyShield|Energy Shield]", "Energy Shield", 18],
      ].flatMap(([name, key, type]) => (prop(String(key)) ? [{ name, values: [[key === "Quality" ? `+${prop(key)}%` : prop(String(key)), 1]], displayMode: 0, type }] : [])),
      requirements: [{ name: "Level", values: [["72", 0]], displayMode: 0 }, { name: "[Intelligence|Int]", values: [["98", 0]], displayMode: 1 }],
      grantedSkills: lines.filter((l) => l.startsWith("Grants Skill: ")).map((l) => ({ name: "Grants Skill", values: [[l.slice(14), 25]], displayMode: 0 })),
      corrupted: lines.includes("Corrupted") || undefined,
      implicitMods: mods.implicit,
      ...explicitFields(explicit, world.mods ?? "flags"),
      veiledMods: hidden,
      bondedMods: mods.rune.length && index % 2 ? ["[ShamanOnlyMods|Bonded]: 12% increased [Spirit]"] : undefined,
      runeMods: mods.rune,
      enchantMods: mods.enchant,
      extended: {
        ar: vary(prop("Armour")),
        ev: vary(prop("Evasion Rating")),
        es: vary(prop("Energy Shield")),
        ...(prop("Physical Damage") ? { pdps: 312.4, edps: 88.1, dps: 400.5 } : {}),
        ...tierTables(explicit),
      },
    },
  };
}
