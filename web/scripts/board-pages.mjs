import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:8793/";
async function call(path, method = "GET", body, token) {
  const r = await fetch(base + "api/" + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(body),
  });
  assert.equal(r.status, 200, path);
  return (await r.json()).data;
}
const key = crypto.randomUUID().slice(0, 8);
const account = { username: "writer_" + key, nickname: "作者" + key, password: crypto.randomUUID() };
await call("userssyy/register", "POST", account);
const { token } = await call("userssyy/login", "POST", account);
const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
const ids = [];
try {
  for (let i = 0; i < 26; i++) {
    const post = await call(
      "forumsyy",
      "POST",
      { title: "市集来信 第 " + (i + 1) + " 期", topic: i % 2 ? "分享" : "问答", content: "讨论正文 " + key },
      token,
    );
    ids.push(post.id);
  }
  const page = async (q, n) => call("forumsyy/page?" + new URLSearchParams({ q, page: n }));
  assert.equal((await page("作者" + key, 1)).total, 26);
  assert.equal((await page("市集来信 第 25 期", 1)).items[0].id, ids[24]);
  const group = await Promise.all([1, 2, 3].map((n) => page(key, n)));
  assert.deepEqual(
    group.map((g) => g.items.length),
    [12, 12, 2],
  );
  assert.equal(new Set(group.flatMap((g) => g.items.map((p) => p.id))).size, 26);
  for (const w of [1366, 390, 320]) {
    const p = await browser.newPage({ viewport: { width: w, height: 850 }, reducedMotion: "reduce" });
    p.setDefaultTimeout(7000);
    await p.goto(base + "#forum");
    const at = (s) => p.locator("#forum " + s);
    await at(".thread").first().waitFor();
    if (w === 390) await p.locator(".theme-key").click();
    await at(".post-search input").fill(key);
    await at(".post-search input").press("Enter");
    await at(".market-pages")
      .getByText(/共 26 篇/)
      .waitFor();
    await at('[aria-label="第 3 页"]').click();
    await at('[aria-current="page"][aria-label="第 3 页"]').waitFor();
    assert.equal(await at(".thread").count(), 2);
    await at(".thread-toolbar button").filter({ hasText: "分享" }).click();
    await at(".market-pages")
      .getByText(/共 13 篇/)
      .waitFor();
    assert.equal(await at("[aria-current=page]").textContent(), "1");
    await at(".thread-toolbar").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await p.screenshot({ path: ".runtime/cloud/threads" + w + ".png" });
    assert.equal(await p.evaluate(() => document.body.scrollWidth), w);
    await at(".post-search input").fill("empty" + key);
    await at(".post-search input").press("Enter");
    await at(".no-thread").waitFor();
    await at('[aria-label="清空帖子搜索"]').click();
    await at(".thread").first().waitFor();
    console.log(w, "title, author, text, filter, 12/12/2, no results and clear passed");
    await p.close();
  }
} finally {
  await browser.close();
  for (const id of ids) await call("forumsyy/" + id, "DELETE", undefined, token);
}
