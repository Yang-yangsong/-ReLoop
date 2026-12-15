import { chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.argv[2] || "http://127.0.0.1:5173/";
assert.equal(new URL(base).hostname, "127.0.0.1");
const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
const errors = [],
  cleanup = [];
await mkdir("../.runtime", { recursive: true });
const shot = (p, name) => p.screenshot({ path: "../.runtime/social-" + name + ".png" });
const key = randomUUID().slice(0, 6);
const title = "傍晚的取景练习 · " + key;
async function call(path, method = "GET", body, login) {
  const r = await fetch(base + "api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(login ? { Authorization: "Bearer " + login.token } : {}),
    },
    body: JSON.stringify(body),
  });
  const value = await r.json();
  assert.equal(r.status, 200, path + " " + value.message);
  return value.data;
}
async function start(name, width) {
  const data = { username: "shot_" + randomUUID().slice(0, 8), password: randomUUID(), nickname: name };
  await call("userssyy/register", "POST", data);
  const login = await call("userssyy/login", "POST", data);
  const p = await browser.newPage({
    viewport: { width, height: width > 720 ? 900 : 844 },
    hasTouch: width <= 720,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await p.addInitScript(
    ({ login, width }) => {
      sessionStorage.setItem("reloop", JSON.stringify(login));
      if (width <= 720) localStorage.setItem("take-two-theme", "night");
    },
    { login, width },
  );
  await p.goto(base + "#forum");
  await p.locator(".mail-icon").waitFor();
  await p.locator("#forum .thread").first().waitFor();
  cleanup.push(async () => {
    for (const row of await call("forumsyy?author=" + login.user.id))
      await call("forumsyy/" + row.id, "DELETE", undefined, login);
  });
  return { p, login };
}
const button = (p, name) => p.getByRole("button", { name, exact: true });
const click = (p, name) => button(p, name).click();
async function upload(p) {
  const file = await p.locator("#market .photo").first().screenshot();
  return { name: "take.png", mimeType: "image/png", buffer: file };
}
let a, b;
try {
  const [first, second] = await Promise.all([start("小禾" + key, 1366), start("阿树" + key, 390)]);
  a = first.p;
  b = second.p;
  const name = "禾同学" + key;
  for (const width of [320, 390, 768, 1024, 1153, 1366]) {
    await a.setViewportSize({ width, height: 900 });
    assert.ok(
      await a.evaluate(
        () =>
          document.querySelector(".bar").scrollWidth <= document.querySelector(".bar").clientWidth + 1 &&
          document.body.scrollWidth === innerWidth,
      ),
      "导航宽度 " + width,
    );
  }
  await a.locator(".thread-toolbar").scrollIntoViewIfNeeded();
  await a.locator(".thread-toolbar").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await shot(a, "prints");
  await click(a, "切换为列表");
  await click(a, "切换为图文");
  const picture = await upload(a);
  await click(a, "我的主页");
  await click(a, "编辑资料");
  await a.locator(".profile-edit input[type=file]").setInputFiles(picture);
  const canvas = a.locator(".crop canvas");
  await canvas.waitFor();
  await a.getByLabel("缩放头像").press("ArrowRight");
  const rect = await canvas.boundingBox();
  await a.mouse.move(rect.x + 80, rect.y + 90);
  await a.mouse.down();
  await a.mouse.move(rect.x + 100, rect.y + 105);
  await a.mouse.up();
  await a.getByLabel("主页昵称").fill(name);
  await a.locator(".profile-edit textarea").fill("随身带一台相机，记录课间十分钟。");
  await click(a, "保存资料");
  await a.locator(".identity .portrait img").evaluate((img) => img.decode());
  await shot(a, "profile");
  await click(a, "发帖");
  await a.getByPlaceholder("想和同学聊什么？").fill(title);
  await a.getByPlaceholder("补充一下细节…").fill("第一张是午后，第二张是日落。下次试试胶片相机。");
  await a
    .locator(".photos input")
    .setInputFiles([
      picture,
      { ...picture, name: "second.png", buffer: await a.locator(".sheet").screenshot() },
    ]);
  await a.locator(".photos img").nth(1).waitFor();
  await click(a, "发布帖子");
  await a.locator(".illustrated .negative img").evaluate((img) => img.decode());
  await b.locator(".thread .title").filter({ hasText: title }).waitFor();
  await b.locator(".thread-toolbar").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await shot(b, "prints390");
  await shot(a, "gallery");
  await click(a, "第2张照片");
  await click(a, "查看大图");
  await click(a, "上一张照片");
  await click(a, "关闭大图");
  await b.locator(".thread .title").filter({ hasText: title }).click();
  await b
    .locator(".illustrated .byline img")
    .first()
    .evaluate((img) => img.decode());
  await shot(b, "night-post");
  await b.locator(".discussion .byline").first().click();
  await click(b, "+ 关注");
  await button(b, "已关注").waitFor();
  await shot(b, "night-profile");
  await click(b, "私信");
  const send = async (p, s) => {
    await p.getByLabel("私信内容").fill(s);
    await click(p, "发送私信");
  };
  await send(b, "你好，可以一起拍照吗？");
  await a.locator(".mail-icon b").waitFor();
  await click(a, "发给同学");
  await a
    .locator(".contact-line")
    .filter({ hasText: "阿树" + key })
    .first()
    .click();
  await a.locator(".mail-bubble").filter({ hasText: "一起拍照" }).waitFor();
  await send(a, "好呀，图书馆见。");
  await b.locator(".mail-bubble").filter({ hasText: "图书馆见" }).waitFor();
  await send(b, "周四下午三点。");
  await a.locator(".mail-bubble").filter({ hasText: "周四下午" }).waitFor();
  await shot(b, "night-chat");
  assert.equal(await a.locator(".mail-bubble").count(), 3);
  await b.context().setOffline(true);
  try {
    await send(a, "带上相机和两卷胶片。");
    await a.locator(".mail-bubble").filter({ hasText: "两卷胶片" }).waitFor();
  } finally {
    await b.context().setOffline(false);
  }
  await b.locator(".mail-bubble").filter({ hasText: "两卷胶片" }).waitFor({ timeout: 14000 });
  assert.equal(await b.locator(".mail-bubble").count(), 4);
  await b.locator(".mail-bubble p button").click();
  await click(b, "转发到论坛");
  await click(b, "发布帖子");
  await b.locator(".discussion .source").filter({ hasText: "原帖 ·" }).waitFor();
  await b.locator(".discussion .source").click();
  await b.locator(".illustrated .negative").waitFor();
  await click(b, "关闭讨论");
  await click(a, "关闭社交窗口");
  await click(a, "关闭讨论");
  await click(a, "我的主页");
  await click(a, "1 粉丝");
  await a
    .locator(".contact-line")
    .filter({ hasText: "阿树" + key })
    .waitFor();
  await click(a, "在售闲置");
  await click(a, "发商品");
  await a.locator("dialog[open] .stack").waitFor();
  await a.keyboard.press("Escape");
  await b.locator("#market .photo").first().click();
  const comment = "可以在北门面交吗？" + key;
  await b.locator(".notices form").waitFor();
  const created = b.waitForResponse((r) => r.url().endsWith("/comments") && r.request().method() === "POST");
  const note = b.getByLabel("商品留言", { exact: true });
  await note.fill(comment);
  await note.press("ArrowLeft");
  assert.equal(await note.inputValue(), comment);
  await click(b, "发送留言");
  const endpoint = (await created).url().split("/api/")[1];
  cleanup.push(async () => {
    for (const c of await call(endpoint))
      if (c.content === comment) await call(endpoint + "/" + c.id, "DELETE", undefined, second.login);
  });
  const saved = b.locator(".comment").filter({ hasText: comment });
  await saved.waitFor();
  await b.waitForFunction(
    () =>
      document.querySelector(".comment")?.getBoundingClientRect().bottom <=
      document.querySelector(".purchase")?.getBoundingClientRect().bottom - 58,
  );
  await shot(b, "night-product");
  await b.locator(".comment").filter({ hasText: comment }).getByText("删除留言").click();
  await b.locator(".comment").filter({ hasText: comment }).waitFor({ state: "hidden" });
  await click(b, "私信卖家");
  await b.getByLabel("私信内容").waitFor();
  await click(b, "返回会话列表");
  await b.getByLabel("搜索同学").fill(name);
  await click(b, "查找同学");
  await b.locator(".contact-line").filter({ hasText: name }).click();
  await b.locator(".mail-bubble").filter({ hasText: "周四下午" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Desktop + mobile: avatar, follow, publishing, photos, live feed, bidirectional chat, forwarding, contacts and product comments passed",
  );
} catch (e) {
  console.error(errors.slice(0, 5));
  if (a) await shot(a, "debug-a");
  if (b) await shot(b, "debug-b");
  throw e;
} finally {
  for (const fn of cleanup.reverse()) await fn().catch((e) => console.error(e.message));
  await browser.close();
}
