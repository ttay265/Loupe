export type ListingType = "securable" | "available" | "online" | "any";

export const THEMES = ["verdigris", "ember", "graphite", "rain", "plum", "late", "contrast"] as const;
export type Theme = (typeof THEMES)[number];

export type KbRow = [rumor: string, map: string, mods: string, rating: string];

export interface Settings {
  version: 1;
  leagueId: string | null;
  uiLang: "vi" | "en";
  windowTitle: string;
  accountName: string;

  /** Giữ phím này + `peekKey` để xem nhanh, rời chuột là panel tự đóng. */
  peekMod: "Ctrl" | "Alt";
  peekKey: string | null;
  /** Mở panel và khóa chuột vào đó luôn. */
  lockKey: string | null;
  overlayKey: string;
  /** Gõ /hideout vào chat. */
  hideoutKey: string | null;

  listing: ListingType;
  /** Phần trăm cho phép thấp hơn roll của món đang check. */
  tolerance: number;
  coreCurrency: "exalted" | "chaos";
  /** Con số to: mức nên treo, hay đầu dưới của vùng giá. */
  mainPrice: "fair" | "low";
  searchOnOpen: boolean;
  liveSearch: boolean;
  useNinja: boolean;
  /** Rê vào map trên bản đồ World thì hiện tier của layout. */
  mapTier: boolean;
  /** Bảng trong sổ tay mà người dùng đã sửa: tên bảng, rồi các dòng của từng phần. Chưa sửa thì không có. */
  kb: Record<string, KbRow[][]>;

  restoreClipboard: boolean;
  copyDelay: number;
  /** Cỡ cả panel, nhân thêm với mức tự chỉnh theo màn hình. */
  scale: number;
  /** Chỉ cỡ chữ. */
  textScale: number;
  theme: Theme;
  /** id trong src/logic/fonts.ts, hoặc "file:tên" cho font người dùng tự thêm. */
  font: string;
  /** Dùng font đó cho cả chữ nhỏ, không chỉ tên món và con số. */
  fontEverywhere: boolean;
  /** Bỏ chuyển động, kể cả khi Windows không yêu cầu. */
  calm: boolean;
  gpu: boolean;
}

export const defaultSettings = (): Settings => ({
  version: 1,
  leagueId: null,
  uiLang: "vi",
  windowTitle: "Path of Exile 2",
  accountName: "",
  peekMod: "Ctrl",
  peekKey: "D",
  lockKey: "Ctrl + Alt + D",
  overlayKey: "Shift + Space",
  hideoutKey: "F5",
  listing: "securable",
  tolerance: 10,
  coreCurrency: "exalted",
  mainPrice: "fair",
  searchOnOpen: true,
  liveSearch: true,
  useNinja: true,
  mapTier: true,
  kb: {},
  restoreClipboard: false,
  copyDelay: 48,
  scale: 1,
  textScale: 1,
  theme: "verdigris",
  font: "grenze",
  fontEverywhere: false,
  calm: false,
  gpu: true,
});

export interface BootInfo {
  version: string;
  settings: Settings;
  /** Lần chạy đầu và đã lấy được cài đặt từ Exiled Exchange 2. */
  importedFromEE2: boolean;
}

export interface ItemEvent {
  text: string;
  /** Vị trí con trỏ, đơn vị DIP toàn màn hình. */
  x: number;
  y: number;
  locked: boolean;
}

/** Một từ đọc được trên màn hình, đơn vị pixel thật tính từ góc cửa sổ game. */
export interface ScreenWord {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OverlayState {
  attached: boolean;
  game: boolean;
  interactive: boolean;
  /** Người dùng vừa bấm phím mở overlay (không phải check giá). */
  byKey: boolean;
}

export interface TrackArea {
  from: { x: number; y: number };
  area: { x: number; y: number; width: number; height: number };
  holdKey: string;
  threshold: number;
  dpr: number;
}

export interface ProxyResponse {
  status: number;
  headers: Array<[string, string]>;
  body: string;
}

export interface Bridge {
  boot(): Promise<BootInfo>;
  /** Giao diện đã sẵn sàng nhận sự kiện. */
  mounted(): void;
  save(settings: Settings): void;
  fetch(
    url: string,
    init?: { method?: string; headers?: Record<string, string>; body?: string },
  ): Promise<ProxyResponse>;
  /** `update`: chỉ đổi khung của lần xem nhanh đang chạy, không bắt đầu lần mới. */
  trackArea(area: TrackArea, update?: boolean): void;
  focusGame(): void;
  /** Con trỏ đang ở trong ô gõ chữ dài, để Shift + Space không đóng panel. */
  typing(on: boolean): void;
  openExternal(url: string): void;
  login(): Promise<void>;
  /** Tên các file font người dùng đã thêm. */
  fonts(): Promise<string[]>;
  fontData(file: string): Promise<Uint8Array | null>;
  openFonts(): void;
  restart(): void;
  quit(): void;
  onItem(cb: (e: ItemEvent) => void): void;
  onCopyFailed(cb: () => void): void;
  onState(cb: (e: OverlayState) => void): void;
  onLeave(cb: () => void): void;
  onHotkeyBusy(cb: (keys: string[]) => void): void;
  /** Chữ quanh con trỏ khi bản đồ World đang mở, từng dòng một. */
  onMapText(cb: (lines: ScreenWord[][]) => void): void;
}
