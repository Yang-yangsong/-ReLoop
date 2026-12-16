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
assert.equal((await call("login", { username: name, password: reset.password })).user.id, first.user.id);
const other = { ...login, email: "test@example.test" };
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
await assert.rejects(verify(other));
assert.equal(sqlite.prepare("SELECT count(*) n FROM users").get().n, 1);
console.log(
  "Mail binding, purpose separation, replay, login, reset, revocation, expiration, attempts and sign-up passed",
);
