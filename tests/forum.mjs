import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = process.argv[2] || "http://127.0.0.1:8090/api/";
assert.equal(new URL(base).hostname, "127.0.0.1");
async function call(url, method = "GET", body, token = "", status = 200) {
  const response = await fetch(base + url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  assert.equal(response.status, status, url + " returned " + response.status + " " + result.message);
  return result.data;
}
async function createUser() {
  const body = {
    username: "forum_" + randomUUID().slice(0, 8),
    password: randomUUID(),
    nickname: "测试同学",
  };
  await call("userssyy/register", "POST", body);
  return (await call("userssyy/login", "POST", body)).token;
}
const board = "forumsyy";
const [a, b] = await Promise.all([createUser(), createUser()]);
const [product] = await call("productssyy");
const body = {
  topic: "问答",
  title: "接口测试 " + randomUUID().slice(0, 8),
  content: "交易地点在哪里？",
  productId: product.id,
};
await call(board, "POST", body, "", 401);
await call(board, "POST", { ...body, authorId: 3 }, a, 400);
const post = await call(board, "POST", body, a);
const url = board + "/" + post.id;
try {
  assert.equal(post.author, "测试同学");
  assert.equal((await call(url)).productId, product.id);
  await call(url, "DELETE", undefined, b, 403);
  await call(url + "/replies", "POST", { content: "图书馆见" }, b);
  const [reply] = await call(url + "/replies");
  assert.equal(reply.content, "图书馆见");
  for (let i = 0; i < 3; i++) await call(url + "/like", "PUT", { liked: true }, a);
  assert.equal((await call(url)).likes, 1);
  assert.equal((await call(url, "GET", undefined, b)).liked, false);
  assert.equal((await call(url, "GET", undefined, a)).liked, true);
  await call(url + "/replies/" + reply.id, "DELETE", undefined, a, 403);
  await call(url + "/replies/" + reply.id, "DELETE", undefined, b);
  assert.equal((await call(url)).replies, 0);
} finally {
  await call(url, "DELETE", undefined, a);
}
await call(url, "GET", undefined, "", 404);
console.log(
  "Forum: public reading, authenticated posting, author identity, product links, comments, idempotent likes, deletion and ownership verified",
);
