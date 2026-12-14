import { chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";

// Check rendered text and placeholders. Photographs and gradient backdrops also get a visual pass.
function inspect(iconSelector) {
  const issues = [];
  let count = 0,
    min = 100;
  const color = (css) => css.match(/[\d.]+/g).map(Number);
  function light(rgb) {
    const [r, g, b] = rgb
      .slice(0, 3)
      .map((n) => n / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function blend(top, base, alpha = 1) {
    return base.slice(0, 3).map((v, i) => v + (top[i] - v) * alpha * (top[3] ?? 1));
  }
  const root = document.querySelector("dialog[open]") || document.body;
  for (const el of root.querySelectorAll(iconSelector || "*")) {
    const label = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const placeholder = el.matches(":placeholder-shown");
    if (
      !(iconSelector || label || placeholder || el.matches("input,select,textarea")) ||
      !el.getClientRects().length ||
      el.closest(".roll-track,.titles [aria-hidden=true],.art,.imprint,[disabled]")
    )
      continue;
    let bg = [255, 255, 255];
    const chain = [];
    for (let node = el; node; node = node.parentElement) chain.unshift(getComputedStyle(node));
    for (const s of chain) bg = blend(color(s.backgroundColor), bg);
    const computed = getComputedStyle(el, placeholder ? "::placeholder" : null);
    const fg = blend(color(iconSelector ? computed.stroke : computed.color), bg, Number(computed.opacity));
    const [low, high] = [light(bg), light(fg)].sort((a, b) => a - b);
    const ratio = (high + 0.05) / (low + 0.05);
    const large = parseFloat(computed.fontSize) >= (+computed.fontWeight >= 700 ? 18.67 : 24);
    if (ratio < (iconSelector || large ? 3 : 4.5))
      issues.push([
        el.tagName,
        el.getAttribute("class"),
        el.placeholder || el.textContent.slice(0, 22),
        ratio.toFixed(2),
      ]);
    count++;
    min = Math.min(min, ratio);
  }
  return { issues, count, min };
}
const b = await chromium.launch({ channel: "msedge", args: ["--disable-webgl"] });
try {
  for (const width of [1440, 390]) {
    const p = await b.newPage({ viewport: { width, height: 884 }, reducedMotion: "reduce" });
    p.setDefaultTimeout(6000);
    await p.goto("http://127.0.0.1:5173/#film");
    await p.locator(".frame.film .instrument.live").waitFor();
    await p.locator(".dissect").click();
    async function checkControls(theme) {
      for (const group of [".pager", ".roll .transport"]) {
        const buttons = p.locator(group + " button");
        const count = await buttons.count();
        if (count !== (group === ".pager" ? 2 : 3)) throw Error("Missing " + group);
        for (const mode of ["hover", "focus-visible"]) {
          await p.mouse.move(0, 0);
          for (let i = 0; i < count; i++) {
            const button = buttons.nth(i);
            if (mode === "hover") await button.hover();
            else if (!i) {
              await buttons.nth(1).focus();
              await p.keyboard.press("Shift+Tab");
            } else await p.keyboard.press("Tab");
            const selector = group + " button:" + mode + " svg";
            await button.locator("svg").waitFor();
            await p.waitForTimeout(240);
            const result = await p.evaluate(inspect, selector);
            if (result.count !== 1 || result.issues.length)
              throw Error([theme, group, i, mode, JSON.stringify(result)].join(" "));
            if (group === ".pager")
              await p
                .locator(group)
                .screenshot({ path: "../.runtime/pager-" + theme + "-" + mode + i + ".jpg", quality: 98 });
          }
        }
      }
      console.log(theme, "pager and reel hover + keyboard passed");
    }
    if (width === 1440) await checkControls("day");
    await p.locator(".theme-key").click();
    if (width === 1440) await checkControls("night");
    await p.goto("http://127.0.0.1:5173/#camera");
    await p.locator(".frame.camera .instrument.live").waitFor();
    await p.locator(".thread").first().waitFor();
    const issues = [];
    let total = 0;
    async function check(state) {
      await p.waitForTimeout(150);
      const { count, issues: bad } = await p.evaluate(inspect);
      total += count;
      if (bad.length) issues.push([state, bad]);
    }
    await p.locator(".sort-toggle").click();
    await check("市集及菜单");
    await p.keyboard.press("Escape");
    await check("普通状态");
    await p.locator(".photo").first().click();
    await check("商品");
    await p.getByText("我想要", { exact: true }).click();
    await check("登录");
    await p.getByText("没有账号？去注册").click();
    await check("注册");
    await p.keyboard.press("Escape");
    await p.locator(".thread .title").first().click();
    await check("帖子");
    await p.keyboard.press("Escape");
    await (width > 720 ? p.locator(".publish") : p.locator(".bottom .add")).click();
    await p.getByText("没有账号？去注册").click();
    await p.locator("input[autocomplete=username]").fill("dim_" + randomUUID().slice(0, 8));
    await p.locator("input[type=password]").fill(randomUUID());
    await p.getByText("注册并登录").click();
    await p.getByText("提交审核").waitFor();
    await check("发布商品");
    await p.keyboard.press("Escape");
    await p.getByText("发个帖子").click();
    await check("发帖");
    await p.keyboard.press("Escape");
    await (width > 720 ? p.locator(".me") : p.getByText("我的", { exact: true })).click();
    await p.getByText("保存昵称").waitFor();
    await check("个人中心");
    await p.keyboard.press("Escape");
    await (width > 720 ? p.locator(".desk") : p.locator(".bottom"))
      .getByText("订单", { exact: true })
      .click();
    await check("订单");
    console.log(width, total, "text samples", JSON.stringify(issues));
    if (issues.length) process.exitCode = 1;
    await p.close();
  }
} finally {
  await b.close();
}
