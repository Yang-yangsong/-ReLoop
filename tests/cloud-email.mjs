import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { email } from "../cloud/email.mjs";
import { users } from "../cloud/users.mjs";
import { context } from "../cloud/core.mjs";
const sqlite = new DatabaseSync(":memory:");
for (const file of ["schema.sql", "002-community.sql", "003-registration.sql"])
  sqlite.exec(readFileSync("cloud/" + file, "utf8"));
const db = {
  prepare(sql) {
    const query = sqlite.prepare(sql);
    return {
      params: [],
      bind(...params) {
        this.params = params;
        return this;
      },
      first() {
        return query.get(...this.params);
      },
      run() {
        return { meta: query.run(...this.params) };
      },
      all() {
        const results = query.all(...this.params);
        return { results, meta: sqlite.prepare("SELECT changes() changes").get() };
      },
    };
  },
  batch(stmts) {
    sqlite.exec("BEGIN");
    try {
      const result = stmts.map((s) => s.all());
      sqlite.exec("COMMIT");
      return result;
    } catch (e) {
      sqlite.exec("ROLLBACK");
      throw e;
    }
  },
};
let message;
const deliver = async (_, address, code, purpose) => {
  message = { address, code, purpose };
};
const env = { MAIL_CONFIG: true, CODE_KEY: crypto.randomUUID() };
async function call(path, b, token) {
  const c = await context(
    new Request("https://example.test/api/userssyy/" + path, {
      method: b ? "POST" : "GET",
      body: b ? JSON.stringify(b) : undefined,
      headers: { "content-type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    }),
    db,
  );
  return path.startsWith("email") || path === "register"
    ? email(c, env, deliver, async () => true)
    : users(c);
}
const name = "training",
  account = { username: name, password: crypto.randomUUID() };
await assert.rejects(call("register", account));
const signup = { purpose: "register", username: name, email: "a@example.test" };
await call("email/send", signup);
const data = { ...signup, code: message.code, password: account.password };
await assert.rejects(call("register", { ...data, password: "weakpassword" }));
await assert.rejects(call("register", { ...data, password: "12345678" }));
await assert.rejects(call("register", { ...data, username: "elsewhere" }));
const first = await call("register", data);
assert.equal(first.user.username, name);
assert.equal(
  (await call("login", { username: " A@EXAMPLE.TEST ", password: account.password })).user.id,
  first.user.id,
);
await assert.rejects(call("register", data));
assert.equal((await call("email", null, first.token)).bound, true);
const verify = (payload, token) => call("email/verify", { ...payload, code: message.code }, token);
const expire = () => sqlite.exec("UPDATE mail_codes SET issued=0");
const login = { purpose: "login", email: signup.email };
await call("email/send", login);
await assert.rejects(call("email/send", login), (e) => e.status === 429);
assert.equal((await verify(login)).user.id, first.user.id);
const reset = { purpose: "reset", email: signup.email, password: crypto.randomUUID() };
await call("email/send", reset);
await verify(reset);
await assert.rejects(call("email", null, first.token), (e) => e.status === 401);
await assert.rejects(call("login", account));
await assert.rejects(
  call("login", { username: signup.email, password: account.password }),
  (e) => e.status === 401,
);
assert.equal(
  (await call("login", { username: signup.email, password: reset.password })).user.id,
  first.user.id,
);
await assert.rejects(
  call("login", { username: "none@example.test", password: reset.password }),
  (e) => e.status === 401,
);
sqlite.prepare("UPDATE users SET nickname=? WHERE id=?").run("campus_nick", first.user.id);
await assert.rejects(
  call("login", { username: "campus_nick", password: reset.password }),
  (e) => e.status === 401,
);
assert.equal((await call("login", { username: name, password: reset.password })).user.id, first.user.id);
const unknown = "test@example.test";
const lastSent = message;
for (const purpose of ["login", "reset"]) {
  await assert.rejects(
    call("email/send", { purpose, email: unknown }),
    (e) => e.status === 400 && e.message.includes("未注册"),
  );
}
await assert.rejects(
  call("email/send", { ...signup, username: "another" }),
  (e) => e.status === 409 && e.message.includes("直接登录"),
);
assert.equal(message, lastSent);
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM mail_codes").get().n, 0);
sqlite.exec("DELETE FROM limits");
const other = { ...login, email: signup.email };
await call("email/send", other);
sqlite.exec("UPDATE mail_codes SET expires=0");
await assert.rejects(verify(other));
expire();
await call("email/send", other);
for (let i = 0; i < 5; i++)
  await assert.rejects(
    call("email/verify", { ...other, code: message.code === "111111" ? "222222" : "111111" }),
  );
await assert.rejects(verify(other));
expire();
await call("email/send", other);
assert.equal((await verify(other)).user.id, first.user.id);
assert.equal(sqlite.prepare("SELECT count(*) n FROM users").get().n, 1);
console.log(
  "Mail binding, purpose separation, replay, login, reset, revocation, expiration, attempts and sign-up passed",
);
