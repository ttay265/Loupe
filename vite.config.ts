import path from "node:path";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const at = (p: string) => path.resolve(import.meta.dirname, p);

export const alias = [
  { find: "@/web/Config", replacement: at("src/shims/Config.ts") },
  { find: "@/web/background/IPC", replacement: at("src/shims/IPC.ts") },
  { find: "@/web/background/Prices", replacement: at("src/shims/Prices.ts") },
  { find: /^@\/web\/overlay\/(widgets|interfaces)$/, replacement: at("src/shims/widgets.ts") },
  { find: /^@\//, replacement: `${at("engine/src")}/` },
  { find: /^@ipc\//, replacement: `${at("engine/ipc")}/` },
  { find: /^@shared\//, replacement: `${at("shared")}/` },
];

export default defineConfig({
  plugins: [vue()],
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
