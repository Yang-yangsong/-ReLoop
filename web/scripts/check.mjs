import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
try {
  for (const [width, height] of [
    [1440, 1000],
    [390, 844],
    [768, 1024],
    [540, 820],
    [320, 690],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 720,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => console.error(e.message));
    await page.goto("http://127.0.0.1:5173/");
    if (width !== 320) await page.getByLabel("跳过片头").click();
    await page.waitForTimeout(2200);
    await page.screenshot({ path: "../.runtime/page-" + width + ".png", fullPage: width === 1440 });
    const result = await page.evaluate(() => ({
      width: document.body.scrollWidth,
      live: !!document.querySelector("canvas:not(.hidden)"),
      items: document.querySelectorAll("article").length,
    }));
    console.log(width, result);
    assert.equal(result.width, width);
    assert(result.items > 0);
    await page.locator(".ticket").click();
    await page.locator("dialog[open]").waitFor();
    await page.getByLabel("关闭", { exact: true }).click();
    await page.locator(".pager button").last().click();
    await page.locator(".filters button").nth(1).click();
    await page.locator("article").first().waitFor();
    await page.locator("article .favorite").first().click();
    await page.locator(".favorite.liked").first().waitFor();
    await page.locator(".search input").fill("相机");
    await page.locator(".search input").press("Enter");
    await page.getByText("搜索结果").waitFor();
    await page.locator("article").first().waitFor();
    await page.close();
  }
} finally {
  await browser.close();
}
