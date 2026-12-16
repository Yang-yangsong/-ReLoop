import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const base = process.argv[2] ?? "http://127.0.0.1:5173/";
const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
try {
  for (const width of [390, 1366, 320]) {
    const p = await browser.newPage({
      viewport: { width, height: width > 800 ? 900 : 760 },
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text().slice(0, 150));
    });
    const at = (s) => p.locator(s);
    let gate;
    const hold = async (pattern, action, selector, name) => {
      const waiting = new Promise((resolve) => (gate = resolve));
      const handler = async (route) => {
        await waiting;
        await route.continue();
      };
      await p.route(pattern, handler);
      try {
        await action();
        const loader = at(selector + " .load-mark");
        await loader.waitFor();
        const pos = () =>
          loader.locator(".lens-center").evaluate((el) => el.parentNode.getAttribute("transform"));
        const before = await pos();
        await p.waitForTimeout(380);
        assert.equal((await pos()) === before, width === 320);
        await p.waitForTimeout(740);
        assert.ok(await p.evaluate(() => document.body.scrollWidth === innerWidth));
        await p.screenshot({ path: "../.runtime/loading-" + name + width + ".png" });
        console.log(width, name, "visible");
      } finally {
        gate();
        await p.unrouteAll({ behavior: "wait" });
      }
      await at(selector + " .load-mark").waitFor({ state: "detached" });
    };
    await p.goto(base + "#market");
    await at("#market article").first().waitFor();
    if (width === 390) await at(".theme-key").click();
    await hold(
      "**/api/productssyy/page?*",
      () => at("#market .filters button").first().click(),
      "#market",
      "market",
    );
    await hold(
      "**/api/productssyy/page?*",
      () => at('.market-pages [aria-label="下一页"]').click(),
      "#market",
      "page",
    );
    await hold("**/api/forumsyy/page?*", () => p.getByLabel("刷新论坛").click(), ".thread-toolbar", "forum");
    await hold("**/api/forumsyy/*", () => at(".thread .title").first().click(), ".board dialog", "post");
    await p.keyboard.press("Escape");
    await p.goto(base + "#books");
    await at(".frame.books .instrument.live").waitFor();
    await hold("**/textbook/cover.webp", () => at(".trigger").click(), ".reader", "cover");
    await p.keyboard.press("Escape");
    await at(".ticket").click();
    await at(".spread .object img").waitFor();
    await p.keyboard.press("Escape");
    assert.deepEqual(errors, []);
    console.log(width, "market, pagination, forum, post and reader wait states passed");
    await p.close();
  }
} finally {
  await browser.close();
}
