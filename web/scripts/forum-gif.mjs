// 在内存 D1 和本地 Worker 中跑真实上传与发帖流程。参数为 Miniflare 模块目录。
import { chromium } from "@playwright/test";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { derive } from "../../cloud/core.mjs";
import { forumGif } from "../../cloud/gif.mjs";
const { Miniflare, convertV4MiniflareOptions = (opts) => opts } = createRequire(import.meta.url)(
  process.argv[2] || "miniflare",
);
const gif = Buffer.from(
  "R0lGODlhCAAIAIEAAPNbIQAAAAAAAAAAACH+FXByaXZhdGUgdGVzdCBtZXRhZGF0YQAh+QQAGgAAACwAAAAACAAIAAAIDwABCBxIsKDBgwgTKkwYEAAh+QQBGgABACwAAAAACAAIAIE9kfUAAAAAAAAAAAAIDwABCBxIsKDBgwgTKkwYEAA7",
  "base64",
);
assert.throws(() => forumGif(gif.subarray(0, 50)));
assert.throws(() => forumGif(Buffer.alloc(64)));
assert.ok(!Buffer.from(forumGif(gif)).includes("private test metadata"));
assert.ok(Buffer.from(forumGif(gif)).includes("NETSCAPE2.0"));
const site = resolve(".runtime/cloud/site");
const mf = new Miniflare(
  convertV4MiniflareOptions({
    host: "127.0.0.1",
    cf: false,
    workers: [
      {
        name: "forum-test",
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
  const db = await mf.getD1Database("DB", "forum-test");
  const sql = new DatabaseSync(":memory:");
  for (const file of ["schema.sql", "002-community.sql", "003-registration.sql"])
    sql.exec(readFileSync("cloud/" + file, "utf8"));
  for (const row of sql
    .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .all())
    await db.prepare(row.sql).run();
  const password = crypto.randomUUID(),
    salt = crypto.randomUUID();
  await db
    .prepare("INSERT INTO users(username,nickname,salt,digest) VALUES(?,?,?,?)")
    .bind("gif_test", "图像测试", salt, await derive(password, salt))
    .run();
  for (const width of [1366, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      reducedMotion: "no-preference",
      hasTouch: width === 390,
    });
    page.setDefaultTimeout(6500);
    page.on("pageerror", (e) => console.log(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) console.log("HTTP", r.status(), new URL(r.url()).pathname);
    });
    await page.goto(url + "#forum");
    const at = (s) => page.locator(s).first(),
      click = (s) => at(s).click();
    await click(width === 390 ? ".bottom button:last-child" : ".top .me");
    await at("#pass-name").fill("gif_test");
    await at("#pass-secret").fill(password);
    await click(".pass .admit");
    await at(".mail-icon").waitFor();
    if (process.env.FORUM_LARGE_GIF && width === 1366) {
      const file = readFileSync(process.env.FORUM_LARGE_GIF);
      const upload = await page.evaluate(async (source) => {
        const form = new FormData();
        form.set("file", new Blob([Uint8Array.fromBase64(source)], { type: "image/gif" }), "large.gif");
        const result = await fetch("/api/productssyy/images", {
          method: "POST",
          body: form,
          headers: { Authorization: "Bearer " + JSON.parse(sessionStorage.getItem("reloop")).token },
        });
        return result.json();
      }, file.toString("base64"));
      assert.equal(upload.code, 200, upload.message);
      const saved = await page.request.get(new URL("/api/productssyy/images/" + upload.data, url).href);
      const raw = await saved.body();
      assert.equal(raw.length, forumGif(file).length);
      assert.ok(raw.equals(Buffer.from(forumGif(file))));
      console.log("multi-row GIF round trip", raw.length);
    }
    if (width === 390) await click('[aria-label="关闭社交窗口"]');
    await click("#forum .bulletin button");
    await at('.writing input[maxlength="70"]').fill("GIF 封面" + width);
    await at(".writing textarea").fill("混合上传照片和动态图片");
    await at(".writing input[type=file]").setInputFiles([
      {
        name: "photo.png",
        mimeType: "image/png",
        buffer: await page.screenshot({ clip: { x: 0, y: 0, width: 50, height: 50 } }),
      },
      { name: "test.gif", mimeType: "image/gif", buffer: gif },
    ]);
    await page.locator(".photos img").nth(1).waitFor();
    await page.locator('[aria-label="设为封面"]').nth(1).click();
    await click(".writing .stack button.hot");
    async function moving(selector) {
      const image = at(selector);
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((el) => el.decode());
      const src = await image.getAttribute("src");
      assert.match(src, /\.gif$/);
      const frames = new Set();
      for (let i = 0; i < 7 && frames.size < 2; i++) {
        frames.add((await image.screenshot()).toString("base64"));
        await page.waitForTimeout(130);
      }
      assert.equal(frames.size, 2, selector);
    }
    await moving(".negative img");
    await click('[aria-label="关闭讨论"]');
    await moving(".post-cover img");
    assert.match(await at(".post-cover i").textContent(), /GIF · 2 张/);
    await click('[aria-label="切换为列表"]');
    await moving(".thread-photo");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await at('.thread-photo[src$="still=1"]').waitFor();
    const src = await at(".thread-photo").getAttribute("src");
    const response = await page.request.get(new URL(src, url).href);
    assert.match(response.headers()["content-type"], /image\/gif/);
    assert.deepEqual(await response.body(), Buffer.from(forumGif(gif, true)));
    console.log(width, "GIF + photo upload, cover motion, details, list and still passed");
    await page.close();
  }
} finally {
  await browser.close();
  await mf.dispose();
}
