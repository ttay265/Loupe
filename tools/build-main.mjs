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
// Giấy phép OFL buộc kèm bản quyền theo font.
const fonts = path.join(root, "node_modules/@fontsource");
const licenses = fs.readdirSync(fonts).map((f) => `==== ${f}\n\n${fs.readFileSync(path.join(fonts, f, "LICENSE"), "utf8")}`);
licenses.push(`==== archivo\n\n${fs.readFileSync(path.join(`${fonts}-variable`, "archivo/LICENSE"), "utf8")}`);
fs.writeFileSync(path.join(root, "dist/ui/font-licenses.txt"), licenses.join("\n\n"));
fs.copyFileSync(path.join(root, "build/icon.png"), path.join(root, "dist/icon.png"));
