import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { users } from "../../cloud/users.mjs";

// 两个隔离浏览器通过实际私信处理器和内存 SQLite 通信，不连接线上账号。
const base = process.argv[2] ?? "http://127.0.0.1:5173/reloop/";
assert.equal(new URL(base).hostname, "127.0.0.1");
const db = new DatabaseSync(":memory:");
for (const file of ["schema.sql", "002-community.sql"])
  db.exec(readFileSync(new URL("../../cloud/" + file, import.meta.url), "utf8"));
db.exec("INSERT INTO users(id,username,nickname) VALUES(31,'sun','小夏'),(32,'moon','阿月')");
db.exec("INSERT INTO messages(sender,recipient,nonce,content) VALUES(32,31,'fixture','胶卷还在吗？')");
const rows = (sql, ...args) => db.prepare(sql).all(...args);
const errors = [];
const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
let retry = false;
async function chat(uid, width, night) {
  const p = await browser.newPage({
    viewport: { width, height: 844 },
    reducedMotion: night ? "reduce" : "no-preference",
    hasTouch: width < 700,
  });
  p.setDefaultTimeout(14500);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/api/**", async (r) => {
    const req = r.request(),
      url = new URL(req.url()),
      method = req.method();
    const key = url.pathname.split("/api/").pop();
    let data = [];
    if (key === "userssyy/login")
      data = { user: rows("SELECT * FROM users WHERE id=?", uid)[0], token: "fixture" };
    else if (key.startsWith("userssyy/inbox") || key.startsWith("userssyy/profiles")) {
      const path = key.slice("userssyy/".length);
      data = await users({
        path,
        method,
        uid,
        route: method + " " + path,
        auth: () => {},
        q: Object.fromEntries(url.searchParams),
        before: Number.MAX_SAFE_INTEGER,
        b: req.postDataJSON() || {},
        all: rows,
        one: (sql, ...args) => db.prepare(sql).get(...args),
        run: (sql, ...args) => db.prepare(sql).run(...args).changes,
      });
      if (retry && method === "POST") {
        retry = false;
        return r.abort();
      }
    } else if (key.endsWith("/page")) data = { items: [], total: 0 };
    else if (key.endsWith("/watch")) data = 0;
    else if (key.endsWith("/highlights")) data = { posts: [], goods: [] };
    return r.fulfill({ json: { code: 200, data } });
  });
  await p.addInitScript((n) => localStorage.setItem("take-two-theme", n ? "night" : "day"), night);
  await p.goto(base + "#market");
  const click = (s) => p.locator(s).first().click();
  await click(width > 720 ? ".top .me" : ".bottom button:last-child");
  await p.locator("#pass-name").fill("campus");
  await p.locator("#pass-secret").fill("sample123");
  await click(".pass .admit");
  await p.locator(".mail-icon").waitFor();
  if (width < 720) await click('[aria-label="关闭社交窗口"]');
  await click(".mail-icon");
  await click(".contact-line");
  await p.locator(".mail-bubble").first().waitFor();
  return p;
}
async function snap(p, name) {
  if (!process.env.TAKE_TWO_SHOTS) return;
  await p.waitForTimeout(350);
  await p.locator(".social").screenshot({ path: process.env.TAKE_TWO_SHOTS + "/" + name + ".png" });
}
try {
  const [a, b] = await Promise.all([chat(31, 1366, false), chat(32, 390, true)]);
  const toggle = (p) => p.locator(".sticker-toggle").click();
  const send = (p) => p.locator(".compose .dark").click();
  for (const p of [a, b]) {
    await toggle(p);
    assert.equal(await p.locator(".roll-grid button").count(), 47);
    if (p === a) await p.locator(".roll-grid img.ready").first().waitFor();
    await snap(p, p === a ? "notoDesk" : "notoMobile");
    await p.getByRole("button", { name: "小蟹", exact: true }).click();
    assert.equal(await p.locator(".roll-grid button").count(), 23);
    if (p === a) await p.locator(".roll-grid img.ready").first().waitFor();
    await snap(p, p === a ? "crabDesk" : "crabMobile");
    await p.getByRole("button", { name: "卷仔", exact: true }).click();
    assert.equal(await p.locator(".roll-grid button").count(), 12);
    await snap(p, p === a ? "rollDesk" : "rollMobile");
  }
  await b.keyboard.press("Escape");
  await b.locator(".sticker-tray").waitFor({ state: "detached" });
  await a.getByRole("button", { name: "收到啦" }).click();
  const motion = (p) =>
    p
      .locator(".actor")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
  assert.notEqual(await motion(a), "none");
  await a.locator(".compose textarea").fill("还在，明天图书馆见！");
  await send(a);
  await b.locator(".sent-roll.salute").waitFor();
  assert.equal(await motion(b), "none");
  assert.equal(await b.locator(".mail-bubble p span").last().innerText(), "还在，明天图书馆见！");
  await toggle(b);
  await b.getByRole("button", { name: "卷仔", exact: true }).click();
  await b.getByRole("button", { name: "明天见" }).click();
  await snap(b, "rollPreview");
  retry = true;
  await send(b);
  await b.locator(".social [role=alert]").waitFor();
  await b.locator(".roll-preview .sticker-art.wave").waitFor();
  await send(b);
  await a.locator(".sent-roll.wave").waitFor();
  assert.equal(rows("select count(*) n from messages")[0].n, 3);
  await toggle(b);
  await snap(b, "rollConversation");
  await b.getByRole("button", { name: "常用表情" }).click();
  await b.locator(".emoji-grid button").first().click();
  await b.locator(".emoji-grid button").nth(1).click();
  assert.equal(await b.locator(".compose textarea").inputValue(), "😀😁");
  await toggle(b);
  await b.locator(".compose textarea").fill("甲乙");
  await b.locator(".compose textarea").evaluate((el) => el.setSelectionRange(1, 1));
  await toggle(b);
  await b.getByRole("button", { name: "常用表情" }).click();
  await b.locator(".emoji-grid button").first().click();
  assert.equal(await b.locator(".compose textarea").inputValue(), "甲😀乙");
  await b.getByRole("button", { name: "卷仔", exact: true }).click();
  await b.getByRole("button", { name: "在路上", exact: true }).click();
  await b.getByRole("button", { name: "移除表情包" }).click();
  assert.equal(await b.locator(".compose textarea").inputValue(), "甲😀乙");
  await b.locator(".compose textarea").fill("字".repeat(1000));
  await toggle(b);
  await b.locator(".roll-grid button").first().click();
  assert.ok(await b.locator(".compose .dark").isDisabled());
  await b.getByRole("button", { name: "移除表情包" }).click();
  await b.locator(".compose textarea").fill("[卷仔·未知款]");
  await send(b);
  await b.getByText("[卷仔·未知款]", { exact: true }).waitFor();
  await b.locator('[aria-label="返回会话列表"]').click();
  await b.locator(".contact-line").click();
  await b.locator(".sent-roll.wave").waitFor();
  await toggle(b);
  await b.getByRole("button", { name: "😂", exact: true }).click();
  await send(b);
  await a.locator('.sent-roll[aria-label="动图表情：😂"] img.ready').first().waitFor();
  await toggle(a);
  await a.getByRole("button", { name: "小蟹", exact: true }).click();
  await a.getByRole("button", { name: "吃瓜", exact: true }).click();
  await send(a);
  await b.locator(".sent-roll.popcorn").waitFor();
  assert.equal(await b.locator(".sent-roll img.animated").count(), 0);
  await toggle(b);
  for (const [width, height] of [
    [320, 600],
    [740, 360],
    [390, 844],
  ]) {
    await b.setViewportSize({ width, height });
    assert.ok(await b.locator(".roll-grid").evaluate((el) => el.scrollWidth <= el.clientWidth));
    assert.ok(await b.locator(".social-body").evaluate((el) => el.scrollHeight <= el.clientHeight + 1));
  }
  assert.deepEqual(errors, []);
  console.log("双端表情收发、消息重试去重、历史记录、配文、插入光标、长度限制、减少动效和小屏布局通过");
} finally {
  await browser.close();
  db.close();
}
