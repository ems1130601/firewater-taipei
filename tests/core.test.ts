import { it, expect } from "vitest";
import { decode, filter, index, near, home, meters, H } from "../src/core";
import { parse, valid } from "../src/search";
import { hose } from "../src/hose";
import { current } from "../src/offline";
import proj4 from "proj4";
import { readFileSync } from "node:fs";
const data: H[] = JSON.parse(
    readFileSync("public/data/points.json", "utf8"),
  ).map(decode),
  tree = index(data);
it("座標範圍", () => expect(valid([121, 25])).toBe(false));
it("經緯轉換往返", () =>
  expect(
    proj4(
      "EPSG:3857",
      "EPSG:4326",
      proj4("EPSG:4326", "EPSG:3857", [121, 25]),
    )[1],
  ).toBeCloseTo(25));
it("距離", () =>
  expect(meters([25, 121], [25.001, 121])).toBeCloseTo(111.2, 1));
it("半徑", () =>
  expect(near(tree, home, 300).every((i) => i.d <= 300)).toBe(true));
it("排序與效能", () => {
  const t = performance.now();
  for (let i = 0; i < 1000; i++) near(tree, home, 300);
  console.log("1000 queries ms", performance.now() - t);
  const a = near(tree, home, 300);
  expect(a.length).toBeGreaterThan(2);
  expect(a.every((v, i) => !i || v.d >= a[i - 1].d)).toBe(true);
});
it("篩選", () =>
  expect(
    filter(data, "地下式", "臺北市").every(
      (h) => h.type === "underground" && h.area.startsWith("臺北市"),
    ),
  ).toBe(true));
it("重複警示", () =>
  expect(data.every((h) => near(tree, h.p, 0).length === 1 || h.warn)).toBe(
    true,
  ));
it("預留", () =>
  expect(
    hose(
      [
        [25, 121],
        [25.001, 121],
      ],
      { length: 20, extra: 10, ratio: 10 },
    ).count,
  ).toBe(7));
it("版本", () => expect(current("old")).toBe(false));
it("異常分享", () =>
  expect(parse("https://maps.app.goo.gl/xx")).toBeUndefined());
it("板橋車站附近有台水實際點位且保留完整識別碼", () => {
  const hits = near(tree, [25.014, 121.463], 500);
  expect(
    hits.some(
      ({ h }) =>
        h.area === "新北市板橋區" &&
        h.id.startsWith("TWC-") &&
        h.num.length === 22,
    ),
  ).toBe(true);
});
