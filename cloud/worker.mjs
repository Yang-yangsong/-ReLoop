import { community } from "./community.mjs";
import { email } from "./email.mjs";
import { deliver } from "./smtp.mjs";
import { context } from "./core.mjs";
import { users } from "./users.mjs";
import { products } from "./products.mjs";
import { forum } from "./forum.mjs";
import { orders } from "./orders.mjs";

const handlers = {
  userssyy: users,
  productssyy: products,
  categoriessyy: products,
  forumsyy: forum,
  orderssyy: orders,
};
async function dispatch(c, env) {
  // Avoid holding a database connection while the browser waits for the next cursor.
  if ((c.route === "GET watch" || c.route === "GET inbox/watch") && c.q.after !== undefined) {
    if (c.route === "GET inbox/watch") c.auth();
    await new Promise((resolve) => setTimeout(resolve, 1400));
  }
  if (c.route === "GET admin/logs")
    return c.all(
      "SELECT id,actor,target,action,detail,createdAt FROM logs WHERE source=? AND id<? ORDER BY id DESC LIMIT 25",
      c.service,
      c.before,
    );
  if (c.service === "userssyy") {
    if (c.route === "POST register" || c.path === "email" || c.path.startsWith("email/"))
      return email(c, env, deliver);
    if (c.path.startsWith("admin/") || ["highlights", "notices", "notices/read"].includes(c.path))
      return community(c);
  }
  return handlers[c.service](c);
}
export default {
  async fetch(req, env) {
    if (!new URL(req.url).pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    const requestId = crypto.randomUUID();
    const json = (code, message, data = null) =>
      Response.json(
        { code, message, data },
        {
          status: code,
          headers: {
            "X-Request-ID": requestId,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        },
      );
    try {
      const result = await dispatch(await context(req, env.DB), env);
      return result instanceof Response ? result : json(200, "成功", result);
    } catch (e) {
      if (e.status >= 400 && e.status < 500) return json(e.status, e.message);
      console.error("Request failed", requestId, e.name);
      return json(500, "请求未完成，请稍后再试");
    }
  },
};
