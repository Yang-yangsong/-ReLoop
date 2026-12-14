import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
try {
  const errors = [];
  for (const width of [1440, 390, 320, 768]) {
    const p = await browser.newPage({
      viewport: { width, height: 870 },
      reducedMotion: width === 1440 ? "no-preference" : "reduce",
    });
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (req) => {
      if (req.url().includes("/api/forumsyy") && req.method() !== "GET") errors.push(req.method());
    });
    const card = p.locator(".playback");
    const bubbles = card.locator(".bubble");
    const question = card.locator("strong");
    const state = () => card.innerText();
    await p.goto("http://127.0.0.1:5173/#forum");
    await card.waitFor();
    await p.waitForLoadState("networkidle");
    const box = await card.boundingBox();
    assert.ok(box.y > 0 && box.y + box.height <= 870, JSON.stringify(box));
    const initial = await question.innerText();
    if (width === 1440) {
      await card.locator(".bubble").nth(3).waitFor({ timeout: 10000 });
      await p.waitForTimeout(650);
      const windowBox = await card.locator(".window").boundingBox();
      const first = await bubbles.first().boundingBox();
      const fourth = await bubbles.nth(3).boundingBox();
      assert.ok(first.y + first.height / 2 < windowBox.y);
      assert.ok(fourth.y + fourth.height / 2 < windowBox.y + windowBox.height);
      await card.getByLabel("暂停问答").click();
      const paused = await state();
      await p.waitForTimeout(4000);
      assert.equal(await state(), paused);
      await card.getByLabel("播放问答").click();
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await p.waitForTimeout(400);
      const offscreen = await state();
      await p.waitForTimeout(4000);
      assert.equal(await state(), offscreen);
      await card.scrollIntoViewIfNeeded();
      await bubbles.nth(4).waitFor();
      console.log("Verified live upward scroll, pause, offscreen suspension and resume");
    } else {
      await card.getByLabel("播放问答").waitFor();
      assert.equal(await bubbles.count(), 3);
      await card.getByLabel("上个问答").click();
      assert.notEqual(await question.innerText(), initial);
      await card.getByLabel("下个问答").click();
      assert.equal(await question.innerText(), initial);
      assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
      console.log("Reduced motion and controls verified", width);
    }
    if (width === 390) {
      // Advance only the page clock to cover the entire multi-minute loop.
      const start = Date.now();
      await p.clock.install({ time: new Date(start) });
      await p.clock.pauseAt(new Date(start + 1000));
      await card.getByLabel("播放问答").evaluate((el) => el.click());
      const topics = new Set(),
        lines = new Set();
      for (let seconds = 0; seconds <= 250; seconds++) {
        const title = await question.innerText();
        if (seconds > 0 && topics.size === 8 && title === initial) {
          console.log("Full cycle in seconds", seconds);
          assert.ok(seconds >= 180);
          break;
        }
        assert.ok(seconds < 250, "Did not cycle back to the first topic");
        topics.add(title);
        for (const text of await bubbles.locator("div").allTextContents()) lines.add(text);
        await p.clock.runFor(1000);
      }
      assert.equal(topics.size, 8);
      assert.equal(lines.size, 64);
    }
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
