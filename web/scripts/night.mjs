import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
for (const width of [1440, 390, 320, 768, 1153]) {
  const gl = width === 1440 || width === 390;
  const browser = await chromium.launch({
    channel: "msedge",
    args: [gl ? "--enable-unsafe-swiftshader" : "--disable-webgl"],
  });
  try {
    const p = await browser.newPage({
      viewport: { width, height: width === 1440 ? 980 : 844 },
      hasTouch: width <= 720,
      reducedMotion: gl ? "no-preference" : "reduce",
    });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    p.setDefaultTimeout(7500);
    await p.goto((process.argv[2] ?? "http://127.0.0.1:5173/") + "#home");
    const at = (s) => p.locator(s),
      wait = (ms) => p.waitForTimeout(ms);
    const snap = async (name, selector) => {
      await wait(gl ? 480 : 120);
      await at(selector).screenshot({ path: "../.runtime/" + name + width + ".jpg", quality: 90 });
    };
    await at(".pager").waitFor();
    assert.match(await at(".pager").textContent(), /01 \/ 08/);
    const art = at(".instrument canvas:not(.hidden)");
    await at(".pager button").last().click();
    await at(".frame.lamp").waitFor();
    await art.waitFor();
    await wait(950);
    const lamp = at(".instrument .pull-cord");
    const rect = await lamp.boundingBox();
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height - 21;
    if (width <= 720) {
      const cdp = await p.context().newCDPSession(p);
      for (const [type, d] of [
        ["touchStart", 0],
        ["touchMove", 35],
        ["touchEnd", 40],
      ])
        await cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: y + d }],
        });
    } else {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x, y + 45, { steps: 4 });
      await p.mouse.up();
    }
    await at("html.night").waitFor();
    await wait(750);
    await snap("lamp", ".frame");
    await snap("desk", ".room");
    await snap("boardnight", ".forum-art");
    await at("#market").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await at(".sort-toggle").click();
    await wait(300);
    await p.screenshot({ path: "../.runtime/nightmarket" + width + ".jpg", quality: 90 });
    await p.keyboard.press("Escape");
    assert.equal(await at("#market article").count(), 12);
    const photos = () => at("#market .photo img").evaluateAll((imgs) => imgs.map((x) => x.src));
    const seen = new Set(await photos());
    for (const n of [2, 3, 1]) {
      await p.getByRole("button", { name: "第 " + n + " 页", exact: true }).click();
      await at('.market-pages [aria-current][aria-label="第 ' + n + ' 页"]').waitFor();
      assert.equal(await at("#market article").count(), n === 3 ? 2 : 12);
      assert.equal((await at("header.top").boundingBox()).y, 0);
      (await photos()).forEach((src) => seen.add(src));
    }
    assert.equal(seen.size, 26);
    if (width === 1440) await snap("whole", "#market");
    await at(".photo").first().click();
    await snap("itemnight", "dialog[open]");
    await p.getByText("我想要", { exact: true }).click();
    await snap("authnight", "dialog[open]");
    await p.getByLabel("关闭", { exact: true }).click();
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    await p.reload();
    await at("html.night").waitFor();
    await at(".room .pull-cord").click();
    await at("html:not(.night)").waitFor();
    assert.deepEqual(errors, []);
    console.log(width, "lamp, night, persistence, room, 12/12/2/12, details, login passed");
  } finally {
    await browser.close();
  }
}
