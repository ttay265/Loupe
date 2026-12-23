import { describe, expect, it } from "vitest";
// @ts-expect-error file .mjs không có kiểu
import { bump, close, section } from "../tools/release.mjs";

const LOG = "# Thay đổi\n\n## Chưa phát hành\n\n- Sửa lỗi A\n\n## 0.4.0 (2026-12-23)\n\n- Font\n";
describe("phát hành", () => {
  it("tăng đúng số", () => {
    expect([bump("0.4.9", "patch"), bump("0.4.9", "minor"), bump("0.4.9", "major")]).toEqual(["0.4.10", "0.5.0", "1.0.0"]);
    expect(() => bump("0.4.0", undefined)).toThrow();
  });
  it("chuyển các dòng đang chờ sang phiên bản mới", () => {
    const next = close(LOG, "0.4.1", "2026-12-24");
    expect(section(next, "## Chưa phát hành")).toBe("");
    expect(section(next, "## 0.4.1")).toBe("- Sửa lỗi A");
    expect(section(next, "## 0.4.0")).toBe("- Font");
    expect(() => close(next, "0.4.2", "2026-12-24")).toThrow();
  });
});
