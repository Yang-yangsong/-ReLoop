import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
for (const gl of [true, false]) {
  const b = await chromium.launch({
    channel: "msedge",
    args: [gl ? "--enable-unsafe-swiftshader" : "--disable-webgl"],
  });
  try {
    const p = await b.newPage({
      viewport: gl ? { width: 1153, height: 810 } : { width: 390, height: 844 },
      reducedMotion: gl ? "no-preference" : "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    p.setDefaultTimeout(8500);
    await p.goto("http://127.0.0.1:5173/#home");
    await p.locator(".theme-key").click();
    await p.locator("html.night:not(.switching-light)").waitFor();
    const kinds = ["camera", "lamp", "books", "cassette", "phones", "vinyl", "lens", "film"];
    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i];
      const frame = p.locator(".frame." + kind);
      await frame.locator(".instrument.live").waitFor();
      assert.equal(await p.locator(".story").getAttribute("data-renderer"), gl ? "webgl" : "frames");
      assert.match(await frame.locator(".pager").textContent(), new RegExp("0" + (i + 1) + " / 08"));
      const c = frame.locator("canvas");
      const pixels = () => c.evaluate((el) => el.toDataURL().slice(-25000));
      await p.waitForTimeout(gl ? 850 : 170);
      const before = await pixels();
      await frame.locator(".dissect").click();
      if (!gl)
        await frame
          .locator(kind === "lamp" ? 'canvas[data-frame="lamp0"]' : 'canvas[data-frame*="open"]')
          .waitFor();
      else await p.waitForTimeout(kind === "books" ? 2900 : 1250);
      assert.ok(before !== (await pixels()), kind + " articulation");
      await frame.screenshot({ path: "../.runtime/feature-" + kind + Number(gl) + ".jpg", quality: 91 });
      await p.locator("html:not(.switching-light)").waitFor();
      await frame.locator(".instrument").press("ArrowRight");
      await p.waitForTimeout(260);
      await frame.locator(".instrument").press("Space");
      await frame.locator(".dissect[aria-pressed=" + (kind === "lamp" ? "true" : "false") + "]").waitFor();
      await frame.locator(".pager button").last().click();
      console.log(gl ? "WebGL" : "2D frames", kind, "ok");
    }
    await p.locator(".frame.camera .instrument.live").waitFor();
    for (const key of ["lamp", "books", "phones"]) {
      await p.goto("http://127.0.0.1:5173/#market");
      await p.locator("#market").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
      await p.goto("http://127.0.0.1:5173/#" + key);
      await p.locator(".frame." + key + " .instrument.live").waitFor();
      await p.waitForFunction(() => window.scrollY === 0);
    }
    await p.reload();
    await p.locator(".frame.phones .instrument.live").waitFor();
    console.log("Exhibit links and refresh ok");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
