import { test, expect } from "@playwright/test";
for (const [name, width, height] of [
  ["iphone", 390, 844],
  ["android", 360, 800],
  ["tablet", 820, 1180],
  ["desktop", 1440, 900],
] as const) {
  test(name, async ({ page: p, context: c }) => {
    p.on("pageerror", console.error);
    await p.setViewportSize({ width, height });
    const btn = (name: string) =>
        p.getByRole("button", { name, exact: true }).first(),
      click = (name: string) => btn(name).click({ timeout: 4000 }),
      shot = async (n: string) => {
        if (n !== "offline") {
          await p
            .waitForFunction(
              () => {
                const imgs = Array.from(
                  document.querySelectorAll<HTMLImageElement>(".leaflet-tile"),
                );
                return imgs.length && imgs.every((im) => im.complete);
              },
              undefined,
              { timeout: 6000 },
            )
            .catch(() => {});
        }
        await p.waitForTimeout(650);
        await p.screenshot({ path: "docs/" + n + ".png" });
      };
    await p.goto("./", { waitUntil: "domcontentloaded" });
    await expect(p.locator("article").first()).toBeAttached();
    if (width <= 760) {
      const toggle = p.locator(".sheet-toggle");
      await expect(p.locator(".banner")).toBeHidden();
      await expect(p.locator(".legend")).toBeHidden();
      await expect(p.locator(".radii")).toBeHidden();
      const height = (await p.locator(".map").boundingBox())!.height;
      await shot(name);
      await toggle.click();
      await expect(p.locator(".radii")).toBeVisible();
      expect((await p.locator(".map").boundingBox())!.height).toBeLessThan(
        height,
      );
      await toggle.click();
      await expect(p.locator("#sheet-content")).toBeHidden();
      await toggle.click();
    } else await shot(name);
    await expect(p.locator("article").first()).toBeVisible();
    const distances = await p.locator("article .text-xl").allTextContents();
    expect(distances.map(parseFloat)).toEqual(
      distances.map(parseFloat).sort((a, b) => a - b),
    );
    await click("500m");
    await click("300m");
    await click("定位");
    await expect(p.locator("dialog")).toContainText("堪用");
    await click("關閉");
    if (name === "android") {
      await c.clearPermissions();
      await c.grantPermissions([]);
      await click("目前位置");
      await expect(p.locator(".banner")).toContainText("被拒");
      return;
    }
    if (name !== "iphone") return;
    await c.grantPermissions(["geolocation"]);
    await c.setGeolocation({
      latitude: 25.0375,
      longitude: 121.5637,
      accuracy: 150,
    });
    await click("目前位置");
    await expect(p.locator(".banner")).toContainText("誤差偏大");
    await p.route("https://nominatim.openstreetmap.org/**", (r) =>
      r.fulfill({
        json: r.request().url().includes("bad")
          ? []
          : [{ lat: 25.0375, lon: 121.5637, display_name: "測試地址" }],
      }),
    );
    for (const q of ["bad", "市府路"]) {
      await p.waitForTimeout(1550);
      await p.locator("header input").fill(q);
      await click("搜尋");
      await click("同意並查詢公開地址");
      await expect(p.locator("dialog")).toContainText(
        q === "bad" ? "查無結果" : "確認設為火場",
      );
      await click("關閉");
    }
    await click("設定火場");
    await click("地圖選點");
    await p
      .locator(".leaflet-container")
      .click({ position: { x: 155, y: 185 }, force: true });
    await expect(p.locator(".banner")).toContainText("火場中心");
    await shot("incident");
    await p.locator(".sheet-toggle").click();
    await click("水帶");
    await p.waitForTimeout(350);
    await p
      .locator(".leaflet-container")
      .click({ position: { x: 100, y: 155 }, force: true });
    await expect(p.locator("section")).toContainText("第2段");
    await shot("hose");
    await click("水源地圖");
    await click("離線資料");
    await p.locator("dialog select").selectOption("臺北市信義區");
    await click("下載／更新");
    await expect(p.locator("dialog")).toContainText("已完成");
    await p.route("**/points.json*", (r) => r.abort());
    await click("下載／更新");
    await expect(p.locator("dialog")).toContainText("更新失敗");
    await click("關閉");
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await c.setOffline(true);
    await p.reload({ waitUntil: "domcontentloaded" });
    await expect(p.locator("article").first()).toBeAttached();
    await shot("offline");
    await p.locator(".sheet-toggle").click();
    await p.locator("header input").fill("4544B-92");
    await click("搜尋");
    await expect(p.locator("dialog")).toContainText("信義區");
    await click("關閉");
    expect(await p.locator(".leaflet-tile").count()).toBe(0);
    await click("定位");
    await expect(p.locator("dialog")).toContainText("信義區");
  });
}
test("板橋台水資料與來源", async ({ page }) => {
  await page.goto("./", { waitUntil: "domcontentloaded" });
  await page.locator("header input").fill("25.014,121.463");
  await page.getByRole("button", { name: "搜尋", exact: true }).click();
  await page.getByText("確認設為火場").click();
  const first = page.locator("section article").first();
  await expect(first).toContainText("新北市板橋區");
  await expect(first).toContainText("台灣自來水公司");
  await first.getByText("定位").click();
  await expect(page.locator("dialog")).toContainText(/\d{22}/);
});
test("啟動自動定位與重新整理（模擬板橋）", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 25.014,
    longitude: 121.463,
    accuracy: 8,
  });
  await page.goto("./", { waitUntil: "domcontentloaded" });
  for (let i = 0; i < 2; i++) {
    if (i) await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".banner")).toContainText("GPS ±8 m");
    await expect(page.locator(".banner")).toContainText("300 m");
    await expect(page.locator("section article").first()).toContainText(
      "板橋區",
    );
    await expect(page.locator(".leaflet-marker-icon").first()).toBeVisible();
  }
});
test("延遲定位不帶走已設定火場", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (cb) => {
      (window as any).fix = () =>
        cb({
          coords: { latitude: 25.0375, longitude: 121.5637, accuracy: 9 },
          timestamp: Date.now(),
        } as GeolocationPosition);
    };
  });
  await page.goto("./", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".banner")).toContainText("定位中");
  await page.locator("header input").fill("25.014,121.463");
  await page.getByRole("button", { name: "搜尋", exact: true }).click();
  await page.getByText("確認設為火場").click();
  await page.evaluate(() => (window as any).fix());
  await expect(page.locator(".banner")).toContainText("GPS ±9 m");
  await expect(page.locator("section article").first()).toContainText("板橋區");
  await page.waitForTimeout(500);
  await expect(page.locator(".pin.fire")).toBeInViewport();
});
