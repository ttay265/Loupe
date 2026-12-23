import { computed, ref, watch } from "vue";
import { EXOCET, facesFor, isExocet, ownFamily, ownFile, ownId } from "../logic/fonts";
import { bridge } from "../shims/bridge";
import { settings } from "./settings";

/** File font người dùng tự bỏ vào thư mục của Loupe. */
export const ownFonts = ref<string[]>([]);
/** Máy có Exocet thật (cài sẵn, hoặc nằm trong thư mục font). */
export const hasExocet = ref(false);
/** Font riêng nào thiếu dấu tiếng Việt. */
const lacksVi = ref(new Set<string>());

export const faces = computed(() =>
  facesFor(settings.font, settings.fontEverywhere, settings.uiLang, !lacksVi.value.has(settings.font)),
);

const INSTALLED = ["Exocet", "Exocet Blizzard", "Exocet Blizzard OT", "Exocet OT", "Diablo"].flatMap((n) =>
  ["", " Medium", " Heavy", " Light"].flatMap((w) => [n + w, n.replaceAll(" ", "") + w.replace(" ", "-")]),
);
const loaded = new Set<string>();

async function add(family: string, source: string | ArrayBuffer) {
  const face = await new FontFace(family, source).load();
  document.fonts.add(face);
  Object.assign(face, { sizeAdjust: fit(family) }); // TypeScript chưa biết thuộc tính này
}
async function loadFile(file: string, family: string) {
  if (loaded.has(family)) return;
  const data = await bridge().fontData(file);
  if (!data) return;
  await add(family, new Uint8Array(data).buffer);
  loaded.add(family);
}

const pen = () => document.createElement("canvas").getContext("2d")!;
/** Font lạ to nhỏ đủ kiểu: đo chữ x và H rồi canh về cỡ của Grenze, như FIT cho font có sẵn. */
function fit(family: string) {
  const g = pen();
  g.font = `100px "${family}"`;
  const tall = (s: string) => g.measureText(s).actualBoundingBoxAscent || 50;
  const scale = Math.sqrt((46.3 / tall("x")) * (60.7 / tall("H")));
  return `${Math.round(100 * Math.min(1.4, Math.max(0.5, scale)))}%`;
}

/** Chữ có dấu rơi về font dự phòng thì bề rộng đổi theo font dự phòng. */
function hasVietnamese(family: string) {
  const g = pen();
  const width = (rest: string) => {
    g.font = `80px "${family}", ${rest}`;
    return g.measureText("ếữợặ").width;
  };
  return width("monospace") === width("sans-serif");
}

export async function refreshFonts() {
  ownFonts.value = await bridge().fonts();
  const exocet = ownFonts.value.find(isExocet);
  try {
    if (exocet) await loadFile(exocet, EXOCET);
    else if (!loaded.has(EXOCET)) {
      await add(EXOCET, INSTALLED.map((n) => `local("${n}")`).join(", "));
      loaded.add(EXOCET);
    }
    hasExocet.value = loaded.has(EXOCET);
  } catch {
    hasExocet.value = false; // không có thì "Diablo 2" dùng Almendra SC
  }
  await Promise.all(ownFonts.value.map(loadOwn));
}
async function loadOwn(file: string) {
  try {
    await loadFile(file, ownFamily(file));
    if (!hasVietnamese(ownFamily(file))) lacksVi.value = new Set(lacksVi.value).add(ownId(file));
  } catch {
    ownFonts.value = ownFonts.value.filter((f) => f !== file); // file hỏng
  }
}

/** Lúc khởi động chỉ đọc thư mục font khi thật sự cần tới. */
export function initFonts() {
  watch(
    () => settings.font,
    (id) => {
      if (id === "diablo2" || ownFile(id)) void refreshFonts();
    },
    { immediate: true },
  );
}
