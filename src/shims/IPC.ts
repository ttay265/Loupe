// Thay cho web/background/IPC.ts của EE2: gọi mạng qua tiến trình chính.
import { bridge } from "./bridge";

export class NetError extends Error {
  constructor(
    public code: "offline" | "blocked" | "maintenance" | "limited",
    public seconds = 0,
  ) {
    // engine chỉ chuyển tiếp message, nên mã lỗi nằm luôn trong đó
    super(`net:${code}:${seconds}`);
  }
}

const cooldown = new Map<string, number>();

/** 429 thì trang trade báo phải nghỉ bao lâu; trong lúc đó không gửi thêm gì. */
export function cooldownLeft(host = "www.pathofexile.com") {
  return Math.max(0, Math.ceil(((cooldown.get(host) ?? 0) - Date.now()) / 1000));
}

async function proxy(url: string, init: RequestInit = {}): Promise<Response> {
  const host = url.split("/", 1)[0];
  const wait = cooldownLeft(host);
  if (wait > 0) throw new NetError("limited", wait);

  let res;
  try {
    res = await bridge().fetch(`https://${url}`, {
      method: init.method,
      headers: init.headers as Record<string, string> | undefined,
      body: init.body as string | undefined,
    });
  } catch {
    throw new NetError("offline");
  }

  const headers = new Headers(res.headers);
  const isJson = (headers.get("content-type") ?? "").includes("json");
  if (res.status === 429) {
    const after = Number(headers.get("retry-after")) || 60;
    cooldown.set(host, Date.now() + after * 1000);
    throw new NetError("limited", after);
  }
  if (!isJson && (res.status === 403 || res.status === 401)) throw new NetError("blocked");
  if (!isJson && res.status >= 500) throw new NetError("maintenance");

  const noBody = res.status === 204 || res.status === 304;
  return new Response(noBody ? null : res.body, { status: res.status, headers });
}

export const Host = { proxy };
export const MainProcess = Host;
