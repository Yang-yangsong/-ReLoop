import { forumGif } from "./gif.mjs";

export function check(ok, status = 400, message = "请检查填写的内容") {
  if (!ok) throw Object.assign(new Error(message), { status });
  return ok;
}
export const found = (x) => check(x, 404, "没有找到这条记录");
export const permit = (x) => check(x, 403, "没有操作权限");
export const changed = (x) => check(x, 409, "状态已变更，请刷新后重试");
export const id = (n) => {
  check(Number.isSafeInteger(+n) && +n > 0);
  return +n;
};
export function str(v, max, required = true) {
  if (!required && v == null) return "";
  check(typeof v === "string" && v.length <= max && (!required || v.trim().length));
  return v.trim();
}
export function flag(v) {
  check(typeof v === "boolean");
  return Number(v);
}
const encode = (s) => new TextEncoder().encode(s);
const hex = (b) => Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, "0")).join("");
export const hash = async (s) => hex(await crypto.subtle.digest("SHA-256", encode(s)));
export async function derive(password, salt) {
  const key = await crypto.subtle.importKey("raw", encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: encode(salt), iterations: 100000, hash: "SHA-256" },
      key,
      256,
    ),
  );
}
export const now = "strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours')";
export async function context(req, db) {
  const url = new URL(req.url);
  const [, api, service, ...rest] = url.pathname.split("/");
  found(
    api === "api" && ["userssyy", "productssyy", "forumsyy", "orderssyy", "categoriessyy"].includes(service),
  );
  const path = rest.join("/");
  const q = Object.fromEntries(url.searchParams);
  const stmt = (sql, ...args) => (args.length ? db.prepare(sql).bind(...args) : db.prepare(sql));
  const one = (...args) => stmt(...args).first();
  const all = async (...args) => (await stmt(...args).all()).results;
  const run = async (...args) => (await stmt(...args).run()).meta.changes;
  let user = null;
  const token = req.headers.get("Authorization");
  if (token) {
    check(/^Bearer [a-f0-9]{64}$/.test(token), 401, "请重新登录");
    user = await one(
      "SELECT u.id,role,enabled,coalesce(r.bannedUntil,0)>unixepoch() banned,coalesce(r.mutedUntil,0)>unixepoch() muted FROM users u JOIN sessions s ON u.id=s.uid LEFT JOIN account_rules r ON r.uid=u.id WHERE s.digest=? AND expires>unixepoch()",
      await hash(token.slice(7)),
    );
    check(user, 401, "登录已过期，请重新登录");
    check(user.enabled && !user.banned, 401, "账号已停用，请联系管理员");
  }
  const uid = user?.id ?? 0;
  const admin = user?.role === "ADMIN";
  function auth(onlyAdmin = false) {
    check(uid, 401, "请先登录");
    if (onlyAdmin) permit(admin);
    return uid;
  }
  if (rest[0] === "admin") auth(true);
  const method = req.method;
  const upload = method === "POST" && (path === "images" || path === "profiles/me/avatar");
  const b = {};
  if (method !== "GET") {
    if (!(
      service === "userssyy" &&
      method === "POST" &&
      ["login", "register", "email/send", "email/verify"].includes(path)
    ))
      auth();
    if (
      user?.muted &&
      ((service === "forumsyy" && method === "POST") ||
        (service === "productssyy" && path.endsWith("/comments") && method === "POST") ||
        (service === "userssyy" && path.startsWith("inbox/") && method === "POST"))
    )
      check(false, 403, "当前处于禁言期，暂时无法发言");
    const size = Number(req.headers.get("content-length") || 0);
    check(size <= (upload ? (path === "images" ? 6 * 1024 * 1024 : 1550000) : 24000), 413, "提交内容过大");
    if (!upload && req.body && req.headers.get("content-length") !== "0") {
      check(req.headers.get("content-type")?.startsWith("application/json"));
      const value = await req.json().catch(() => null);
      check(value && typeof value === "object" && !Array.isArray(value));
      for (const k of Object.keys(value)) if (k !== "__proto__") b[k] = value[k];
    }
  }
  async function throttle(key, max, seconds) {
    const bucket = key + ":" + Math.floor(Date.now() / 1000 / seconds);
    const row = await one(
      "INSERT INTO limits VALUES(?,1,unixepoch()+?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits",
      bucket,
      seconds,
    );
    check(row.hits <= max, 429, "操作频繁，请稍后再试");
  }
  if (method !== "GET") {
    if (service === "userssyy" && ["login", "register", "email/send", "email/verify"].includes(path)) {
      const ip = await hash(req.headers.get("CF-Connecting-IP") || "local");
      await throttle(path + ip, path === "register" ? 20 : 50, 600);
      await db.batch([
        stmt("DELETE FROM sessions WHERE expires<=unixepoch()"),
        stmt("DELETE FROM limits WHERE expires<=unixepoch()"),
      ]);
    } else await throttle((upload ? "photo" : "write") + uid, upload ? 30 : 120, upload ? 3600 : 60);
  }
  async function logged(args, target, action, detail = "") {
    const log = stmt(
      "INSERT INTO logs(actor,target,action,detail,source) SELECT ?,?,?,?,? WHERE changes()>0",
      uid,
      target,
      action,
      detail,
      service,
    );
    const [result] = await db.batch([stmt(...args), log]);
    changed(result.meta.changes);
    return true;
  }
  const before = q.before ? id(q.before) : Number.MAX_SAFE_INTEGER;
  check(id(q.page || 1) <= 100000);
  const offset = (id(q.page || 1) - 1) * 12;
  const term = str(q.q, 100, false);
  const state = q.state || "";
  if (path === "admin/logs" && method === "GET") auth(true);
  return {
    throttle,
    req,
    db,
    service,
    path,
    method,
    route: method + " " + path,
    b,
    q,
    uid,
    admin,
    auth,
    one,
    all,
    run,
    stmt,
    logged,
    before,
    offset,
    term,
    state,
  };
}
export async function upload(c, avatar = false) {
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!avatar && file?.type === "image/gif") {
    check(file.size <= 5 * 1024 * 1024, 413, "GIF 不能超过 5 MB");
    const bytes = forumGif(new Uint8Array(await file.arrayBuffer()));
    const key = crypto.randomUUID() + ".gif";
    // Keep each row below the D1 2 MB limit. Only the base key can be attached to a post.
    const writes = [];
    for (let i = 0; i < bytes.length; i += gifPartSize) {
      const name = i ? key + "." + writes.length : key;
      writes.push(
        c.stmt(
          "INSERT INTO media(id,owner,jpeg) VALUES(?,?,?)",
          name,
          c.uid,
          bytes.slice(i, i + gifPartSize).buffer,
        ),
      );
    }
    await c.db.batch(writes);
    return key;
  }
  check(
    file?.type === "image/jpeg" && file.size > 16 && file.size <= 1500000,
    400,
    "请上传压缩后的 JPG 照片",
  );
  const blob = await file.arrayBuffer(),
    data = new Uint8Array(blob);
  check(data[0] === 255 && data[1] === 216 && data[2] === 255 && data.at(-2) === 255 && data.at(-1) === 217);
  const key = avatar ? "avatar-" + c.uid : crypto.randomUUID() + ".jpg";
  const batch = [
    c.stmt(
      "INSERT INTO media(id,owner,jpeg) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET jpeg=excluded.jpeg",
      key,
      c.uid,
      blob,
    ),
  ];
  if (avatar) batch.push(c.stmt("UPDATE users SET revision=revision+1 WHERE id=?", c.uid));
  await c.db.batch(batch);
  return key;
}
const gifPartSize = 1400000;
export async function photo(c, key) {
  const bytes = found(await c.stmt("SELECT jpeg FROM media WHERE id=?", key).first("jpeg"));
  const gif = key.endsWith(".gif");
  let data = new Uint8Array(bytes);
  if (gif && data.length === gifPartSize) {
    const parts = [data];
    for (let i = 1; i <= 3; i++) {
      const next = await c.stmt("SELECT jpeg FROM media WHERE id=?", key + "." + i).first("jpeg");
      if (!next) break;
      parts.push(new Uint8Array(next));
      if (next.length < gifPartSize) break;
    }
    data = new Uint8Array(await new Blob(parts).arrayBuffer());
  }
  if (gif && c.q.still === "1") data = forumGif(data, true);
  return new Response(data, {
    headers: {
      "Content-Type": gif ? "image/gif" : "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public,max-age=3600",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
export async function ownImage(c, key) {
  check(
    typeof key === "string" &&
      (/^[a-f0-9-]{36}\.jpg$/.test(key) || (c.service === "forumsyy" && /^[a-f0-9-]{36}\.gif$/.test(key))),
  );
  permit(await c.one("SELECT 1 FROM media WHERE id=? AND owner=?", key, c.uid));
}
