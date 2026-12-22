// Thay cho web/Config.ts của EE2: engine chỉ đọc vài trường dưới đây.
import { settings } from "../state/settings";

const priceCheck = {
  apiLatencySeconds: 2,
  savedAugments: {} as Record<string, unknown>,
  get searchStatRange() {
    return settings.tolerance;
  },
  get coreCurrency() {
    return settings.coreCurrency;
  },
};

const root = {
  language: "en" as const,
  realm: "pc-ggg" as const,
  preferredTradeSite: "default" as const,
  get accountName() {
    return settings.accountName;
  },
  get leagueId() {
    return settings.leagueId ?? undefined;
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function AppConfig<T = any>(type?: string): T {
  return (type === "price-check" ? priceCheck : root) as T;
}

export function poeWebApi() {
  return "www.pathofexile.com";
}
