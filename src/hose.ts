import { P, meters } from "./core";
export function hose(
  path: P[],
  s: { length: number; ratio: number; extra: number },
) {
  const parts = path.slice(1).map((p, i) => meters(path[i], p));
  const total = parts.reduce((a, b) => a + b, 0),
    estimate = total * (1 + s.ratio / 100) + s.extra;
  return { parts, total, estimate, count: Math.ceil(estimate / s.length) };
}
