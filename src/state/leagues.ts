import { shallowRef } from "vue";
import { Host } from "../shims/IPC";
import { settings } from "./settings";
import { toProblem, type Problem } from "../logic/errors";

export const leagues = shallowRef<string[]>([]);
export const leagueProblem = shallowRef<Problem | null>(null);

const PERMANENT = new Set(["Standard", "Hardcore"]);
const isPrivate = (id: string) => /\(PL\d+\)$/.test(id);

export async function loadLeagues() {
  leagueProblem.value = null;
  try {
    const res = await Host.proxy("www.pathofexile.com/api/trade2/data/leagues");
    const body = (await res.json()) as { result: Array<{ id: string; realm?: string }> };
    leagues.value = body.result
      .filter((l) => !l.realm || l.realm === "poe2")
      .map((l) => l.id);
    const saved = settings.leagueId;
    if (!saved || (!leagues.value.includes(saved) && !isPrivate(saved)))
      settings.leagueId = pickLeague(leagues.value);
  } catch (e) {
    leagueProblem.value = toProblem(e);
  }
}

/** League đang chạy, bản softcore: mục đầu tiên không phải league vĩnh viễn hay HC. */
export function pickLeague(ids: string[]) {
  return (
    ids.find((id) => !PERMANENT.has(id) && !/^HC |Hardcore|SSF|Ruthless|Early Access/i.test(id)) ??
    ids[0] ??
    null
  );
}
