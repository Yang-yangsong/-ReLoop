import { chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 900 }, reducedMotion: "reduce" });
  p.setDefaultTimeout(7000);
  const err = [];
  p.on("pageerror", (e) => err.push(e.message));
  await p.goto(process.argv[2] || "http://127.0.0.1:5173/");
  await p.locator(".desk").getByText("校园论坛").click();
  await p.locator(".thread").first().waitFor();
  await p.getByText("发个帖子").click();
  await p.getByText("没有账号？去注册").click();
  await p.locator('input[autocomplete="username"]').fill("board_" + randomUUID().slice(0, 7));
  await p.locator("input[type=password]").fill(randomUUID());
  await p.getByText("注册并登录").click();
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  await p.getByText("发个帖子").click();
  const name = "前端测试" + randomUUID().slice(0, 8);
  await p.getByPlaceholder("想和同学聊什么？").fill(name);
  await p.getByPlaceholder("补充一下细节…").fill("发布、评论与撤回测试");
  await p.locator("#forum dialog select").last().selectOption({ index: 1 });
  await p.getByText("发布帖子").click();
  await p.locator("#forum .linked").waitFor();
  await p.getByPlaceholder("写下回复").fill("测试回复一条");
  await p.getByText("发送", { exact: true }).click();
  await p.getByText("测试回复一条", { exact: true }).waitFor();
  await p.getByText("删除帖子", { exact: true }).click();
  await p.getByText("确认删除帖子").click();
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  await p.locator(".thread").getByText(name, { exact: true }).waitFor({ state: "hidden" });
  assert.deepEqual(err, []);
  console.log("Forum UI publication, product attachment, comment and removal passed");
} finally {
  await b.close();
}
