import path from "node:path";
import vue from "@vitejs/plugin-vue";
import { defineConfig, type Plugin } from "vite";
import { FIT } from "./src/logic/fonts";

const at = (p: string) => path.resolve(import.meta.dirname, p);

export const alias = [
  { find: /^@\/assets\/data$/, replacement: at("src/shims/data.ts") },
  { find: "@/web/Config", replacement: at("src/shims/Config.ts") },
  { find: "@/web/background/IPC", replacement: at("src/shims/IPC.ts") },
  { find: "@/web/background/Prices", replacement: at("src/shims/Prices.ts") },
  { find: /^@\/web\/overlay\/(widgets|interfaces)$/, replacement: at("src/shims/widgets.ts") },
  { find: /^@\//, replacement: `${at("engine/src")}/` },
  { find: /^@ipc\//, replacement: `${at("engine/ipc")}/` },
  { find: /^@shared\//, replacement: `${at("shared")}/` },
];

/** Font: chỉ giữ bộ chữ Latin và Việt, bỏ .woff cũ, canh cỡ chữ cho các font đều nhau. */
const slimFonts: Plugin = {
  name: "slim-fonts",
  enforce: "pre",
  transform(code, id) {
    const pkg = /@fontsource[\w-]*\/([\w-]+)\/[\w-]+\.css/.exec(id)?.[1];
    if (!pkg) return;
    return code
      .split(/(?=\/\*)/)
      .filter((block) => /^\/\* [\w-]+?-(latin|latin-ext|vietnamese)-/.test(block) && !/-(cyrillic|greek)/.test(block))
      .join("")
      .replace(/, url\([^)]+\.woff\) format\('woff'\)/g, "")
      .replaceAll("@font-face {", `@font-face {\n  size-adjust: ${FIT[pkg] ?? 100}%;`);
  },
};

export default defineConfig({
  plugins: [slimFonts, vue()],
  resolve: { alias },
  build: {
    target: "esnext",
    outDir: "dist/ui", emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
    // bộ nén CSS gộp font-stretch: 92% vào "font: ..." thành cú pháp sai, mất font
    cssMinify: false,
  },
  server: { port: 5199, strictPort: true },
});
