import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const width of [1366, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      reducedMotion: "no-preference",
    });
    p.setDefaultTimeout(7000);
    await p.goto("http://127.0.0.1:5173/");
    await p.locator(".opening").waitFor();
    assert.equal(await p.locator(".opening input,.opening progress,.opening video").count(), 0);
    await p.waitForTimeout(2600);
    await p.locator(".opening").screenshot({ path: "../.runtime/darkroom-" + width + ".jpg", quality: 86 });
    await p.getByLabel("暂停片头").click();
    await p.getByLabel("继续片头").click();
    await p.getByLabel("跳过片头").click();
    await p.locator(".opening").waitFor({ state: "hidden" });
    await p.getByText("重播片头").click();
    assert(await p.locator(".opening").isVisible());
    await p.close();
    console.log("borderless opening", width, "passed");
  }
} finally {
  await browser.close();
}
