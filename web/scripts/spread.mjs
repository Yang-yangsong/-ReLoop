import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const b = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
try {
  for (const [width, height] of [
    [1440, 940],
    [390, 844],
    [320, 680],
    [768, 920],
  ]) {
    const desktop = width > 720;
    const p = await b.newPage({
      viewport: { width, height },
      hasTouch: !desktop,
      reducedMotion: width === 1440 ? "no-preference" : "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(7000);
    await p.goto("http://127.0.0.1:5173/#market");
    const dialog = p.locator("dialog[open]");
    async function snap(name) {
      await p.waitForTimeout(width === 1440 ? 800 : 200);
      await dialog.screenshot({ path: "../.runtime/" + name + width + ".jpg", quality: 94 });
      assert.ok(
        await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
        name + " horizontal overflow",
      );
    }
    const trigger = p.getByRole("button", { name: /商品排序/ });
    await p.locator("article").first().waitFor();
    await p.locator("#market").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await trigger.click();
    const menu = p.getByRole("menu");
    await menu.waitFor();
    await p.waitForTimeout(300);
    await menu.screenshot({ path: "../.runtime/menu" + width + ".jpg", quality: 96 });
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    await p.locator("article").first().waitFor();
    assert.match(await trigger.innerText(), /价格升序/);
    const amounts = (await p.locator(".productText b").allTextContents()).map((t) =>
      Number(t.replace(/[¥,]/g, "")),
    );
    assert.deepEqual(
      amounts,
      [...amounts].sort((x, y) => x - y),
    );
    await trigger.click();
    await p.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    const title = "设计基础书籍三册";
    await p.locator("article").filter({ hasText: title }).locator(".photo").click();
    await dialog.getByText(title, { exact: true }).waitFor();
    await snap("spread");
    await dialog.getByLabel("下一件商品").click();
    assert.notEqual(await dialog.locator("h3").innerText(), title);
    await dialog.getByLabel("上一件商品").click();
    assert.equal(await dialog.locator("h3").innerText(), title);
    await dialog.getByLabel("放大商品图片").click();
    await dialog.locator(".zoom").waitFor();
    await p.keyboard.press("Escape");
    await dialog.getByLabel("放大商品图片").waitFor();
    await dialog.getByText("收藏", { exact: true }).click();
    await dialog.getByText("已收藏", { exact: true }).waitFor();
    await dialog.getByText("我想要").click();
    await dialog.getByText("欢迎回来").waitFor();
    await snap("pass");
    const pwd = dialog.locator('input[type="password"]');
    await pwd.focus();
    await dialog.locator('canvas[data-frame="camera24"]').waitFor();
    if (width === 1440) await snap("turned");
    await dialog.locator("input[autocomplete=username]").focus();
    await dialog.locator('canvas[data-frame="camera0"]').waitFor();
    await dialog.getByLabel("显示密码").click();
    await dialog.getByLabel("隐藏密码").click();
    await dialog.getByText("没有账号？去注册").click();
    await dialog.getByText("注册并登录").waitFor();
    if (width === 390) {
      const { randomUUID } = await import("node:crypto");
      await dialog.locator("input[autocomplete=username]").fill("pass_" + randomUUID().slice(0, 8));
      await dialog.locator('input[type="password"]').fill(randomUUID());
      await dialog.getByText("注册并登录").click();
      await dialog.getByText("确认预订", { exact: true }).waitFor();
      await dialog.getByText("返回商品").click();
      assert.equal(await dialog.locator("h3").innerText(), title);
    }
    await dialog.getByLabel("关闭", { exact: true }).click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    assert.deepEqual(errors, []);
    console.log("Market sorting, catalog navigation, zoom, favorites, login and register", width);
    await p.close();
  }
} finally {
  await b.close();
}
