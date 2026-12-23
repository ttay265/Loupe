// Loupe.bat gọi file này: lấy code mới, build lại exe nếu có gì thay đổi, rồi mở.
//   --build     chỉ build, không mở
//   --no-pull   không lấy code mới, build đúng code đang có (npm run build)
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STAMP = path.join(ROOT, "release/built.json");
const LOG = path.join(ROOT, "release/build.log");
const win = process.platform === "win32";
const GITHUB = "https://github.com/ttay265/Loupe.git";
/** Mạng chậm hoặc mất thì bỏ qua sau 10 giây, không bắt người chơi đợi. */
const QUICK = ["-c", "http.lowSpeedLimit=1000", "-c", "http.lowSpeedTime=10"];
const EXE = path.join(ROOT, "release/Loupe", win ? "Loupe.exe" : "Loupe");

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 12)) {
  console.error(`Node.js trên máy là ${process.versions.node}, Loupe cần 22.12 trở lên: https://nodejs.org`);
  process.exit(1);
}

const git = (...args) => spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
const out = (...args) => (git(...args).stdout ?? "").trim();
const hash = (text) => crypto.createHash("sha1").update(text).digest("hex");

if (!out("rev-parse", "HEAD")) {
  const r = git("rev-parse", "HEAD");
  console.error(`Không đọc được repo bằng Git:\n${r.error?.message ?? r.stderr}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(LOG), { recursive: true });
fs.writeFileSync(LOG, "");
function step(title, command, args) {
  process.stdout.write(`${title}... `);
  const t0 = Date.now();
  const options = { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 };
  // npm trên Windows là file .cmd nên phải đi qua shell; tham số đều là hằng số.
  const r =
    win && command === "npm"
      ? spawnSync([command, ...args].join(" "), { ...options, shell: true })
      : spawnSync(command, args, options);
  fs.appendFileSync(LOG, `\n> ${command} ${args.join(" ")}\n${r.stdout ?? ""}${r.stderr ?? ""}${r.error ?? ""}\n`);
  const ok = r.status === 0;
  console.log(ok ? `xong (${((Date.now() - t0) / 1000).toFixed(0)}s)` : "lỗi");
  return ok;
}

if (!process.argv.includes("--no-pull")) pull();
const want = { code: codeKey(), deps: depsKey() };
const have = readStamp();
const stale = !fs.existsSync(EXE) || have.code !== want.code || have.deps !== want.deps;

if (stale) {
  if (!build()) {
    console.error(`\nBuild không thành công. Chi tiết: ${LOG}`);
    if (!fs.existsSync(EXE)) process.exit(1);
    console.error("Mở bản đã build trước đó.");
    open();
    process.exit(1);
  }
  console.log(`Loupe ${version()} (${out("log", "-1", "--format=%h %s")})`);
}
if (process.argv.includes("--build")) {
  console.log(stale ? EXE : `Code không đổi, bản đã build vẫn mới: ${EXE}`);
} else {
  if (!stale && running()) console.log("Loupe đang chạy sẵn, không có gì mới.");
  else open();
}

/**
 * Code mới đến từ hai chỗ: GitHub, và loupe.bundle đặt cạnh repo (bản vá chưa đẩy lên GitHub).
 * Gộp bằng merge chứ không rebase, để commit đã đẩy lên GitHub không bị viết lại.
 */
function pull() {
  const inbox = path.join(ROOT, "../loupe.bundle");
  const origin = out("remote", "get-url", "origin");
  if (origin.endsWith("loupe.bundle")) git("remote", "set-url", "origin", GITHUB);

  if (origin && git(...QUICK, "fetch", "--quiet", "origin").status !== 0)
    console.log("Không kết nối được GitHub, dùng code đang có.");
  else take(out("rev-parse", "--verify", "--quiet", "@{upstream}"));
  if (fs.existsSync(inbox) && out("branch", "--show-current") === "master" && git("fetch", "--quiet", inbox, "master").status === 0)
    take(out("rev-parse", "FETCH_HEAD"));
}
function take(commit) {
  if (!commit) return;
  const news = out("log", "--no-merges", "--format=  - %s", `HEAD..${commit}`);
  if (git("merge-base", "--is-ancestor", commit, "HEAD").status === 0) return;
  const r = git("merge", "--quiet", "--autostash", "-m", "Gộp code mới", commit);
  if (r.status === 0) return console.log(`Có thay đổi mới:\n${news}`);
  git("merge", "--abort");
  console.log(`Chưa gộp được vì code trên máy đụng với bản mới:\n${r.stdout}${r.stderr}\nDùng code đang có.`);
}

/** Đổi khi có commit mới hoặc khi bạn tự sửa file mà chưa commit. */
function codeKey() {
  const dirty = out("status", "--porcelain");
  const loose = out("ls-files", "--others", "--exclude-standard")
    .split("\n")
    .filter(Boolean)
    .map((f) => hash(fs.readFileSync(path.join(ROOT, f))));
  return hash([out("rev-parse", "HEAD"), dirty, out("diff", "HEAD"), ...loose].join("\n"));
}

/** Khóa phiên bản thư viện, bỏ qua số phiên bản của chính Loupe. */
function depsKey() {
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, "package-lock.json"), "utf8"));
  delete lock.version;
  delete lock.packages[""].version;
  return hash(JSON.stringify(lock));
}
function readStamp() {
  try {
    return JSON.parse(fs.readFileSync(STAMP, "utf8"));
  } catch {
    return {};
  }
}
function version() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
}

function build() {
  const runtime = path.join(ROOT, "node_modules/electron");
  if (!fs.existsSync(runtime) || have.deps !== want.deps)
    if (!step("Tải thư viện (lần đầu mất vài phút)", "npm", ["ci", "--no-audit", "--no-fund"])) return false;
  // npm có thể được cài đặt để không tự chạy script của gói, khi đó Electron chưa được tải.
  if (!fs.existsSync(path.join(runtime, "dist")))
    if (!step("Tải Electron", process.execPath, [path.join(runtime, "install.js")])) return false;
  if (!step("Build", "npm", ["run", "bundle"])) return false;
  close();
  if (!step("Tạo Loupe.exe", process.execPath, [path.join(ROOT, "tools/pack.mjs")])) return false;
  fs.writeFileSync(STAMP, JSON.stringify(want));
  return true;
}

function running() {
  const r = win
    ? spawnSync("tasklist", ["/FI", "IMAGENAME eq Loupe.exe", "/NH"], { encoding: "utf8" })
    : spawnSync("pgrep", ["-f", EXE], { encoding: "utf8" });
  return win ? /Loupe\.exe/i.test(r.stdout ?? "") : r.status === 0;
}
/** Windows khóa file của app đang chạy, nên phải tắt Loupe trước khi thay. */
function close() {
  const kill = (...force) =>
    (win ? spawnSync("taskkill", ["/IM", "Loupe.exe", ...force]) : spawnSync("pkill", ["-f", EXE])).status === 0;
  // Overlay không có cửa sổ thường nên taskkill nhẹ có thể bị từ chối, khi đó phải ép.
  const asked = kill();
  const wait = new Int32Array(new SharedArrayBuffer(4));
  for (let i = 0; asked && i < 15 && running(); i++) Atomics.wait(wait, 0, 0, 200);
  if (!kill("/F", "/T") && !asked) return;
  console.log("Đã tắt Loupe đang chạy để thay bản mới.");
  Atomics.wait(wait, 0, 0, 500);
}
function open() {
  const args = process.env.LOUPE_ARGS?.split(" ") ?? [];
  spawn(EXE, args, { cwd: path.dirname(EXE), detached: true, stdio: "ignore" }).unref();
}
