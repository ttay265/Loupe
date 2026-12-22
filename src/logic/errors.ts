export type Problem =
  | { kind: "offline" | "blocked" | "maintenance" | "complex" | "league" }
  | { kind: "wait"; seconds: number; auto: boolean }
  | { kind: "other"; message: string };

export function toProblem(err: unknown): Problem {
  const message = err instanceof Error ? err.message : String(err);
  const net = /^net:(\w+):(\d+)$/.exec(message);
  if (net) {
    if (net[1] === "limited") return wait(Number(net[2]));
    return { kind: net[1] as "offline" | "blocked" | "maintenance" };
  }
  const queue = /^Retry after (\d+) seconds/.exec(message);
  if (queue) return wait(Number(queue[1]));
  if (/rate limit/i.test(message)) return wait(60);
  if (/too complex/i.test(message)) return { kind: "complex" };
  if (/unknown league|invalid league/i.test(message)) return { kind: "league" };
  return { kind: "other", message };
}

const wait = (seconds: number): Problem => ({
  kind: "wait",
  seconds: Math.max(1, seconds),
  auto: seconds <= 45,
});
