import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
for (const noGL of [true, false]) {
  const browser = await chromium.launch({
    channel: "msedge",
    args: noGL ? ["--disable-webgl"] : ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1400, height: 960 }, reducedMotion: "reduce" });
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
    const offset = () => p.locator(".roll-track").evaluate((el) => getComputedStyle(el).transform);
    const left = await offset();
    await p.waitForTimeout(800);
    assert.notEqual(left, await offset());
    await p.getByLabel("暂停胶片").click();
    await p.mouse.move(0, 0);
    const stopped = await offset();
    await p.waitForTimeout(450);
    assert.equal(stopped, await offset());
    await p.reload();
    await p.getByText("减弱动效").waitFor();
    console.log(mode, "manual rotation, split, opt-in, reel motion, pause and saved preference passed");
  } finally {
    await browser.close();
  }
}
