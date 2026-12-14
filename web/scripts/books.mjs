import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 970],
    [320, 680],
    [768, 930],
    [1153, 745],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 720,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(6800);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const at = (s) => p.locator(s);
    const snap = async (name, selector = ".frame") => {
      await at(selector).screenshot({ path: "../.runtime/book-" + name + width + ".jpg", quality: 95 });
    };
    await p.goto("http://127.0.0.1:5173/#books");
    await at(".frame.books .instrument.live").waitFor();
    if (width === 390 || width === 1153) await at(".theme-key").click();
    await at('canvas[data-frame="books0"]').waitFor();
    assert.match(await at(".pager").textContent(), /03 \/ 08/);
    await snap("set");
    await p.getByText("查看高清封面").click();
    const dialog = at("dialog.reader[open]");
    await dialog.waitFor();
    const img = dialog.locator("img");
    await img.evaluate((el) => el.decode());
    assert.equal(await img.evaluate((el) => el.naturalWidth), 1714);
    assert.match(await dialog.innerText(), /范会联/);
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await snap("cover", "dialog.reader");
    await dialog.getByText("放大", { exact: true }).click();
    assert.ok(
      await dialog.locator(".reading").evaluate((el) => el.scrollWidth > el.clientWidth && el.scrollTop > 0),
    );
    assert.ok(
      await dialog.locator(".reading").evaluate((el) => {
        const image = el.querySelector("img").getBoundingClientRect();
        const view = el.getBoundingClientRect();
        return image.left + image.width * 0.26 >= view.left && image.left + image.width * 0.64 <= view.right;
      }),
      "放大后应能看到整行署名",
    );
    await snap("zoom", "dialog.reader");
    await p.keyboard.press("ArrowRight");
    for (let i = 1; i <= 3; i++) {
      if (i > 1) await dialog.getByLabel("下一页", { exact: true }).click();
      await img.evaluate((el) => el.decode());
      assert.equal(await img.getAttribute("src"), "/textbook/contents-" + i + ".webp");
      assert.equal(await img.evaluate((el) => el.naturalWidth), 2048);
    }
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await at(".dissect").click();
    await at('canvas[data-frame="books-open0"]').waitFor();
    await snap("open");
    await p.getByText("放大看目录").click();
    await dialog.waitFor();
    assert.equal(await img.getAttribute("src"), "/textbook/contents-1.webp");
    await dialog.getByLabel("关闭教材预览").click();
    await at(".ticket").click();
    await p.getByRole("heading", { name: "微服务实训教材三册" }).waitFor();
    await at("dialog[open]").evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await p.waitForFunction(() => {
      const item = document.querySelector("dialog[open] .paper");
      return (
        item.querySelector(".description").getBoundingClientRect().bottom <=
        item.querySelector(".purchase").getBoundingClientRect().top + 1
      );
    });
    await snap("item", "dialog[open]");
    await p.keyboard.press("Escape");
    assert.deepEqual(errors, []);
    console.log(width, "cover, credits, zoom, contents, detail passed");
    await p.close();
  }
} finally {
  await browser.close();
}
