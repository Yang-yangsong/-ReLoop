import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
const base = process.argv[2] || "http://127.0.0.1:5173/";
assert.equal(new URL(base).hostname, "127.0.0.1");
const secret = JSON.parse(readFileSync("../.runtime/secrets.json", "utf8")).admin;
const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
const errors = [];
const key = randomUUID().slice(0, 8);
const P = "productssyy",
  U = "userssyy",
  F = "forumsyy";
async function api(path, login, method = "GET", body) {
  const r = await fetch(base + "api/" + path, {
    method,
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...(login ? { Authorization: "Bearer " + login.token } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = await r.json();
  assert.equal(r.status, 200, path + " " + json.message);
  return json.data;
}
const title = "校刊合订本 " + key;
async function account(prefix) {
  const data = { username: prefix + key, password: randomUUID(), nickname: "测试同学" };
  await api(U + "/register", null, "POST", data);
  return api(U + "/login", null, "POST", data);
}
const at = (p, name) => p.getByRole("button", { name, exact: true });
const shot = (p, name) => p.screenshot({ path: "../.runtime/desk-" + name + ".png" });
async function visit(width) {
  const p = await browser.newPage({
    viewport: { width, height: width > 720 ? 920 : 844 },
    hasTouch: width < 720,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(6500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  return p;
}
let a, b, product, post, seller;
try {
  seller = await account("editor_");
  const reporter = await account("reader_");
  const draft = {
    name: title,
    description: "本机图书审核回归，不对外出售",
    categoryId: 2,
    price: 26,
    image: "books",
    quality: "九成新",
    location: "图书馆",
  };
  product = await api(P, seller, "POST", draft);
  post = await api(F, seller, "POST", { title, topic: "分享", content: "后台举报功能核查" });
  b = await visit(390);
  await b.addInitScript((data) => sessionStorage.setItem("reloop", JSON.stringify(data)), reporter);
  await b.goto(base + "#forum");
  await b.locator(".thread .title").filter({ hasText: key }).click();
  await at(b, "举报").click();
  await b.locator(".flag-modal textarea").fill("本机测试，核对内容 " + key);
  await at(b, "提交举报").click();
  await at(b, "已举报").waitFor();
  a = await visit(1400);
  await a.goto(base + "#admin");
  await a.locator(".access form").waitFor();
  await shot(a, "access");
  await a.locator(".access input[type=password]").fill(secret);
  await at(a, "进入管理台").click();
  await a.locator(".trade-chart").waitFor();
  await a.locator(".desk-row").filter({ hasText: key }).waitFor();
  await shot(a, "overview");
  const nav = (name) => a.locator("aside nav button").filter({ hasText: name }).click();
  const find = async (s) => {
    await a.getByLabel("搜索后台").fill(s);
    await at(a, "查询").click();
  };
  const row = a.locator(".desk-row").filter({ hasText: key });
  const confirm = async (name, reason) => {
    await a.locator(".review-sheet textarea").fill(reason);
    await at(a, "确认" + name).click();
    await a.locator(".review-card[open]").waitFor({ state: "hidden" });
  };
  await nav("商品审核");
  await at(a, "在售").click();
  await at(a, "下一页").click();
  await at(a, "上一页").click();
  await at(a, "待审核").click();
  await find(key);
  await row.locator(".lead").click();
  await a.locator(".review-photo").waitFor();
  await shot(a, "product");
  await at(a.locator(".review-sheet"), "驳回").click();
  await confirm("驳回商品", "请补全教材版本");
  assert.ok(
    (await api(P + "/reviews/mine", seller)).some(
      (n) => n.target === product.id && n.detail === "请补全教材版本",
    ),
  );
  await api(P + "/" + product.id, seller, "PUT", draft);
  await at(a, "刷新后台").click();
  await at(row, "通过上架").click();
  await row.waitFor({ state: "hidden" });
  await nav("用户管理");
  await find("reader_" + key);
  await at(row, "停用").click();
  await confirm("停用账号", "联调测试");
  await at(row, "启用").click();
  await confirm("启用账号", "联调结束");
  await nav("帖子管理");
  await find(key);
  await at(row, "查看全文").click();
  await at(a, "关闭核查").click();
  await nav("举报处理");
  await find(key);
  await at(row, "核查").click();
  await a.locator(".review-sheet h2").waitFor();
  await shot(a, "report");
  await at(a, "判定不成立").click();
  await confirm("判定不成立", "原帖与描述一致");
  await nav("帖子管理");
  await find(key);
  await at(row, "删除").click();
  await confirm("删除帖子", "测试结束，撤回测试内容");
  post = null;
  await nav("交易统计");
  await a.locator(".trade-chart").waitFor();
  await nav("操作日志");
  await a.locator(".log-entry").filter({ hasText: "测试结束，撤回测试内容" }).first().waitFor();
  await nav("运营总览");
  await a.locator(".trade-chart").waitFor();
  await at(a, "切换主题").click();
  for (const width of [390, 320, 768, 1024]) {
    await a.setViewportSize({ width, height: 844 });
    await a.waitForTimeout(150);
    const check = async () =>
      assert.ok(
        await a.evaluate(
          () =>
            document.body.scrollWidth === innerWidth &&
            document.querySelector(".console-main").scrollWidth <=
              document.querySelector(".console-main").clientWidth + 1,
        ),
        "overflow " + width,
      );
    await check();
    if (width === 390) await shot(a, "night");
    for (const name of ["商品审核", "用户管理", "帖子管理", "举报处理", "交易统计", "操作日志", "运营总览"]) {
      await nav(name);
      await a.locator(".waiting").waitFor({ state: "hidden" });
      await check();
    }
  }
  await at(a, "退出登录").click();
  await a.locator(".access form").waitFor();
  await at(a, "返回市集").click();
  await a.locator("#market article").first().waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Admin login, seller feedback, reapproval, user controls, post reporting, decision, logs, dashboards and widths passed",
  );
} catch (e) {
  if (a) await shot(a, "debug");
  if (b) await shot(b, "debug-mobile");
  console.error(errors.slice(0, 4));
  throw e;
} finally {
  if (product) await api(P + "/" + product.id, seller, "DELETE");
  if (post) await api(F + "/" + post.id, seller, "DELETE");
  await browser.close();
}
