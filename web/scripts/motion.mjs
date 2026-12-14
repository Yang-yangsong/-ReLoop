import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
for (const noGL of [true, false]) {
  const browser = await chromium.launch({
    channel: "msedge",
    args: noGL ? ["--disable-webgl"] : ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1632, height: 1245 }, reducedMotion: "reduce" });
    p.setDefaultTimeout(7500);
    await p.goto("http://127.0.0.1:5173/");
    const c = p.locator(".instrument canvas:not(.hidden)");
    await c.waitFor();
    const mode = await p.locator(".story").getAttribute("data-renderer");
    assert.equal(mode, noGL ? "frames" : "webgl");
    const pixels = () => c.evaluate((el) => el.toDataURL().slice(-30000));
    const start = await pixels();
    await p.getByText("拆解镜头", { exact: true }).click();
    await p.waitForTimeout(500);
    assert.notEqual(start === (await pixels()), true);
    await p.getByText("合上镜头", { exact: true }).click();
    await p.locator(".instrument").press("ArrowRight");
    await p.waitForTimeout(400);
    assert.notEqual(start === (await pixels()), true);
    await p.getByText("开启动效").click();
    await p.mouse.move(0, 0);
    const offset = () =>
      p
        .locator(".roll-track")
        .evaluateAll((tracks) => tracks.map((el) => new DOMMatrix(getComputedStyle(el).transform).m41));
    const left = await offset();
    await p.waitForTimeout(800);
    const moved = await offset();
    assert.equal(moved.length, 2);
    assert(moved[0] < left[0] && moved[1] > left[1]);
    assert(moved[1] - left[1] < left[0] - moved[0]);
    assert.equal(await p.locator(".roll .transport").count(), 0);
    await p.locator(".roll").first().hover();
    const held = await offset();
    await p.waitForTimeout(350);
    const peek = await offset();
    assert.equal(held[0], peek[0]);
    assert.notEqual(held[1], peek[1]);
    await p.getByText("减弱动效").click();
    await p.mouse.move(0, 0);
    const stopped = await offset();
    await p.waitForTimeout(450);
    assert.deepEqual(stopped, await offset());
    await p.getByText("开启动效").click();
    await p.reload();
    await p.getByText("减弱动效").waitFor();
    console.log(mode, "manual rotation, split, opt-in, reel motion, pause and saved preference passed");
    if (noGL) {
      const mobile = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        reducedMotion: "reduce",
      });
      await mobile.goto("http://127.0.0.1:5173/#books");
      const lower = mobile.locator(".roll.reverse");
      await lower.waitFor();
      await lower.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const box = await lower.boundingBox();
      const tracks = mobile.locator(".roll-track");
      const positions = () => tracks.evaluateAll((rows) => rows.map((row) => row.style.transform));
      const before = await positions();
      const cdp = await mobile.context().newCDPSession(mobile);
      for (const [type, x] of [
        ["touchStart", 250],
        ["touchMove", 190],
        ["touchMove", 120],
        ["touchEnd", 120],
      ]) {
        await cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: box.y + box.height / 2 }],
        });
      }
      const after = await positions();
      assert.equal(before[0], after[0]);
      assert.notEqual(before[1], after[1]);
      assert.equal(await mobile.locator("dialog[open]").count(), 0);
      await mobile.touchscreen.tap(174, box.y + box.height / 2);
      await mobile.locator("dialog[open]").waitFor({ timeout: 4000 });
      console.log("Independent touch drag and product tap passed");
    }
  } finally {
    await browser.close();
  }
}
