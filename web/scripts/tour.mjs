import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
try {
  for (const width of [1440, 390, 768]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 1440 ? 920 : 870 },
      reducedMotion: "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(8000);
    await p.goto("http://127.0.0.1:5173/");
    await p.getByLabel("跳过片头").click();
    const section = p.locator(".room");
    await section.scrollIntoViewIfNeeded();
    await section.getByText("停转唱片").waitFor();
    await p.waitForTimeout(600);
    await section.screenshot({ path: "../.runtime/room" + width + ".jpg", quality: 86 });
    await section.getByText("切到夜晚").click();
    await p.locator("html.night:not(.switching-light)").waitFor();
    await section.getByText("切到白天").click();
    await p.locator("html:not(.night):not(.switching-light)").waitFor();
    await section.getByText("停转唱片").click();
    await section.getByLabel(/选中黑胶/).click();
    await section.locator(".pick").click();
    await p.locator("dialog[open]").getByText("黑胶唱片与纸套", { exact: true }).waitFor();
    await p.getByLabel("关闭", { exact: true }).click();
    const art = p.locator(".forum-art");
    await art.scrollIntoViewIfNeeded();
    await p.locator('.playback[data-phase="2"]').waitFor();
    await art.screenshot({ path: "../.runtime/board" + width + ".jpg", quality: 86 });
    await p.locator('.playback[data-phase="4"]').waitFor();
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    assert.deepEqual(errors, []);
    console.log("3D room, day/night, vinyl, product link and typing demo verified on", width);
    await p.close();
  }
} finally {
  await browser.close();
}
