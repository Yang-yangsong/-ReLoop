import { check } from "./core.mjs";
export async function verifyHuman(env, req, token, action) {
  check(typeof token === "string" && token.length > 0 && token.length <= 2048, 400, "请先完成人机验证");
  check(env.TURNSTILE_SECRET, 503, "人机验证服务暂不可用");
  const payload = new FormData();
  payload.set("secret", env.TURNSTILE_SECRET);
  payload.set("response", token);
  const ip = req.headers.get("CF-Connecting-IP");
  if (ip) payload.set("remoteip", ip);
  const result = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: payload,
    signal: AbortSignal.timeout(6000),
  })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  check(result, 503, "验证服务暂不可用，请稍后重试");
  const validHosts =
    action === "campus" ? ["localhost", "127.0.0.1"] : ["syy.loc.cc", "syy-taketwo.pages.dev"];
  check(
    result.success === true && result.action === action && validHosts.includes(result.hostname),
    400,
    "人机验证未通过或已过期，请重试",
  );
}
