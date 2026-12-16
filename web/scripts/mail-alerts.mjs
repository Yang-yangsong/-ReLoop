// 在内存 D1 与本地 Worker 中验证实时私信提醒。参数为 Miniflare 模块目录。
import { chromium } from "@playwright/test";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { derive } from "../../cloud/core.mjs";
const { Miniflare, convertV4MiniflareOptions = (opts) => opts } = createRequire(import.meta.url)(
  process.argv[2] || "miniflare",
);
const site = resolve(".runtime/cloud/site");
const mf = new Miniflare(
  convertV4MiniflareOptions({
    host: "127.0.0.1",
    cf: false,
    workers: [
      {
        name: "mail-test",
        modules: true,
        scriptPath: resolve(site, "_worker.js"),
        compatibilityDate: "2025-11-01",
        d1Databases: ["DB"],
        assets: { directory: site, binding: "ASSETS", routerConfig: { has_user_worker: true } },
      },
    ],
  }),
);
const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
try {
  const url = await mf.ready;
  const db = await mf.getD1Database("DB", "mail-test");
  const sql = new DatabaseSync(":memory:");
  for (const file of ["schema.sql", "002-community.sql", "003-registration.sql"])
    sql.exec(readFileSync("cloud/" + file, "utf8"));
  for (const row of sql
    .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .all())
    await db.prepare(row.sql).run();
  const password = crypto.randomUUID(),
    salt = crypto.randomUUID();
  const errors = [];
  async function account(id, width) {
    await db
      .prepare("INSERT INTO users(id,username,nickname,salt,digest) VALUES(?,?,?,?,?)")
      .bind(id, "member" + id, "同学" + id, salt, await derive(password, salt))
      .run();
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      reducedMotion: width <= 390 ? "reduce" : "no-preference",
      hasTouch: width <= 390,
    });
    page.setDefaultTimeout(6500);
    page.on("pageerror", (e) => errors.push(e.message));
    if (width <= 390) await page.addInitScript(() => localStorage.setItem("take-two-theme", "night"));
    await page.goto(url + "#market");
    await page.locator(width === 390 ? ".bottom button:last-child" : ".top .me").click();
    await page.locator("#pass-name").fill("member" + id);
    await page.locator("#pass-secret").fill(password);
    const ready = page.waitForRequest((r) => r.url().includes("/inbox/watch"));
    await page.locator(".pass .admit").click();
    await ready;
    if (width === 390) await page.locator('[aria-label="关闭社交窗口"]').click();
    await page.locator(".mail-icon").waitFor();
    return page;
  }
  async function send(page, text) {
    await page.locator(".compose textarea").fill(text);
    await page.locator('[aria-label="发送私信"]').click();
    await page.locator(".mail-bubble").getByText(text, { exact: true }).waitFor();
  }
  const [a, b] = await Promise.all([account(31, 1366), account(32, 390)]);
  await a.locator(".mail-icon").click();
  await a.locator(".lookup input").fill("member32");
  await a.locator(".lookup button").click();
  await a.locator(".contact-line").first().click();
  const start = Date.now();
  await send(a, "今晚图书馆见");
  await b.locator(".mail-banner").waitFor();
  console.log("mobile banner delay (including send)", Date.now() - start, "ms");
  assert.equal(await b.locator(".mail-icon b").innerText(), "1");
  assert.equal(await b.locator(".bottom .mail-dot").count(), 1);
  assert.ok(!(await b.locator(".mail-banner").innerText()).includes("图书馆"));
  await b.screenshot({ path: ".runtime/cloud/notice-phone.png" });
  await send(a, "东门");
  await b.getByText("发来了 2 条私信").waitFor();
  await b.locator(".mail-open").click();
  await b.locator(".mail-bubble").getByText("东门").waitFor();
  await b.locator(".mail-icon b").waitFor({ state: "detached" });
  await send(b, "好的");
  await a.locator(".mail-bubble").getByText("好的").waitFor();
  assert.equal(await a.locator(".mail-banner").count(), 0);
  await a.locator('[aria-label="关闭社交窗口"]').click();
  await send(b, "门口见");
  await a.locator(".mail-banner").waitFor();
  await a.waitForTimeout(400);
  await a.screenshot({ path: ".runtime/cloud/notice-desktop.png" });
  await a.locator(".mail-dismiss").click();
  assert.equal(await a.locator(".mail-icon b").innerText(), "1");
  await a.locator(".mail-icon").click();
  const bell = a.locator('[aria-label="顶部私信提醒"]');
  await bell.click();
  assert.equal(await bell.getAttribute("aria-pressed"), "false");
  await send(b, "静音中");
  await a.locator(".contact-line b").filter({ hasText: "2" }).waitFor();
  assert.equal(await a.locator(".mail-banner").count(), 0);
  await bell.click();
  await send(b, "再见");
  await a.locator("dialog .mail-open").click();
  await a.locator(".mail-bubble").getByText("再见").waitFor();
  await a.locator(".mail-icon b").waitFor({ state: "detached" });
  const c = await account(33, 1366);
  await c.locator(".mail-icon").click();
  await c.locator(".lookup input").fill("member31");
  await c.locator(".lookup button").click();
  await c.locator(".contact-line").first().click();
  const draft = a.locator(".compose textarea");
  await draft.fill("还没写完");
  await send(c, "新会话");
  await a.locator(".mail-open").waitFor();
  assert.equal(await draft.evaluate((el) => el === document.activeElement), true);
  await a.locator(".mail-open").click();
  await a.locator(".mail-bubble").getByText("新会话").waitFor();
  assert.equal(await draft.inputValue(), "");
  await a.locator('[aria-label="返回会话列表"]').click();
  await a.locator(".contact-line").filter({ hasText: "同学32" }).click();
  assert.equal(await draft.inputValue(), "还没写完");
  assert.deepEqual(errors, []);
  console.log("桌面和移动端消息红点、合并、直达、已读、免打扰和会话内抑制通过");
} finally {
  await browser.close();
  await mf.dispose();
}
