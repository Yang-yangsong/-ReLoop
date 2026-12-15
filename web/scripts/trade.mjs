import { chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
const users = [];
const credentials = JSON.parse(readFileSync("../.runtime/secrets.json", "utf8"));
const name = "校园练习册 " + randomUUID().slice(0, 6);
const button = (page, title) => page.getByRole("button", { name: title, exact: true });
const modal = (page) => page.locator("dialog[open]");
const errors = [];
async function visit(mobile = false, admin = false) {
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 },
    hasTouch: mobile,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (err) => errors.push(err.message));
  users.push(p);
  const base = process.argv[2] || "http://127.0.0.1:5173/";
  assert.equal(new URL(base).hostname, "127.0.0.1");
  await p.goto(base);
  await p.locator("article").first().waitFor();
  if (mobile) await button(p, "我的").click();
  else await button(p, "登录").click();
  if (!admin) await button(p, "没有账号？去注册").click();
  await p.locator("input[autocomplete=username]").fill(admin ? "admin" : "ui_" + randomUUID().slice(0, 8));
  await p.locator("input[type=password]").fill(admin ? credentials.admin : randomUUID());
  await button(modal(p), admin ? "登录" : "注册并登录").click();
  if (admin) await p.getByText("市集管理", { exact: true }).waitFor();
  else if (mobile) await button(modal(p), "关闭社交窗口").click();
  else await modal(p).waitFor({ state: "hidden" });
  return p;
}
try {
  const seller = await visit(true);
  await button(seller, "发布").click();
  await seller.locator("input[type=file]").setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: await seller.screenshot(),
  });
  await seller.getByText("更换照片").waitFor();
  await seller.getByPlaceholder("例如，自习用降噪耳机").fill(name);
  await seller.getByPlaceholder("0.00").fill("22.50");
  await seller.getByPlaceholder("图书馆南门").fill("图书馆");
  await seller.locator("textarea").fill("自测商品，仅用于联调");
  await button(seller, "提交审核").click();
  await modal(seller)
    .getByText(/待审核/)
    .waitFor();
  console.log("Seller: registered, uploaded PNG, published, pending");
  const admin = await visit(false, true);
  const line = admin.locator(".line").filter({ hasText: name });
  await button(line, "通过上架").click();
  await line.waitFor({ state: "hidden" });
  console.log("Admin: approved");
  const buyer = await visit(false);
  await buyer.locator("article").filter({ hasText: name }).locator(".photo").click();
  await button(buyer, "我想要").click();
  await button(buyer, "确认预订").click();
  await button(buyer, "查看订单").click();
  await modal(buyer).getByText("待交易", { exact: true }).waitFor();
  await button(buyer, "确认已收货").click();
  await modal(buyer).getByText("已完成", { exact: true }).waitFor();
  await button(modal(seller), "订单").click();
  await button(modal(seller), "我卖出的").click();
  await modal(seller).getByText("已完成", { exact: true }).waitFor();
  assert.equal(errors.length, 0, errors.join(" "));
  console.log("Buyer and seller: confirmed completion with no page errors");
} catch (error) {
  for (const [i, p] of users.entries()) {
    await p.screenshot({ path: "../.runtime/debug-" + i + ".png" });
    console.log(i, await p.locator(".error").allTextContents());
  }
  throw error;
} finally {
  await browser.close();
}
