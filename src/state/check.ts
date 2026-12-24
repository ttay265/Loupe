// Món đồ đang check: các tab, bộ lọc, lần tìm hiện tại và giá suy ra.
import { computed, markRaw, reactive, shallowRef, triggerRef, watch } from "vue";
import { ITEMS_ITERATOR, type BaseType } from "@/assets/data";
import { ItemRarity, parseClipboard, type ParsedItem } from "@/parser";
import { apiToSatisfySearch, RATE_LIMIT_RULES, tradeTag } from "@/web/price-check/trade/common";
import { execBulkSearch } from "@/web/price-check/trade/pathofexile-bulk";
import {
  createTradeRequest,
  requestResults,
  requestTradeResultList,
  type PricingResult,
} from "@/web/price-check/trade/pathofexile-trade";
import type { StatFilter } from "@/web/price-check/filters/interfaces";
import type { ModNotes } from "../logic/notes";
import { estimate, headline, type Estimate } from "../logic/estimate";
import { toProblem, type Problem } from "../logic/errors";
import { exchangeSection } from "../logic/exchange";
import { uniqueKind } from "../logic/kinds";
import { toEx } from "../logic/money";
import { buildRows, type Row } from "../logic/rows";
import { buildTabs, retune, rowKey, type Tab, type TabId } from "../logic/tabs";
import { remember } from "./history";
import { loadLeagues } from "./leagues";
import { settings } from "./settings";
import { modNotes } from "../shims/IPC";
import {
  loadRates,
  ninjaExchange,
  ninjaUnique,
  rates,
  type NinjaPrice,
} from "../shims/Prices";

export interface Listing {
  id: string;
  amount: number;
  currency: string;
  ex?: number;
  seller: string;
  status: "online" | "afk" | "offline";
  instant: boolean;
  mine: boolean;
  age: string;
  itemLevel?: string;
  quality?: string;
  /** Cùng một người treo nhiều món giống nhau. */
  count: number;
  stock?: number;
  item?: PricingResult["displayItem"];
  notes?: ModNotes;
}

export interface Check {
  raw: string;
  item: ParsedItem;
  name: string;
  base: string;
  tabs: Tab[];
  active: TabId;
  tolerance: number;
}

export type Phase = "idle" | "searching" | "waiting" | "done" | "failed";

const FIRST_PAGES = 2;
const PAGE = 10;
const MAX_PAGES = 4;
const ENOUGH_SELLERS = 10;

export const check = shallowRef<Check | null>(null);
/** Text lấy từ game mà parser không đọc được. */
export const unreadable = shallowRef<{ raw: string; reason: string } | null>(null);
/** Unique chưa identify và có nhiều khả năng. */
export const candidates = shallowRef<BaseType[]>([]);
export const ninja = shallowRef<NinjaPrice | null>(null);
/** Đang hỏi giá Currency Exchange, chưa biết có hay không. */
export const pricing = shallowRef(false);

export const search = reactive({
  phase: "idle" as Phase,
  problem: null as Problem | null,
  total: 0,
  inexact: false,
  queryId: "",
  countdown: 0,
});
export const listings = shallowRef<Listing[]>([]);
/** Listing của lần tìm trước, giữ lại cho đỡ nháy trong lúc chờ kết quả mới. */
export const stale = shallowRef(false);

const touched = new Set<string>();
const lastKeys = reactive<Partial<Record<TabId, string>>>({});
const results = new Map<TabId, { listings: Listing[]; total: number; queryId: string; inexact: boolean }>();
let seq = 0;

export const tab = computed<Tab | null>(
  () => check.value?.tabs.find((t) => t.id === check.value!.active) ?? null,
);
export const rows = computed<Row[]>(() => {
  const c = check.value;
  return c && tab.value ? buildRows(c.item, tab.value.stats, c.active === "unique") : [];
});
export const isBulk = computed(() => {
  const c = check.value;
  return Boolean(
    c && tab.value && c.active === "exact" &&
      apiToSatisfySearch(c.item, tab.value.stats, tab.value.filters) === "bulk",
  );
});

/** Nội dung câu tìm hiện tại; khác với lần tìm trước nghĩa là cần tìm lại. */
const queryKey = computed(() => {
  const c = check.value;
  const t = tab.value;
  if (!c || !t) return "";
  if (isBulk.value) return `bulk:${tradeTag(c.item)}:${settings.leagueId}`;
  try {
    return JSON.stringify([settings.leagueId, createTradeRequest(t.filters, t.stats, c.item)]);
  } catch (e) {
    return `invalid:${(e as Error).message}`;
  }
});
export const dirty = computed(() => {
  const c = check.value;
  return Boolean(c && lastKeys[c.active] !== undefined && lastKeys[c.active] !== queryKey.value);
});

const rate = (found: Listing[], bulk: boolean) =>
  estimate(
    found.filter((l) => l.ex !== undefined && !l.mine).map((l) => ({ id: l.id, ex: l.ex! })),
    bulk ? ninja.value?.ex : undefined,
  );
export const verdict = computed<Estimate | null>(() => rate(listings.value, isBulk.value));

/** Giá ước tính từ web trade, một con số, theo kiểu người dùng chọn trong cài đặt. */
export const asking = computed(() =>
  verdict.value ? headline(verdict.value, settings.mainPrice) : undefined,
);

/** Món bán trên Currency Exchange thì giá ở đó là con số chính, không phải giá treo trên web trade. */
export const market = computed(() => {
  const c = check.value;
  return c && sectionOf(c.item) ? ninja.value : null;
});
function sectionOf(item: ParsedItem) {
  // logbook, fragment đã có mod riêng thì không đổi trên sàn được nữa
  if (item.rarity && item.rarity !== ItemRarity.Normal) return;
  return exchangeSection(item.info);
}

/** Phần còn lại của hạn mức tìm kiếm mà trang trade cho phép (0..1). */
export const budget = computed(() => {
  let left = 1;
  for (const rl of RATE_LIMIT_RULES.SEARCH)
    if (rl.max > 1) left = Math.min(left, rl.available / rl.max);
  return left;
});

// ---- mở món đồ ----

export function openItem(raw: string) {
  cancel();
  touched.clear();
  forgetResults();
  candidates.value = [];
  priceJob += 1;
  pricing.value = false;
  ninja.value = null;
  unreadable.value = null;

  const parsed = parseClipboard(raw);
  if (parsed.isErr()) {
    check.value = null;
    unreadable.value = { raw, reason: String(parsed.error).split("|")[0] };
    return;
  }
  const item = parsed.value;

  if (item.rarity === ItemRarity.Unique && item.isUnidentified && !item.info.unique) {
    const options = uniquesOnBase(item.info.refName);
    if (options.length !== 1) {
      check.value = null;
      candidates.value = options;
      pending = { raw, item };
      return;
    }
    return start(raw, { ...item, info: options[0] });
  }
  start(raw, item);
}

function forgetResults() {
  results.clear();
  for (const k of Object.keys(lastKeys)) delete lastKeys[k as TabId];
  listings.value = [];
  stale.value = false;
  Object.assign(search, { phase: "idle", problem: null, total: 0, queryId: "", inexact: false });
}

let pending: { raw: string; item: ParsedItem } | null = null;
export function chooseCandidate(info: BaseType) {
  if (!pending) return;
  const { raw, item } = pending;
  candidates.value = [];
  start(raw, { ...item, info });
}

function uniquesOnBase(base: string) {
  const out: BaseType[] = [];
  for (const u of ITEMS_ITERATOR(JSON.stringify(base)))
    if (u.namespace === "UNIQUE" && u.unique!.base === base && !out.some((o) => o.refName === u.refName))
      out.push(u);
  return out;
}

function start(raw: string, item: ParsedItem) {
  const { tabs, active } = buildTabs(item, options());
  // Chỉ phần người dùng chỉnh được mới cần reactive; nguồn gốc mod thì không.
  for (const t of tabs) for (const s of t.stats) markRaw(s.sources);
  check.value = {
    raw,
    item: markRaw(item),
    ...titles(raw, item),
    tabs: reactive(tabs) as Tab[],
    active,
    tolerance: settings.tolerance,
  };
  void loadRates();
  if (sectionOf(item) && settings.useNinja) return void loadMarket(item, settings.searchOnOpen);
  void loadNinja(item);
  if (settings.searchOnOpen) void run();
}

const options = (tolerance = settings.tolerance) => ({
  league: settings.leagueId ?? "Standard",
  listing: settings.listing,
  tolerance,
});

export function titles(raw: string, item: ParsedItem) {
  const base =
    item.rarity === ItemRarity.Unique && item.info.unique ? item.info.unique.base : item.info.name;
  const lines = raw.split(/\r?\n/);
  const at = lines.findIndex((l) => l.startsWith("Rarity: "));
  const own = at >= 0 ? lines[at + 1] : undefined;
  const named =
    item.rarity === ItemRarity.Unique
      ? item.info.name
      : item.rarity === ItemRarity.Rare && !item.isUnidentified
        ? (own ?? base)
        : item.info.name;
  return { name: named, base };
}

async function loadNinja(item: ParsedItem) {
  const kind = uniqueKind(item);
  if (!kind || !item.info.unique) return;
  const price = await ninjaUnique(kind, item.info.refName, item.info.unique.base, Boolean(item.isCorrupted));
  if (check.value?.item === item) ninja.value = price;
}

/** poe.ninja không trả lời sau chừng này thì cứ tìm trên web trade, giá sàn về sau thì thay vào. */
const PATIENCE = 4000;
let priceJob = 0;
/** Hỏi giá Currency Exchange trước; không có thì mới tìm trên web trade (nếu `fallback`). */
async function loadMarket(item: ParsedItem, fallback: boolean) {
  const job = ++priceJob;
  // seq đổi nghĩa là người dùng đã tự bấm tìm hoặc đã đóng panel
  const id = seq;
  ninja.value = null;
  pricing.value = true;
  if (!settings.leagueId) await loadLeagues();
  if (job !== priceJob) return;
  if (!settings.leagueId) {
    pricing.value = false;
    if (fallback && id === seq) noLeague();
    return;
  }
  const timer = setTimeout(() => {
    if (job !== priceJob || !fallback || id !== seq) return;
    pricing.value = false;
    void run();
  }, PATIENCE);
  const price = await ninjaExchange(sectionOf(item)!, item.info.refName, tradeTag(item));
  clearTimeout(timer);
  if (job !== priceJob) return;
  ninja.value = price;
  pricing.value = false;
  if (price) save(check.value!);
  else if (fallback && id === seq) void run();
}

// Giá sàn là của từng league: đổi league thì coi như mở lại món đó.
watch(
  () => settings.leagueId,
  (_, before) => {
    const c = check.value;
    if (!before || !c || !sectionOf(c.item) || !settings.useNinja) return;
    const again = settings.searchOnOpen || (settings.liveSearch && lastKeys[c.active] !== undefined);
    cancel();
    forgetResults();
    void loadMarket(c.item, again);
  },
);
watch(
  () => settings.useNinja,
  () => {
    const c = check.value;
    if (c && sectionOf(c.item)) void loadMarket(c.item, settings.searchOnOpen && search.phase === "idle");
  },
);

export function closeItem() {
  cancel();
}

// ---- chỉnh bộ lọc ----

export function selectTab(id: TabId) {
  const c = check.value;
  if (!c || c.active === id) return;
  cancel();
  c.active = id;
  triggerRef(check);
  const old = results.get(id);
  stale.value = false;
  if (old) {
    listings.value = old.listings;
    Object.assign(search, { phase: "done", problem: null, ...pick(old) });
  } else {
    listings.value = [];
    Object.assign(search, { phase: "idle", problem: null, total: 0, queryId: "" });
    if (settings.searchOnOpen) void run();
  }
}
const pick = ({ total, queryId, inexact }: { total: number; queryId: string; inexact: boolean }) => ({
  total,
  queryId,
  inexact,
});

export function setBound(row: Row, side: "min" | "max", value: number | "") {
  const roll = row.stat.roll;
  if (!roll) return;
  roll[side] = value === "" || Number.isNaN(value) ? undefined : value;
  row.stat.disabled = false;
  touched.add(rowKey(check.value!.active, row.index));
}

export function toggle(row: Row, on = row.stat.disabled) {
  row.stat.disabled = !on;
}

export function setTolerance(percent: number) {
  const c = check.value;
  if (!c) return;
  c.tolerance = percent;
  retune(c.item, c.tabs, options(percent), touched);
  triggerRef(check);
}

/** Dòng đang bật kém giá trị nhất, ứng viên để bỏ khi không tìm ra món nào. */
export function weakest(): Row | undefined {
  const on = rows.value.filter((r) => !r.stat.disabled && !r.stat.not && !r.hidden);
  return on.length > 1 ? on.reduce((a, b) => (rank(b) < rank(a) ? b : a)) : undefined;
}
const rank = (r: Row) =>
  (r.section === "property" ? 100 : 0) - (r.tiers[0] ?? 3) + (r.section === "combined" ? 5 : 0);

// ---- tìm ----

let retryTimer: ReturnType<typeof setInterval> | undefined;
let liveTimer: ReturnType<typeof setTimeout> | undefined;

function cancel() {
  seq += 1;
  clearInterval(retryTimer);
  clearTimeout(liveTimer);
  search.countdown = 0;
  if (search.phase === "searching" || search.phase === "waiting") search.phase = "idle";
}

export async function run() {
  const c = check.value;
  const t = tab.value;
  if (!c || !t) return;
  cancel();
  const id = seq;
  const at = c.active;
  if (!settings.leagueId) {
    search.phase = "searching";
    await loadLeagues();
    if (id !== seq) return;
  }
  if (!settings.leagueId) return noLeague();
  t.filters.trade.league = settings.leagueId;
  search.phase = "searching";
  search.problem = null;
  stale.value = listings.value.length > 0;
  lastKeys[at] = queryKey.value;

  try {
    if (isBulk.value) await runBulk(c, t, id);
    else await runTrade(c, t, id);
    if (id !== seq) return;
    search.phase = "done";
    results.set(at, { listings: listings.value, ...pick(search) });
    save(c);
  } catch (e) {
    if (id !== seq) return;
    const problem = toProblem(e);
    search.problem = problem;
    if (problem.kind === "wait" && problem.auto) countdown(problem.seconds, id);
    else search.phase = "failed";
  }
}

function noLeague() {
  search.phase = "failed";
  search.problem = { kind: "league" };
}

async function runTrade(c: Check, t: Tab, id: number) {
  const league = settings.leagueId!;
  const body = createTradeRequest(t.filters, t.stats, c.item);
  const found = await requestTradeResultList(body, league);
  if (id !== seq) return;
  Object.assign(search, {
    total: found.total,
    queryId: found.id,
    inexact: Boolean(found.inexact),
  });

  const pages: PricingResult[][] = [];
  const load = async (n: number) => {
    const ids = found.result.slice(n * PAGE, (n + 1) * PAGE);
    if (!ids.length) return;
    pages[n] = await requestResults(found.id, ids, { accountName: settings.accountName });
    if (id !== seq) return;
    // Trang sau có thể về trước; chỉ hiện phần liền mạch từ đầu.
    const ready: PricingResult[] = [];
    for (const p of pages) {
      if (!p) break;
      ready.push(...p);
    }
    listings.value = group(ready);
    stale.value = false;
  };
  await Promise.all(Array.from({ length: FIRST_PAGES }, (_, n) => load(n)));
  for (let n = FIRST_PAGES; n < MAX_PAGES && id === seq; n++) {
    if (listings.value.length >= ENOUGH_SELLERS || n * PAGE >= found.result.length) break;
    await load(n);
  }
  if (id === seq && !found.result.length) {
    listings.value = [];
    stale.value = false;
  }
}

async function runBulk(c: Check, t: Tab, id: number) {
  const self = tradeTag(c.item);
  const have = ["divine", "exalted", "chaos"].filter((h) => h !== self);
  t.filters.trade.listingType = "online";
  const found = await execBulkSearch(c.item, t.filters, have, { accountName: settings.accountName });
  if (id !== seq) return;
  const out: Listing[] = [];
  let total = 0;
  for (const side of found) {
    if (!side) continue;
    total += side.total;
    search.queryId = side.queryId;
    for (const o of side.listed) {
      const amount = o.exchangeAmount / o.itemAmount;
      out.push({
        id: `${o.id}:${side.haveTag}`,
        amount,
        currency: side.haveTag,
        ex: toEx(amount, side.haveTag, rates.value),
        seller: o.accountName,
        status: o.accountStatus,
        instant: false,
        mine: o.isMine,
        age: o.relativeDate,
        count: 1,
        stock: o.stock,
      });
    }
  }
  out.sort((a, b) => (a.ex ?? Infinity) - (b.ex ?? Infinity));
  search.total = total;
  listings.value = out;
  stale.value = false;
}

/** Gộp các món cùng người bán, cùng giá: một người không phải là một thị trường. */
export function group(found: PricingResult[]): Listing[] {
  const out: Listing[] = [];
  for (const r of found) {
    const twin = out.find(
      (l) => l.seller === r.accountName && l.currency === r.priceCurrency && l.amount === r.priceAmount,
    );
    if (twin) {
      twin.count += 1;
      continue;
    }
    out.push({
      id: r.id,
      amount: r.priceAmount,
      currency: r.priceCurrency,
      ex: toEx(r.priceAmount, r.priceCurrency, rates.value),
      seller: r.accountName,
      status: r.accountStatus,
      instant: r.isInstantBuyout,
      mine: r.isMine,
      age: r.relativeDate,
      itemLevel: r.itemLevel,
      quality: r.quality,
      count: 1,
      item: r.displayItem,
      notes: modNotes(r.id),
    });
  }
  return out;
}

function countdown(seconds: number, id: number) {
  search.phase = "waiting";
  search.countdown = seconds;
  retryTimer = setInterval(() => {
    if (id !== seq) return clearInterval(retryTimer);
    search.countdown -= 1;
    if (search.countdown <= 0) void run();
  }, 1000);
}

function save(c: Check) {
  keep(c, c.active, market.value?.ex ?? asking.value);
}
function keep({ raw, name, base, item }: Check, id: TabId, ex: number | undefined) {
  remember({ raw, name, base, rarity: item.rarity ?? "" }, id, ex);
}

// Đổi kiểu con số to thì giá trong lịch sử của món đang mở cũng đổi theo, ở mọi tab đã tìm.
watch(
  () => settings.mainPrice,
  () => {
    const c = check.value;
    if (!c || market.value) return;
    for (const [id, found] of results) {
      const v = rate(found.listings, Boolean(lastKeys[id]?.startsWith("bulk:")));
      keep(c, id, v ? headline(v, settings.mainPrice) : undefined);
    }
  },
);

// Tỷ giá về sau kết quả tìm thì quy đổi lại.
watch(rates, (r) => {
  if (!listings.value.length) return;
  listings.value = listings.value.map((l) => ({ ...l, ex: toEx(l.amount, l.currency, r) }));
  if (check.value && search.phase === "done") save(check.value);
});

// Tìm lại sau khi ngừng chỉnh, miễn là còn dư hạn mức.
watch(queryKey, () => {
  clearTimeout(liveTimer);
  if (!settings.liveSearch || !dirty.value || search.phase === "waiting") return;
  liveTimer = setTimeout(() => {
    if (dirty.value && budget.value >= 0.35) void run();
  }, 650);
});

watch(
  () => settings.listing,
  (listing) => {
    for (const t of check.value?.tabs ?? []) t.filters.trade.listingType = listing;
  },
);

export const tradeUrl = computed(() => {
  const c = check.value;
  const t = tab.value;
  const league = settings.leagueId;
  if (!c || !t || !league) return "";
  const site = "https://www.pathofexile.com/trade2";
  const where = encodeURIComponent(league);
  if (isBulk.value)
    return search.queryId ? `${site}/exchange/poe2/${where}/${search.queryId}` : `${site}/exchange/poe2/${where}`;
  if (search.queryId && !dirty.value) return `${site}/search/poe2/${where}/${search.queryId}`;
  const q = encodeURIComponent(JSON.stringify(createTradeRequest(t.filters, t.stats, c.item)));
  return `${site}/search/poe2/${where}?q=${q}`;
});

export type { StatFilter };
