// Thay cho web/background/Prices.ts của EE2.
// Tỷ giá lấy từ poe.ninja (API công khai), nếu hỏng thì hỏi thẳng sàn đổi
// currency trên trang trade chính thức. Mỗi loại dữ liệu tải tối đa 1 lần/giờ.
import { computed, shallowRef } from "vue";
import { Host } from "./IPC";
import { settings } from "../state/settings";
import type { Rates } from "../logic/money";
import { TRADE_TAG_TO_REF } from "@/assets/data";

const TTL = 60 * 60 * 1000;
const RETRY = 5 * 60 * 1000;

export interface CoreCurrency {
  id: "exalted" | "chaos" | "div";
  abbrev: string;
  ref: string;
  text: string;
  icon: string;
}
export const DivCurrency: CoreCurrency = {
  id: "div",
  abbrev: "div",
  ref: "Divine Orb",
  text: "Divine Orb",
  icon: "",
};
const CORE: Record<"exalted" | "chaos", CoreCurrency> = {
  exalted: { id: "exalted", abbrev: "ex", ref: "Exalted Orb", text: "Exalted Orb", icon: "" },
  chaos: { id: "chaos", abbrev: "c", ref: "Chaos Orb", text: "Chaos Orb", icon: "" },
};

interface NinjaCore {
  primary: string;
  rates: Record<string, number>;
}
interface Spark {
  totalChange?: number;
  data?: Array<number | null>;
}
interface ExchangeOverview {
  core: NinjaCore;
  lines: Array<{ id: string; primaryValue: number; sparkline?: Spark }>;
  items: Array<{ id: string; name: string }>;
}
interface StashOverview {
  core: NinjaCore;
  lines: Array<{
    name: string;
    baseType?: string;
    primaryValue: number;
    listingCount?: number;
    corrupted?: boolean;
    detailsId?: string;
    sparkLine?: Spark;
  }>;
}

export interface NinjaPrice {
  ex: number;
  listings?: number;
  change?: number;
  url: string;
}

export const rates = shallowRef<Rates>(new Map([["exalted", 1]]));
export const ratesState = shallowRef<"none" | "loading" | "ok" | "failed">("none");
export const divInEx = computed(() => rates.value.get("divine"));

const memory = new Map<string, { at: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

async function ninja<T>(kind: "exchange" | "stash", type: string): Promise<T | null> {
  const league = settings.leagueId;
  if (!settings.useNinja || !league) return null;
  const key = `${league}/${kind}/${type}`;
  const hit = memory.get(key) ?? readDisk(key);
  if (hit && Date.now() - hit.at < (hit.data ? TTL : RETRY)) {
    memory.set(key, hit);
    return hit.data as T | null;
  }
  let job = inflight.get(key) as Promise<T | null> | undefined;
  if (!job) {
    const path = kind === "exchange" ? "exchange/current/overview" : "stash/current/item/overview";
    const query = new URLSearchParams({ league, type });
    job = Host.proxy(`poe.ninja/poe2/api/economy/${path}?${query}`)
      .then(async (r) => (r.ok ? ((await r.json()) as T) : null))
      .catch(() => null)
      .then((data) => {
        const slim = data && slimDown(data);
        const entry = { at: Date.now(), data: slim };
        memory.set(key, entry);
        if (slim) writeDisk(key, entry);
        inflight.delete(key);
        return slim as T | null;
      });
    inflight.set(key, job);
  }
  return job;
}

/** Chỉ giữ vài trường cần dùng: bản gốc của mục unique nặng tới vài trăm KB. */
function slimDown(data: unknown) {
  const { core, lines, items } = data as StashOverview & { items?: ExchangeOverview["items"] };
  if (!core?.rates || !Array.isArray(lines)) return null;
  return {
    core: { primary: core.primary, rates: core.rates },
    lines: lines.map((l) => {
      const spark = l.sparkLine ?? (l as { sparkline?: Spark }).sparkline;
      return {
        id: (l as unknown as { id: unknown }).id,
        name: l.name,
        baseType: l.baseType,
        primaryValue: l.primaryValue,
        listingCount: l.listingCount,
        corrupted: l.corrupted,
        sparkLine: spark && { totalChange: spark.totalChange },
      };
    }),
    items: items?.map(({ id, name }) => ({ id, name })),
  };
}
function readDisk(key: string) {
  try {
    return JSON.parse(localStorage.getItem(`ninja:${key}`)!) as { at: number; data: unknown };
  } catch {
    return null;
  }
}
function writeDisk(key: string, entry: unknown) {
  try {
    localStorage.setItem(`ninja:${key}`, JSON.stringify(entry));
  } catch {
    // đầy bộ nhớ thì thôi, còn bản trong RAM
  }
}

/** 1 đơn vị `primary` của poe.ninja bằng bao nhiêu Exalted. */
export function primaryInEx(core: NinjaCore): number | undefined {
  if (core.primary === "exalted") return 1;
  return core.rates.exalted || undefined;
}

export function ratesFromNinja(data: ExchangeOverview): Rates | null {
  const unit = primaryInEx(data.core);
  if (!unit) return null;
  const out = new Map<string, number>();
  for (const [tag, perPrimary] of Object.entries(data.core.rates))
    if (perPrimary > 0) out.set(tag, unit / perPrimary);
  out.set(data.core.primary, unit);
  for (const line of data.lines) {
    if (!(line.primaryValue > 0) || out.has(line.id)) continue;
    out.set(line.id, line.primaryValue * unit);
  }
  out.set("exalted", 1);
  return out;
}

let loadedFor = "";
let loadedAt = 0;
export async function loadRates(force = false) {
  const league = settings.leagueId;
  if (!league) return;
  if (!force && loadedFor === league && Date.now() - loadedAt < TTL) return;
  if (ratesState.value === "loading") return;
  if (loadedFor !== league) rates.value = new Map([["exalted", 1]]);
  ratesState.value = "loading";

  const data = await ninja<ExchangeOverview>("exchange", "Currency");
  let next = data && ratesFromNinja(data);
  if (!next?.has("divine")) next = await ratesFromTrade(league).catch(() => null);
  if (league !== settings.leagueId) {
    ratesState.value = "none";
    return loadRates();
  }
  if (next?.has("divine")) {
    rates.value = next;
    ratesState.value = "ok";
    loadedFor = league;
    loadedAt = Date.now();
  } else {
    ratesState.value = "failed";
  }
}

/** Dự phòng: xem mọi người đang đổi exalted lấy divine/chaos theo tỷ lệ nào. */
async function ratesFromTrade(league: string): Promise<Rates | null> {
  const out = new Map([["exalted", 1]]);
  for (const want of ["divine", "chaos"]) {
    const res = await Host.proxy(
      `www.pathofexile.com/api/trade2/exchange/${encodeURIComponent(league)}`,
      {
        method: "POST",
        headers: { "Accept": "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          engine: "new",
          query: { status: { option: "online" }, have: ["exalted"], want: [want] },
          sort: { have: "asc" },
        }),
      },
    );
    const body = (await res.json()) as {
      result?: Record<
        string,
        {
          listing: {
            offers: Array<{ exchange: { amount: number }; item: { amount: number } }>;
          };
        }
      >;
    };
    const quotes = Object.values(body.result ?? {})
      .map((r) => r.listing.offers[0])
      .filter(Boolean)
      .map((o) => o.exchange.amount / o.item.amount)
      .sort((a, b) => a - b)
      .slice(0, 12);
    if (quotes.length) out.set(want, quotes[Math.floor(quotes.length / 2)]);
  }
  return out;
}

const UNIQUE_TYPES = {
  weapon: "UniqueWeapons",
  armour: "UniqueArmours",
  accessory: "UniqueAccessories",
  flask: "UniqueFlasks",
  charm: "UniqueCharms",
  jewel: "UniqueJewels",
  relic: "UniqueSanctumRelics",
  tablet: "UniqueTablets",
} as const;
export type UniqueKind = keyof typeof UNIQUE_TYPES;

export async function ninjaUnique(
  kind: UniqueKind,
  name: string,
  base: string,
  corrupted: boolean,
): Promise<NinjaPrice | null> {
  const league = settings.leagueId;
  const data = await ninja<StashOverview>("stash", UNIQUE_TYPES[kind]);
  const unit = data && primaryInEx(data.core);
  if (!data || !unit || !league) return null;
  const same = data.lines.filter((l) => l.name === name && (!l.baseType || l.baseType === base));
  const line = same.find((l) => Boolean(l.corrupted) === corrupted) ?? same[0];
  return line ? toNinjaPrice(line, unit, league) : null;
}

/** Mục của poe.ninja chứa món hàng này, đoán theo loại và tên. */
export function exchangeType(name: string, category?: string): string {
  if (category?.startsWith("Uncut")) return "UncutGems";
  if (category === "Omen" || /^Omen /.test(name)) return "Ritual";
  if (/ Idol$|^Idol /.test(name)) return "Idols";
  if (/Soul Core/.test(name)) return "SoulCores";
  if (category === "SoulCore") return "Runes";
  if (/Essence/.test(name)) return "Essences";
  if (/Liquid (?!Verisium)/.test(name)) return "Delirium";
  if (/Catalyst$/.test(name)) return "Breach";
  if (/(Collarbone|Jawbone|Rib|Cranium|Vertebrae)$/.test(name)) return "Abyss";
  if (/Verisium|Alloy$|Flux/.test(name)) return "Verisium";
  if (/Splinter$/.test(name) || (category && category !== "Currency")) return "Fragments";
  return "Currency";
}

export async function ninjaCurrency(
  tag: string,
  name: string,
  category?: string,
): Promise<NinjaPrice | null> {
  const league = settings.leagueId;
  const data = await ninja<ExchangeOverview>("exchange", exchangeType(name, category));
  const unit = data && primaryInEx(data.core);
  const line = data?.lines.find((l) => l.id === tag) as
    | (ExchangeOverview["lines"][number] & { sparkLine?: Spark })
    | undefined;
  return unit && line && league ? toNinjaPrice(line, unit, league) : null;
}

function toNinjaPrice(
  line: { primaryValue: number; listingCount?: number; sparkLine?: Spark },
  unit: number,
  league: string,
): NinjaPrice {
  const slug = league.toLowerCase().replaceAll(" ", "").replace(/^hc(.+)$/, "$1hc");
  return {
    ex: line.primaryValue * unit,
    listings: line.listingCount,
    change: line.sparkLine?.totalChange,
    url: `https://poe.ninja/poe2/economy/${slug}`,
  };
}

// ---- phần engine cần ----

export function displayRounding(value: number): string {
  return Math.abs(value) < 10 ? String(Number(value.toFixed(1))) : String(Math.round(value));
}

const xchgRateCurrency = computed(() => CORE[settings.coreCurrency]);

export function usePoeninja() {
  return {
    xchgRateCurrency,
    cachedCurrencyByQuery(query: { name: string }, count: number) {
      let tag: string | undefined;
      for (const [t, ref] of TRADE_TAG_TO_REF) if (ref === query.name) tag = t;
      const ex = tag && rates.value.get(tag);
      if (!ex) return undefined;
      const div = rates.value.get("divine") ?? Infinity;
      const total = ex * count;
      if (total >= div * 0.95)
        return { min: total / div, max: total / div, currency: "div" as const };
      const core = settings.coreCurrency;
      const v = total / (rates.value.get(core) ?? 1);
      return { min: v, max: v, currency: core };
    },
  };
}
