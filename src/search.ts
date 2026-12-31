import type { P } from "./core";
export const valid = ([y, x]: P) => y >= 24 && y <= 26 && x >= 120 && x <= 123;
export function parse(q: string): P | undefined {
  const m =
    q.replace(/%2C/gi, ",").match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/) ||
    q
      .replace(/%2C/gi, ",")
      .match(
        /(?:^|@|[?&](?:q|query|destination)=)(-?[\d.]+)[,， ]+\s*(-?[\d.]+)/,
      );
  if (m && valid([+m[1], +m[2]])) return [+m[1], +m[2]];
}
export type Result = { p: P; name: string };
const cache = new Map<string, Result[]>();
let last = 0;
export async function lookup(q: string) {
  if (cache.has(q)) return cache.get(q)!;
  if (Date.now() - last < 1500) throw Error();
  last = Date.now();
  const url =
    import.meta.env.VITE_GEOCODER ||
    "https://nominatim.openstreetmap.org/search";
  const r = await fetch(
    url + "?format=jsonv2&countrycodes=tw&limit=5&q=" + encodeURIComponent(q),
    { signal: AbortSignal.timeout(10000) },
  );
  if (!r.ok) throw Error();
  const results: Result[] = (await r.json())
    .map((a: any) => ({ p: [+a.lat, +a.lon], name: a.display_name }))
    .filter((a: Result) => valid(a.p));
  cache.set(q, results);
  return results;
}
