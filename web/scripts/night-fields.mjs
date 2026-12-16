import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const base = process.argv[2] || "http://127.0.0.1:8793/";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));

// 只测本机的界面，浏览器内模拟用户、商品和帖子，不发邮件、不写数据库。
const person = {
  id: 31,
  nickname: "阿晴",
  username: "campus31",
  role: "USER",
  bio: "",
  follows: 0,
  fans: 0,
  revision: 0,
};
const product = {
  id: 1,
  name: "胶卷",
  image: "camera",
  location: "图书馆",
  price: 39,
  quality: "全新",
  categoryId: 1,
  status: "ON_SALE",
  sellerId: 32,
};
const post = {
  id: 2,
  title: "校园摄影",
  topic: "分享",
  author: "阿乐",
  authorId: 32,
  content: "一起去拍照",
  createdAt: "2026-01-01T08:00:00",
  replies: 0,
  likes: 0,
};
const data = {
  "userssyy/login": { user: person, token: "fixture" },
  "userssyy/email": { email: "" },
  "userssyy/profiles/31": person,
  "userssyy/profiles/32": { ...person, id: 32, nickname: "阿乐" },
  "userssyy/highlights": { goods: [], posts: [] },
  categoriessyy: [{ id: 1, name: "影像" }],
  "productssyy/showcase": [product],
  "productssyy/page": { total: 1, items: [product] },
  "productssyy/1": product,
  "forumsyy/page": { total: 1, items: [post] },
  "forumsyy/2": post,
};
function contrast(el) {
  const rgb = (s) => s.match(/[\d.]+/g).map(Number);
  const luminance = (s) =>
    rgb(s)
      .slice(0, 3)
      .map((n) => n / 255)
      .reduce(
        (total, c, i) =>
          total + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
        0,
      );
  const style = getComputedStyle(el);
  let bg = el;
  while (bg && rgb(getComputedStyle(bg).backgroundColor)[3] === 0) bg = bg.parentElement;
  const paper = luminance(getComputedStyle(bg).backgroundColor);
  const ratio = (color) => {
    const text = luminance(color);
    return (Math.max(paper, text) + 0.05) / (Math.min(paper, text) + 0.05);
  };
  const hint = getComputedStyle(el, "::placeholder");
  return [
    ratio(style.webkitTextFillColor || style.color),
    ...(el.placeholder ? [ratio(hint.webkitTextFillColor || hint.color) * Number(hint.opacity)] : []),
  ];
}
const browser = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
try {
  await Promise.all(
    [390, 1366, 320].map(async (width) => {
      const p = await browser.newPage({
        viewport: { width, height: 844 },
        hasTouch: width <= 720,
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(6000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/api/**", (route) => {
        const key = new URL(route.request().url()).pathname.split("/api/").pop();
        return route.fulfill({ json: { code: 200, data: data[key] ?? (key.endsWith("/watch") ? 0 : []) } });
      });
      await p.route("https://challenges.cloudflare.com/**", (r) => r.abort());
      await p.addInitScript(() => localStorage.setItem("take-two-theme", "night"));
      const at = (s) => p.locator(s).first();
      const click = (s) => at(s).click();
      const close = async () => {
        await p.keyboard.press("Escape");
        await p.waitForTimeout(120);
      };
      const snap = async (name) => {
        if (process.env.TAKE_TWO_SHOTS) {
          await p.waitForTimeout(310);
          await p.screenshot({ path: process.env.TAKE_TWO_SHOTS + "/" + name + width + ".png" });
        }
      };
      const ratios = [];
      async function check(selector) {
        const elements = p.locator(selector);
        await elements.first().waitFor();
        for (const field of await elements.all()) {
          const values = await field.evaluate(contrast);
          ratios.push(...values);
          assert.ok(Math.min(...values) >= 4.5, selector + " " + width + " " + values);
        }
      }
      async function type(selector, text = "夜间输入 ABC 123") {
        await check(selector);
        await at(selector).hover();
        await check(selector);
        await at(selector).fill(text);
        await check(selector);
      }
      const me = width > 720 ? ".top .me" : ".bottom button:last-child";
      await p.goto(base + "#market");
      await at("html.night").waitFor();
      await type(".search input");
      await click(me);
      await check(".pass h3,.pass label,.pass .switch,.mail-links button");
      await type("#pass-name", "campus31");
      await type("#pass-secret", "example123");
      const cloud = !!(await p.locator(".mail-links").count());
      if (cloud)
        for (const mode of ["first", "last"]) {
          await click(".mail-links button:" + mode + "-child");
          await type(".mail-pass input[type=email]", "campus@example.com");
          await check(".mail-pass h3,.mail-pass label,.mail-pass small,.mail-pass .back");
          await click(".mail-pass .back:last-child");
        }
      await click(".pass .switch");
      await type(".mail-pass input[autocomplete=username]", "campus31");
      await type(".mail-pass input[type=email]", "campus@example.com");
      await check(".mail-pass h3,.mail-pass label,.mail-pass small,.mail-pass .back,.mail-pass .submit");
      await snap("signup");
      await click(".mail-pass .back:last-child");
      await at("#pass-name").fill("campus31");
      await at("#pass-secret").fill("example123");
      await click(".pass .admit");
      await at(".mail-icon").waitFor();
      if (width <= 720) {
        await click('[aria-label="关闭社交窗口"]');
      }
      await click(width > 720 ? ".publish" : ".bottom .add");
      await type(".stack input[placeholder^=例如]", "摄影课胶卷");
      await type(".stack input[type=number]", "45");
      await type(".stack input[placeholder=图书馆南门]", "图书馆南门");
      await type(".stack textarea", "未拆封，适合校园摄影课。");
      await at(".stack textarea").scrollIntoViewIfNeeded();
      await check(".stack select,.stack label");
      await snap("sell");
      await close();
      await click("#market .photo");
      await type(".notices input", "可以明天面交吗？");
      await snap("comment");
      await click(".notices .contact");
      await type(".compose textarea", "可以的，下午三点图书馆见。");
      await snap("chat");
      await click('[aria-label="返回会话列表"]');
      await type(".lookup input");
      await click('[aria-label="关闭社交窗口"]');
      if (await p.locator(".item-dialog[open]").count()) await close();
      await type(".post-search input");
      await click("#forum .bulletin button");
      await type(".discussion .stack input:not([hidden])", "校园摄影");
      await type(".discussion textarea", "这周末有人一起拍照吗？");
      await check(".discussion .stack select,.discussion .stack label");
      await snap("post");
      await close();
      await click(".thread .title");
      await type(".discussion .row input", "我想参加！");
      await snap("reply");
      await click(".discussion .flag-btn");
      await type(".flag-modal[open] textarea");
      await close();
      await close();
      await click(me);
      await p.getByText("编辑资料", { exact: true }).click();
      await type(".profile-edit input[aria-label=主页昵称]", "阿晴");
      await type(".profile-edit textarea");
      await click(".edit-head button");
      await p.getByText("账户管理", { exact: true }).click();
      await type("input[aria-label=昵称]", "阿晴");
      if (cloud) {
        await click(".account-mail summary");
        await type(".account-mail input[type=email]", "campus@example.com");
        await type(".account-mail input[type=password]", "example123");
        await snap("bind");
      }
      await p.goto(base + "#admin");
      await type(".access input[autocomplete=username]", "campus31");
      await type(".access input[type=password]", "example123");
      await check(".access label,.access h2");
      assert.deepEqual(errors, []);
      console.log(width, ratios.length, "contrast checks, minimum", Math.min(...ratios).toFixed(2));
      await p.close();
    }),
  );
} finally {
  await browser.close();
}
