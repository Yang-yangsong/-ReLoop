import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
try {
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
    [768, 1024],
  ]) {
    const mobile = width < 700;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      reducedMotion: "no-preference",
    });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:5173");
    await page.getByLabel("跳过片头").click();
    await page.locator(".instrument canvas:not(.hidden)").waitFor();
    await page.locator(".ticket").waitFor();
    await page.waitForTimeout(2150);
    const save = (mode) => page.screenshot({ path: "../.runtime/" + mode + "-" + width + ".png" });
    await save("take");
    const rect = await page.locator(".instrument").boundingBox();
    const cx = rect.x + rect.width / 2,
      cy = rect.y + rect.height / 2;
    const modelSize = await page.locator(".instrument canvas").evaluate((e) => e.clientWidth);
    const tap = (x, y) => (mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    await tap(cx - modelSize * 0.115, cy + modelSize * 0.098);
    await page.locator(".frame.split").waitFor();
    await page.getByText("合上镜头", { exact: true }).click();
    await page.waitForTimeout(700);
    await tap(cx - modelSize * 0.105, cy - modelSize * 0.232);
    await page.waitForTimeout(880);
    assert((await page.locator("#market").boundingBox()).y < height / 2, "Model shutter must enter market");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(800);
    if (mobile) {
      const cdp = await page.context().newCDPSession(page);
      const touch = (type, x) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: cy }],
        });
      await touch("touchStart", cx - 45);
      await touch("touchMove", cx + 12);
      await touch("touchMove", cx + 65);
      await touch("touchEnd", cx + 65);
    } else {
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx - 118, cy + 8, { steps: 8 });
      await page.mouse.up();
    }
    await page.waitForTimeout(400);
    await save("turn");
    await page.getByText("拆解镜头", { exact: true }).click();
    await page.locator(".frame.split").waitFor();
    await page.waitForTimeout(1000);
    await save("split");
    await page.getByText("合上镜头", { exact: true }).click();
    await page.evaluate(() => {
      const story = document.querySelector(".story");
      const travel = story.offsetHeight - story.querySelector(".pin").offsetHeight;
      window.scrollTo(0, story.offsetTop + travel * 0.95);
    });
    await page.locator(".frame.split").waitFor();
    await page.waitForTimeout(500);
    await save("scroll");
    assert(Math.abs((await page.locator(".frame").boundingBox()).y) < 5);
    await page.evaluate(() => window.scrollBy(0, 140));
    const frame = await page.locator(".frame").boundingBox();
    const upper = await page.locator(".roll").first().boundingBox();
    const lower = await page.locator(".roll.reverse").boundingBox();
    assert(upper.y > frame.y + frame.height, "film must not cover the exhibit controls");
    assert(lower.y > upper.y + upper.height && lower.height < upper.height);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(600);
    await page.getByLabel("上一件").click();
    await page.locator(".frame.film canvas:not(.hidden)").waitFor();
    await page.waitForTimeout(900);
    if (width === 1440) await save("roll");
    await page.locator(".trigger").click();
    await page.waitForTimeout(900);
    assert((await page.locator("#market").boundingBox()).y < height / 2);
    assert.deepEqual(errors, []);
    console.log(width, "3D, split, scroll, switch, shutter passed");
    await page.close();
  }
} finally {
  await browser.close();
}
