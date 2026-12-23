// Ghép dist/ với Electron có sẵn trong node_modules thành release/Loupe/Loupe.exe.
// Lần đầu chép cả bộ Electron; các lần sau chỉ thay app.asar nên mất vài giây.
//   npm run build
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import asar from "@electron/asar";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "release/Loupe");
const win = (process.env.LOUPE_PLATFORM ?? process.platform) === "win32";
const target = win ? "win32-x64" : `${process.platform}-${process.arch}`;
export const EXE = path.join(OUT, win ? "Loupe.exe" : "Loupe");

const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));

export async function pack() {
  const dist = process.env.LOUPE_ELECTRON ?? path.join(ROOT, "node_modules/electron/dist");
  const version = read(path.join(ROOT, "node_modules/electron/package.json")).version;
  const stamp = path.join(OUT, "electron-version.txt");
  const fresh = !fs.existsSync(EXE) || !fs.existsSync(stamp) || fs.readFileSync(stamp, "utf8") !== version;
  if (fresh) await copyRuntime(dist, version, stamp);

  const stage = path.join(ROOT, "release/.stage");
  fs.rmSync(stage, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, "dist"), path.join(stage, "dist"), { recursive: true });
  const pkg = read(path.join(ROOT, "package.json"));
  fs.writeFileSync(
    path.join(stage, "package.json"),
    JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, type: pkg.type, main: pkg.main }),
  );
  for (const name of runtimeDeps(pkg)) copyDep(name, stage);

  // Đóng gói ra file mới rồi mới thay, build hỏng giữa chừng thì bản cũ vẫn mở được.
  const resources = path.join(OUT, "resources");
  const next = path.join(resources, "next.asar");
  await asar.createPackageWithOptions(stage, next, { unpack: "*.node" });
  replace(`${next}.unpacked`, path.join(resources, "app.asar.unpacked"));
  replace(next, path.join(resources, "app.asar"));
  fs.rmSync(stage, { recursive: true, force: true });
  return EXE;
}

async function copyRuntime(dist, version, stamp) {
  if (!fs.existsSync(dist))
    throw new Error("Thiếu Electron trong node_modules. Xóa thư mục node_modules rồi chạy lại.");
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.cpSync(dist, OUT, { recursive: true, verbatimSymlinks: true });
  fs.rmSync(path.join(OUT, "resources/default_app.asar"), { force: true });
  if (win) {
    await brand(path.join(OUT, "electron.exe"), EXE);
    fs.rmSync(path.join(OUT, "electron.exe"));
  } else fs.renameSync(path.join(OUT, "electron"), EXE);
  fs.writeFileSync(stamp, version);
}

/** Gắn icon và tên Loupe vào file exe. */
async function brand(from, to) {
  const { NtExecutable, NtExecutableResource, Resource, Data } = await import("resedit");
  const exe = NtExecutable.from(fs.readFileSync(from), { ignoreCert: true });
  const res = NtExecutableResource.from(exe);
  const icon = Data.IconFile.from(fs.readFileSync(path.join(ROOT, "build/icon.ico")));
  const [group] = Resource.IconGroupEntry.fromEntries(res.entries);
  Resource.IconGroupEntry.replaceIconsForResource(
    res.entries, group.id, group.lang, icon.icons.map((i) => i.data),
  );
  const [info] = Resource.VersionInfo.fromEntries(res.entries);
  for (const lang of info.getAllLanguagesForStringValues())
    info.setStringValues(lang, {
      ProductName: "Loupe",
      FileDescription: "Loupe",
      InternalName: "Loupe",
      OriginalFilename: "Loupe.exe",
      CompanyName: "",
    });
  info.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(to, Buffer.from(exe.generate()));
}

function runtimeDeps(pkg, found = new Set()) {
  for (const name of Object.keys(pkg.dependencies ?? {})) {
    if (found.has(name)) continue;
    found.add(name);
    runtimeDeps(read(path.join(ROOT, "node_modules", name, "package.json")), found);
  }
  return found;
}

const SKIP = new Set(["src", "libuiohook", "build", "docs", "README.md", "binding.gyp"]);
function copyDep(name, stage) {
  const from = path.join(ROOT, "node_modules", name);
  fs.cpSync(from, path.join(stage, "node_modules", name), {
    recursive: true,
    filter: (file) => {
      const [top, sub] = path.relative(from, file).split(path.sep);
      return !SKIP.has(top) && !(top === "prebuilds" && sub && sub !== target);
    },
  });
}

/** Đổi tên bản cũ trước khi thay: nếu Windows đang khóa file thì lỗi ngay ở đây, chưa mất gì. */
function replace(from, to) {
  const old = `${to}.old`;
  fs.rmSync(old, { recursive: true, force: true });
  if (fs.existsSync(to)) fs.renameSync(to, old);
  if (fs.existsSync(from)) fs.renameSync(from, to);
  try {
    fs.rmSync(old, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // Còn bị khóa thì để đó, lần build sau dọn.
  }
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url))
  console.log(await pack());
