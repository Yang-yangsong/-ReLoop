import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const base = new URL(process.argv[2]);
assert.ok(base.pathname.endsWith("/"));
for (const width of [390, 1440]) {
  const desktop = width > 720;
  const browser = await chromium.launch({
    channel: "msedge",
    args: [desktop ? "--enable-unsafe-swiftshader" : "--disable-webgl"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width, height: desktop ? 960 : 844 },
      hasTouch: !desktop,
      reducedMotion: desktop ? "no-preference" : "reduce",
    });
    const errors = [];
    page.on("response", (r) => {
      if (r.status() >= 400 || !r.url().startsWith(base.href)) errors.push(r.url());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text().slice(0, 140));
    });
    const at = (selector) => page.locator(selector);
    try {
      await page.goto(base.href + "#lamp");
      await at(".frame.lamp .instrument.live").waitFor();
      await at(".dissect").click();
      await at("html.night:not(.switching-light)").waitFor();
      await at(".pager button").last().click();
      await at(".frame.books .instrument.live").waitFor();
      assert.equal(await at(".story").getAttribute("data-renderer"), desktop ? "webgl" : "frames");
      await at(".trigger").click();
      await at(".reader img").evaluate((img) => img.decode());
      await at(".reader").getByText("目录三").click();
      await at(".reader img").evaluate((img) => img.decode());
      await page.keyboard.press("Escape");
      await at("#market article").first().scrollIntoViewIfNeeded();
      assert.equal(await at("#market article").count(), 12);
      await at(".room").scrollIntoViewIfNeeded();
      if (desktop) await at(".room canvas").waitFor({ state: "visible" });
      await at("#forum").scrollIntoViewIfNeeded();
      assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
      assert.deepEqual(errors, []);
      console.log(width, "OK");
    } finally {
      if (errors.length) console.error(errors.slice(0, 8));
    }
  } finally {
    await browser.close();
  }
}
