import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:8793/api/";
async function call(path, token, method = "GET", body, status = 200) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(body),
  });
  const { message, data } = await res.json();
  assert.equal(res.status, status, path + ": " + message);
  return data;
}
const U = "userssyy/",
  A = U + "admin/",
  P = "productssyy",
  F = "forumsyy";
const login = (a) => call(U + "login", null, "POST", a);
const admin = (
  await login({ username: "admin", password: readFileSync(".runtime/cloud/local-admin.txt", "utf8") })
).token;
const account = { username: "qa_" + crypto.randomUUID().slice(0, 8), password: crypto.randomUUID() };
await call(U + "register", null, "POST", account);
const { user, token } = await login(account);
const b = { user: user.id, hours: 1, reason: "社区回归测试" };
for (const endpoint of ["file?user=" + user.id + "&tab=goods", "comments", "bulletins", "summary", "search"])
  await call(A + endpoint, token, "GET", undefined, 403);
const [u] = await call(A + "search?state=TODAY&q=" + account.username, admin);
assert.ok(u.createdAt && u.member);
const s = await call(A + "summary", admin);
assert.ok(s.days.length === 7 && s.days.at(-1).active && s.today && s.hot.length);
for (const tab of ["goods", "posts", "orders", "fans", "follows", "notes", "history"])
  assert.ok(Array.isArray(await call(A + "file?user=" + user.id + "&tab=" + tab, admin)));
const rule = (action) => call(A + "rules", admin, "PUT", { ...b, action });
await rule("WARN");
await rule("MUTE");
await call(P + "/2/comments", token, "POST", { content: "test" }, 403);
await rule("RESTORE");
const comment = await call(P + "/2/comments", token, "POST", { content: account.username });
const [e] = await call(A + "comments?q=" + account.username, admin);
assert.equal(e.id, comment.id);
await call(P + "/2/comments/" + e.id, admin, "DELETE", { reason: "测试结束" });
await call(A + "bulletins", admin, "POST", { title: "测试公告", content: account.username });
const [news] = await call(A + "bulletins?q=" + account.username, admin);
assert.ok((await call(U + "notices", token)).some((row) => row.id === news.id));
await call(A + "bulletins?id=" + news.id, admin, "DELETE", { reason: "回归测试" });
for (const [kind, target] of [
  ["PIN", 1],
  ["FEATURE", 2],
  ["RECOMMEND", 1],
]) {
  for (const on of [true, false]) {
    await call(A + "pick", admin, "PUT", { kind, target, on });
    const shelf = await call(U + "highlights");
    assert.equal(
      shelf[kind === "RECOMMEND" ? "goods" : "posts"].some((x) => x.id === target),
      on,
    );
  }
}
await rule("BAN");
await call(U + "inbox", token, "GET", undefined, 401);
await rule("RESTORE");
assert.ok((await login(account)).token);
console.log(
  "Registration, analytics, dossier, permissions, comments, alerts, moderation and featured content passed",
);
