import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = process.argv[2] || "http://127.0.0.1:8090/api/";
assert.equal(new URL(base).hostname, "127.0.0.1");
const users = "userssyy/",
  profiles = users + "profiles/",
  inbox = users + "inbox",
  forum = "forumsyy",
  comments = "productssyy/4/comments";
async function call(path, login, method = "GET", body, expected = 200) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(login ? { Authorization: "Bearer " + login.token } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(11000),
  });
  const value = await response.json();
  assert.equal(response.status, expected, path + " " + value.message);
  return value.data;
}
async function create() {
  const body = {
    username: "campus_" + randomUUID().slice(0, 8),
    password: randomUUID(),
    nickname: "联调同学",
  };
  await call(users + "register", null, "POST", body);
  return call(users + "login", null, "POST", body);
}
const [a, b, c] = await Promise.all([create(), create(), create()]);
const me = a.user.id,
  peer = b.user.id;
const profile = await call(profiles + peer);
const goods = await call("productssyy");
assert.ok(goods.length);
const seller = goods[0].sellerId;
const shelf = await call("productssyy?sellerId=" + seller);
assert.ok(shelf.length && shelf.every((p) => p.sellerId === seller && p.status === "ON_SALE"));
assert.deepEqual(await call("productssyy?mine=true&sellerId=" + seller, a), []);
await call("productssyy?status=PENDING", a, "GET", undefined, 403);
assert.equal(profile.username, undefined);
await call(inbox, null, "GET", undefined, 401);
await call(profiles + me + "/follow", a, "PUT", { following: true }, 400);
for (let i = 0; i < 2; i++)
  assert.equal((await call(profiles + peer + "/follow", a, "PUT", { following: true })).fans, 1);
assert.equal((await call(users + "profiles?fansOf=" + peer, b))[0].id, me);
await call(profiles + peer + "/follow", a, "PUT", { following: false });
const last = (await call(forum))[0]?.id ?? 0;
const update = call(forum + "/watch?after=" + last, b);
await new Promise((done) => setTimeout(done, 300));
const draft = { title: "校内换物联调", topic: "分享", content: "测试转发", images: [] };
const post = await call(forum, a, "POST", draft);
try {
  assert.equal(await update, post.id);
  const repost = await call(forum, b, "POST", { ...draft, sourceId: post.id });
  assert.equal(repost.sourceId, post.id);
  assert.equal((await call(forum + "?author=" + peer))[0].id, repost.id);
  await call(forum + "/" + repost.id, b, "DELETE");
  const wait = call(inbox + "/watch?after=0", b);
  await new Promise((done) => setTimeout(done, 350));
  const body = { nonce: randomUUID(), content: "下课见", postId: post.id };
  const msg = await call(inbox + "/" + peer, a, "POST", body);
  assert.equal(await wait, msg.id);
  assert.equal((await call(inbox + "/" + peer, a, "POST", body)).id, msg.id);
  await call(inbox + "/" + peer, a, "POST", { ...body, content: "重复" }, 409);
  assert.equal((await call(inbox, b))[0].unread, 1);
  assert.equal((await call(inbox + "/" + me, b))[0].postId, post.id);
  assert.equal((await call(inbox + "/" + me, c)).length, 0);
  assert.equal((await call(inbox + "/" + peer, c)).length, 0);
  await call(inbox + "/" + me + "/read?through=" + msg.id, b, "PUT");
  assert.equal((await call(inbox, b))[0].unread, 0);
  await call(comments, b, "POST", { content: "还在吗？" });
  const comment = (await call(comments)).find((item) => item.authorId === peer);
  await call(comments + "/" + comment.id, a, "DELETE", undefined, 403);
  await call(comments + "/" + comment.id, b, "DELETE");
  console.log(
    "follow, comments, post updates, reposts, private delivery, isolation, unread, idempotency passed",
  );
} finally {
  await call(forum + "/" + post.id, a, "DELETE");
}
