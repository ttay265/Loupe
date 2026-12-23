// Font trong danh sách chọn. Toàn bộ là font mở (OFL) đóng gói sẵn, trừ Exocet
// của Diablo 2: đó là font bán của Emigre nên chỉ dùng khi máy người chơi đã có.

export const FONT_GROUPS = ["dark", "classic", "scifi", "pixel", "plain"] as const;
export type FontGroup = (typeof FONT_GROUPS)[number];

export interface GameFont {
  id: string;
  name: string;
  /** Tên family theo thứ tự ưu tiên. */
  family: string[];
  group: FontGroup;
  /** Font không có dấu tiếng Việt: nhãn tiếng Việt mượn font này cho cùng chất. */
  mate?: string;
  /** Sinh ra để đọc, nên dùng luôn cho chữ nhỏ. */
  body?: boolean;
}

export const EXOCET = "Exocet";

const font = (id: string, name: string, group: FontGroup, more: Partial<GameFont> = {}): GameFont => ({
  id, name, group, family: [name], ...more,
});
export const FONTS: GameFont[] = [
  font("diablo2", "Diablo 2", "dark", { family: [EXOCET, "Almendra SC"], mate: "Alegreya SC" }),
  font("grenze", "Grenze", "dark"),
  font("grenze-gotisch", "Grenze Gotisch", "dark"),
  font("pirata-one", "Pirata One", "dark", { mate: "Grenze Gotisch" }),
  font("uncial-antiqua", "Uncial Antiqua", "dark", { mate: "Grenze" }),
  font("medievalsharp", "MedievalSharp", "dark", { mate: "Philosopher" }),
  font("metamorphous", "Metamorphous", "dark", { mate: "Philosopher" }),
  font("cinzel", "Cinzel", "classic", { mate: "Alegreya SC" }),
  font("alegreya-sc", "Alegreya SC", "classic"),
  font("cormorant-sc", "Cormorant SC", "classic"),
  font("texturina", "Texturina", "classic"),
  font("philosopher", "Philosopher", "classic"),
  font("chakra-petch", "Chakra Petch", "scifi"),
  font("exo-2", "Exo 2", "scifi"),
  font("tektur", "Tektur", "scifi"),
  font("orbitron", "Orbitron", "scifi", { mate: "Exo 2" }),
  font("saira-condensed", "Saira Condensed", "scifi"),
  font("black-ops-one", "Black Ops One", "scifi"),
  font("vt323", "VT323", "pixel"),
  font("press-start-2p", "Press Start 2P", "pixel", { mate: "VT323" }),
  font("handjet", "Handjet", "pixel"),
  font("lexend", "Lexend", "plain", { body: true }),
];

/** Phần trăm thu phóng (theo tên gói) để đổi font mà chữ không to nhỏ bất thường, lấy Grenze làm chuẩn. */
export const FIT: Record<string, number> = {
  "cinzel": 82, "almendra-sc": 94, "metamorphous": 80, "uncial-antiqua": 77, "medievalsharp": 84,
  "pirata-one": 88, "texturina": 89, "alegreya-sc": 93, "philosopher": 95, "chakra-petch": 90,
  "exo-2": 91, "tektur": 85, "orbitron": 80, "saira-condensed": 91, "black-ops-one": 87,
  "vt323": 112, "press-start-2p": 56, "handjet": 98, "lexend": 87,
};

const OWN = "file:";
export const ownId = (file: string) => OWN + file;
export const ownFile = (id: string) => (id.startsWith(OWN) ? id.slice(OWN.length) : undefined);
export const ownName = (file: string) => file.replace(/\.\w+$/, "").replace(/[_-]+/g, " ");
export const isExocet = (file: string) => /exocet|diablo|avqest/i.test(file);

export interface Faces {
  /** Tên món đồ, con số: luôn là tiếng Anh và chữ số. */
  game: string;
  /** Tiêu đề, tab: có thể là tiếng Việt. */
  title: string;
  /** Phần chữ còn lại. */
  body: string;
  /** Chữ nhỏ có đang dùng font đã chọn không (cần phóng lại cho bằng Archivo). */
  bodyIsGame: boolean;
}
const PLAIN = '"Archivo Variable", system-ui, sans-serif';
const stack = (names: string[], rest: string) => [...names.map((n) => JSON.stringify(n)), rest].join(", ");

/** `ownVi`: font riêng của người dùng có dấu tiếng Việt hay không. */
export function facesFor(id: string, everywhere: boolean, lang: "vi" | "en", ownVi = true): Faces {
  const file = ownFile(id);
  const f: GameFont = file
    ? { id, name: ownName(file), family: [ownFamily(file)], group: "plain", mate: ownVi ? undefined : "Grenze" }
    : (FONTS.find((x) => x.id === id) ?? FONTS.find((x) => x.id === "grenze")!);
  const game = stack(f.family, '"Grenze", serif');
  const title = lang === "vi" && f.mate ? stack([f.mate], '"Grenze", serif') : game;
  const wide = everywhere || Boolean(f.body);
  return { game, title, body: wide ? title : PLAIN, bodyIsGame: wide };
}
export const ownFamily = (file: string) => `Own ${file.replace(/["\\]/g, "")}`;
