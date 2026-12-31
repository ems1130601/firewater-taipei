import RBush from "rbush";
import { distance, bearing } from "@turf/turf";
export type P = [number, number];
export type H = {
  id: string;
  num: string;
  sheet: string | null;
  area: string;
  p: P;
  type: string;
  warn: string | null;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};
export function decode([id, num, sheet, area, y, x, type, warn]: any[]): H {
  return {
    id,
    num,
    sheet,
    area,
    p: [y, x],
    type,
    warn,
    minX: x,
    maxX: x,
    minY: y,
    maxY: y,
  };
}
export const xy = ([y, x]: P) => [x, y],
  meters = (a: P, b: P) => distance(xy(a), xy(b), { units: "meters" }),
  dir = (a: P, b: P) =>
    ["北", "東北", "東", "東南", "南", "西南", "西", "西北"][
      Math.round((bearing(xy(a), xy(b)) + 360) / 45) % 8
    ];
export const index = (rows: H[]) => new RBush<H>().load(rows);
export function near(db: RBush<H>, p: P, r: number) {
  const [y, x] = p,
    b = r / 95000;
  return db
    .search({ minX: x - b, maxX: x + b, minY: y - b, maxY: y + b })
    .map((h) => ({ h, d: meters(p, h.p) }))
    .filter((a) => a.d <= r)
    .sort((a, b) => a.d - b.d);
}
export const kind = (h: H) =>
    h.type === "underground"
      ? "地下式"
      : h.type === "above_ground"
        ? "地上式"
        : "型式未知",
  label = (h: H) => (h.sheet ? h.sheet + "-" + h.num : h.num),
  fmt = (p: P) => p.map((n) => n.toFixed(6)).join(", ");
export const filter = (rows: H[], t: string, d: string) =>
  rows.filter((h) => (!t || kind(h) === t) && h.area.startsWith(d));
export const home: P = [25.0375, 121.5637];
