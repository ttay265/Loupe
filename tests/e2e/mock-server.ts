import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { mockTrade } from "../mock/trade";

const dir = path.join(process.cwd(), "tests/fixtures");
const data = {
  items: fs.readFileSync(path.join(dir, "trade-items.json"), "utf8"),
  stats: fs.readFileSync(path.join(dir, "trade-stats.json"), "utf8"),
};
const itemFile = process.argv[2];
http
  .createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const url = new URL(req.url!, "http://x").searchParams.get("url")!;
      console.log(req.method, url, req.headers["user-agent"]);
      const r = mockTrade(url, body || undefined, { item: fs.readFileSync(itemFile, "utf8"), price: 900 }, data);
      setTimeout(() => res.writeHead(r.status, r.headers.flat()).end(r.body), 80);
    });
  })
  .listen(8799);
