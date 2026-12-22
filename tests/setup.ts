import fs from "node:fs";
import path from "node:path";
import { vi } from "vitest";

const root = path.resolve(import.meta.dirname, "..");

vi.mock("@/assets/client-string-loader", () => ({
  loadClientStrings: async (lang: string) =>
    (await import(path.join(root, `public/data/${lang}/client_strings.js`))).default,
}));

vi.stubGlobal("fetch", async (url: string) => new Response(fs.readFileSync(path.join(root, "public", url))));

const fixture = (name: string) =>
  fs.readFileSync(path.join(import.meta.dirname, "fixtures", name), "utf8");

export const net = {
  calls: [] as Array<{ url: string; body?: unknown }>,
  handler: undefined as undefined | ((url: string, body: unknown) => { status?: number; json?: unknown; headers?: Record<string, string>; text?: string } | undefined),
};

vi.stubGlobal("window", {
  loupe: {
    async fetch(url: string, init?: { body?: string }) {
      const body = init?.body ? JSON.parse(init.body) : undefined;
      net.calls.push({ url, body });
      const json = (text: string) => ({
        status: 200,
        headers: [["content-type", "application/json"]],
        body: text,
      });
      if (url.endsWith("/data/items")) return json(fixture("trade-items.json"));
      if (url.endsWith("/data/stats")) return json(fixture("trade-stats.json"));
      const r = net.handler?.(url, body);
      if (!r) throw new Error("offline");
      return {
        status: r.status ?? 200,
        headers: Object.entries({
          "content-type": r.text ? "text/html" : "application/json",
          ...r.headers,
        }),
        body: r.text ?? JSON.stringify(r.json),
      };
    },
    save() {},
  },
});
