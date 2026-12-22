import type { Bridge } from "@shared/bridge";

declare global {
  interface Window {
    loupe: Bridge;
  }
}

export const bridge = (): Bridge => window.loupe;
