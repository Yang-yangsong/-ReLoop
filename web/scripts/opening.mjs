import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const base = process.argv[2] ?? "http://127.0.0.1:5173/";
const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
try {
  for (const width of [1366, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      reducedMotion: "no-preference",
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const opening = p.locator(".opening");
    const mark = p.locator(".slate");
    const dismiss = () => opening.waitFor({ state: "hidden" });
    await p.goto(base);
    await p.locator(".opening canvas").waitFor();
    assert.equal(await p.locator(".opening input,.opening progress,.opening video").count(), 0);
    await p.waitForTimeout(2600);
    await opening.screenshot({ path: "../.runtime/darkroom-" + width + ".jpg", quality: 86 });
    await p.getByLabel("暂停片头").click();
    await p.getByLabel("继续片头").click();
    await mark.waitFor({ timeout: 16000 });
    await p.locator(".opening canvas").waitFor({ state: "detached" });
    await p.getByLabel("暂停片头").click();
    const position = () =>
      p.locator(".lens-center").evaluate((el) => el.parentElement.getAttribute("transform"));
    const freeze = await position();
    await p.waitForTimeout(180);
    assert.equal(await position(), freeze);
    await p.getByLabel("继续片头").click();
    await mark.getByText("●", { exact: false }).waitFor();
    await p.waitForTimeout(235);
    await opening.screenshot({ path: "../.runtime/finale-" + width + ".png" });
    await p.waitForFunction(() => {
      const element = document.querySelector(".opening.develop");
      return element && parseFloat(getComputedStyle(element).getPropertyValue("--tt-radius")) > 8;
    });
    const bounds = await opening.boundingBox();
    if (bounds) await p.screenshot({ clip: bounds, path: "../.runtime/reveal-" + width + ".png" });
    await dismiss();
    await p.getByText("重播片头").click();
    await p.locator(".opening canvas").waitFor();
    await p.getByLabel("跳过片头").click();
    await dismiss();
    await p.locator(".theme-key").click();
    await p.locator("html.night:not(.switching-light)").waitFor();
    await p.reload();
    await p.locator(".loader .slate").waitFor();
    assert.equal(await opening.locator("canvas").count(), 0);
    await mark.getByText("●", { exact: false }).waitFor();
    await opening.screenshot({ path: "../.runtime/short-" + width + ".png" });
    await dismiss();
    await p.goto(base + "#take-two");
    await mark.waitFor();
    await p.keyboard.press("Escape");
    await dismiss();
    await p.goto(base + "#books");
    await p.locator(".frame.books .instrument.live").waitFor();
    assert.deepEqual(errors, []);
    await p.close();
    console.log(width, "full, pause, iris, skip, reload, direct links and night passed");
  }
  const quiet = await browser.newPage({ reducedMotion: "reduce" });
  await quiet.goto(base);
  await quiet.locator(".instrument.live").waitFor();
  assert.equal(await quiet.locator(".opening").count(), 0);
  await quiet.close();
  console.log("reduced motion passed");
} finally {
  await browser.close();
}
