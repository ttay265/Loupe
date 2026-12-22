import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const common = {
  bundle: true,
  platform: "node",
  external: ["electron", "uiohook-napi", "electron-overlay-window"],
  absWorkingDir: root,
  format: "cjs",
  define: { "import.meta.dirname": "__dirname" },
};
await esbuild.build({ ...common, entryPoints: ["main/main.ts"], outfile: "dist/main.cjs" });
await esbuild.build({ ...common, entryPoints: ["main/preload.ts"], outfile: "dist/preload.cjs" });
fs.copyFileSync(path.join(root, "build/icon.png"), path.join(root, "dist/icon.png"));
