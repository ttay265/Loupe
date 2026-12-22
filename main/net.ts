import { app, BrowserWindow, net, session, shell } from "electron";
import type { ProxyResponse } from "../shared/bridge";

const HOSTS = new Set(["www.pathofexile.com", "poe.ninja"]);
const TIMEOUT = 15_000;

interface Init {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

/** Chỉ khi chạy từ mã nguồn: chuyển mọi yêu cầu sang máy chủ giả để thử. */
const mock = !app.isPackaged ? process.env.LOUPE_MOCK : undefined;

export async function proxy(url: string, init: Init = {}): Promise<ProxyResponse> {
  const target = new URL(url);
  if (target.protocol !== "https:" || !HOSTS.has(target.host))
    throw new Error(`Host not allowed: ${target.host}`);
  const res = await net.fetch(
    mock ? `${mock}/?url=${encodeURIComponent(target.href)}` : target.href,
    {
      method: init.method ?? "GET",
      headers: { ...init.headers, "User-Agent": userAgent(target.host) },
      body: init.body,
      credentials: "include",
      signal: AbortSignal.timeout(TIMEOUT),
    },
  );
  return { status: res.status, headers: [...res.headers], body: await res.text() };
}

/** poe.ninja yêu cầu app tự xưng tên; trang trade thì cần UA trình duyệt để qua Cloudflare. */
function userAgent(host: string) {
  return host === "poe.ninja" ? `Loupe-PoE2/${app.getVersion()} (personal overlay)` : app.userAgentFallback;
}

export function fixCloudflareCookies() {
  // net.fetch không gửi lại cookie có thuộc tính Partitioned của Cloudflare.
  session.defaultSession.webRequest.onHeadersReceived((details, next) => {
    const headers = details.responseHeaders;
    const key = headers && Object.keys(headers).find((k) => k.toLowerCase() === "set-cookie");
    if (headers && key)
      headers[key] = headers[key].map((c) =>
        c.split(";").filter((part) => part.trim().toLowerCase() !== "partitioned").join(";"),
      );
    next({ responseHeaders: headers });
  });
}

let loginWindow: BrowserWindow | undefined;
/** Mở trang đăng nhập thật của GGG; Loupe chỉ dùng chung cookie, không đọc mật khẩu. */
export function login(): Promise<void> {
  loginWindow?.focus();
  const win = (loginWindow ??= new BrowserWindow({
    width: 1000,
    height: 800,
    title: "pathofexile.com",
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  }));
  win.setAlwaysOnTop(true, "screen-saver");
  void win.loadURL("https://www.pathofexile.com/login");
  return new Promise((resolve) => {
    win.once("closed", () => {
      loginWindow = undefined;
      resolve();
    });
    win.webContents.on("did-navigate", (_, to) => {
      const { pathname, host } = new URL(to);
      if (host === "www.pathofexile.com" && /^\/(my-account|account\/view-profile)/.test(pathname)) win.close();
    });
  });
}

export function openExternal(url: string) {
  const { protocol } = new URL(url);
  if (protocol === "https:") void shell.openExternal(url);
}
