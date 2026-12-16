import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const cloud = process.argv.includes("--local-d1");
const origin = cloud ? "http://127.0.0.1:8793" : "http://127.0.0.1:8090";
const secrets = cloud
  ? { admin: readFileSync(".runtime/cloud/local-admin.txt", "utf8") }
  : JSON.parse(readFileSync(".runtime/secrets.json", "utf8"));
let count = 0;
async function call(path, method = "GET", token = "", body, expected = 200, key = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  if (key) headers["Idempotency-Key"] = key;
  const res = await fetch(origin + path, { method, headers, body: JSON.stringify(body) });
  const raw = await res.text();
  const status = res.status;
  if (expected !== null)
    assert.equal(
      status,
      expected,
      method + " " + path + " " + status + " " + (status >= 400 ? raw.slice(0, 150) : ""),
    );
  count++;
  const data = raw && res.headers.get("content-type")?.includes("json") ? JSON.parse(raw) : {};
  if (expected === null) return { status, data: data.data, key };
  if (path.startsWith("/api/") && status === 200) assert.ok(res.headers.get("x-request-id"));
  return data.data ?? data;
}
const U = "/api/userssyy",
  P = "/api/productssyy",
  O = "/api/orderssyy";
const login = (body) => call(U + "/login", "POST", "", body);
const admin = (await login({ username: "admin", password: secrets.admin })).token;
async function account() {
  const payload = { username: "test_" + randomUUID().slice(0, 8), password: randomUUID() };
  await call(U + "/register", "POST", "", payload);
  await call(U + "/register", "POST", "", payload, 409);
  await call(U + "/login", "POST", "", { ...payload, password: randomUUID() }, 401);
  const auth = await login(payload);
  assert(!JSON.stringify(auth.user).includes("password"));
  return auth;
}
const seller = await account(),
  buyer = await account(),
  other = await account();
const item = {
  name: "联调商品" + randomUUID().slice(0, 6),
  description: "交易一致性验证",
  price: 29.95,
  categoryId: 2,
  quality: "九成新",
  image: "books",
  location: "图书馆",
};
await call(P, "POST", "", item, 401);
await call(P, "POST", seller.token, { ...item, price: -1 }, 400);
const p = await call(P, "POST", seller.token, item);
assert.equal(p.status, "PENDING");
const path = P + "/" + p.id;
await call(path + "/audit", "PUT", buyer.token, { approved: true }, 403);
await call(path + "/audit", "PUT", admin, { approved: true });
assert.equal((await call(path)).status, "ON_SALE");
const buy = { productId: p.id };
await call(O, "POST", seller.token, buy, 403);
await call(O, "POST", buyer.token, { ...buy, price: 0.01 }, 400);
const status = (enabled) => call(U + "/" + other.user.id + "/status", "PUT", admin, { enabled });
await status(false);
await call(O, "POST", other.token, buy, 403);
await call(P, "POST", other.token, item, 403);
await status(true);
const attempts = await Promise.all(
  Array.from({ length: 12 }, (_, i) =>
    call(O, "POST", i % 2 ? buyer.token : other.token, buy, null, randomUUID()),
  ),
);
console.log("Concurrent responses", attempts.map((r) => r.status).join(","));
assert.equal(attempts.filter((r) => r.status === 200).length, 1);
assert.equal(attempts.filter((r) => r.status === 409).length, 11);
const winner = attempts.find((r) => r.status === 200);
const token = winner.data.buyerId === buyer.user.id ? buyer.token : other.token;
assert.equal(winner.data.price, item.price);
assert.equal((await call(O, "POST", token, buy, 200, winner.key)).id, winner.data.id);
assert.equal((await call(path)).status, "LOCKED");
await call(O + "/" + winner.data.id + "/cancel", "PUT", token);
assert.equal((await call(path)).status, "ON_SALE");
const next = await call(O, "POST", buyer.token, buy);
await call(O + "/" + winner.data.id + "/cancel", "PUT", token, undefined, 409);
assert.equal((await call(path)).status, "LOCKED");
await call(O + "/" + next.id + "/confirm", "PUT", seller.token, undefined, 403);
await call(O + "/" + next.id + "/confirm", "PUT", buyer.token);
await call(O + "/" + next.id + "/confirm", "PUT", buyer.token, undefined, 409);
assert.equal((await call(path)).status, "SOLD");
assert.equal((await call(O + "/" + next.id, "GET", seller.token)).status, "COMPLETED");
if (!cloud) await call("/internal/productssyy/locks/" + next.id, "GET", "", undefined, 404);
for (const m of cloud ? [] : ["user", "order", "product"]) {
  const doc = await call("/docs/" + m);
  const paths = Object.keys(doc.paths);
  assert(paths.length > 0 && paths.every((p) => /^\/api\/[a-z]+syy(\/|$)/.test(p)));
  console.log(m, paths.length, "public paths");
}
console.log(count, "HTTP requests passed");
