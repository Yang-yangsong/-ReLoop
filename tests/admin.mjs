import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = process.argv[2] || "http://127.0.0.1:8090/api/";
assert.equal(new URL(base).hostname, "127.0.0.1");
const U = "userssyy",
  P = "productssyy",
  O = "orderssyy",
  F = "forumsyy";
async function call(path, login, method = "GET", body, status = 200) {
  const response = await fetch(base + path, {
    method,
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...(login ? { Authorization: "Bearer " + login.token } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, status, path + " " + data.message);
  return data.data;
}
const secret = base === "http://127.0.0.1:8793/api/"
  ? readFileSync(".runtime/cloud/local-admin.txt", "utf8")
  : JSON.parse(readFileSync(".runtime/secrets.json", "utf8")).admin;
const admin = await call(U + "/login", null, "POST", { username: "admin", password: secret });
const key = randomUUID().slice(0, 8);
const account = { username: "qa_" + key, password: randomUUID(), nickname: "审核测试" };
await call(U + "/register", null, "POST", account);
const user = await call(U + "/login", null, "POST", account);
for (const path of [
  U + "/admin/search",
  U + "/admin/summary",
  U + "/admin/logs",
  P + "/admin/summary",
  P + "/admin/goods",
  P + "/admin/posts",
  P + "/admin/logs",
  P + "/admin/reports",
  O + "/admin/summary",
  O + "/admin/search",
]) {
  await call(path, user, "GET", undefined, 403);
  await call(path, admin);
}
const draft = {
  name: "审核联调 " + key,
  price: 20,
  description: "仅用于本机回归",
  image: "books",
  categoryId: 2,
  quality: "九成新",
  location: "教学楼",
};
const product = await call(P, user, "POST", draft);
const item = P + "/" + product.id;
try {
  await call(item + "/audit", user, "PUT", { approved: true }, 403);
  await call(item + "/audit", admin, "PUT", { approved: false, reason: "请补充说明" });
  assert.equal(
    (await call(P + "/reviews/mine", user)).find((n) => n.target === product.id).detail,
    "请补充说明",
  );
  await call(item, user, "PUT", draft);
  await call(item + "/audit", admin, "PUT", { approved: true });
  await call(item + "/audit", admin, "PUT", { approved: false }, 409);
  const report = { kind: "PRODUCT", target: product.id, reason: "测试举报 " + key };
  await call(P + "/reports", user, "POST", report, 400);
  await call(P + "/reports", admin, "POST", report);
  await call(P + "/reports", admin, "POST", report, 409);
  const [r] = await call(P + "/admin/reports?state=OPEN&q=" + key, admin);
  assert.equal(r.target, product.id);
  const decision = { state: "HANDLED", note: "已核实并下架" };
  await call(P + "/admin/reports/" + r.id, user, "PUT", decision, 403);
  await call(P + "/admin/" + product.id + "/withdraw", admin, "PUT", { reason: "商品信息不符" });
  await call(P + "/admin/reports/" + r.id, admin, "PUT", decision);
  await call(P + "/admin/reports/" + r.id, admin, "PUT", decision, 409);
  assert.ok(
    (await call(P + "/admin/logs", admin)).some((e) => e.action === "WITHDRAW" && e.target === product.id),
  );
} finally {
  await call(item, user, "DELETE");
}
const path = U + "/" + user.user.id + "/status";
await call(U + "/" + admin.user.id + "/status", admin, "PUT", { enabled: false }, 409);
await call(path, admin, "PUT", { enabled: false, reason: "测试" });
try {
  await call(U + "/login", null, "POST", account, 403);
} finally {
  await call(path, admin, "PUT", { enabled: true });
}
assert.ok(
  (await call(U + "/admin/logs", admin)).some((e) => e.target === user.user.id && e.action === "ENABLE"),
);
console.log(
  "Admin isolation, reports, user controls, review, resubmission, moderation and audit history passed",
);
