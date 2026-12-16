import { check, found, permit, changed, id, str, flag, derive, hash, upload, photo } from "./core.mjs";
const fields = "id,username,nickname,role,enabled";
const view = (u) => ({ ...u, enabled: !!u.enabled });
const profile = `SELECT id,nickname,bio,revision,
 (SELECT count(*) FROM follows WHERE person=u.id) fans,
 (SELECT count(*) FROM follows WHERE fan=u.id) follows,
 EXISTS(SELECT 1 FROM follows WHERE person=u.id AND fan=?) following FROM users u`;
const person = (p) => ({ ...p, following: !!p.following });
export async function users(c) {
  const { one, all, run, route, method, path, b, auth, uid, admin, q, term, state, before, offset, logged } =
    c;
  const get = async (target) => view(found(await one("SELECT " + fields + " FROM users WHERE id=?", target)));
  const detail = async (target) =>
    person(found(await one(profile + " WHERE id=? AND enabled=1", uid, target)));
  if (route === "POST login" || route === "POST register") {
    const { username, password } = b;
    check(
      typeof username === "string" &&
        /^[a-zA-Z0-9_]{3,32}$/.test(username) &&
        typeof password === "string" &&
        /^[ -~]+$/.test(password) &&
        password.trim().length > 0 &&
        password.length >= 8 &&
        password.length <= 64,
      400,
      "请使用 3–32 位字母、数字或下划线作为账号，密码 8–64 位",
    );
    if (path === "register") {
      const salt = crypto.randomUUID();
      const row = await one(
        "INSERT INTO users(username,nickname,salt,digest) VALUES(?,?,?,?) ON CONFLICT(username) DO NOTHING RETURNING " +
          fields,
        username,
        str(b.nickname || username, 32),
        salt,
        await derive(password, salt),
      );
      check(row, 409, "该用户名已被注册");
      return null;
    }
    const row = await one("SELECT id,salt,digest,enabled FROM users WHERE username=?", username);
    const candidate = await derive(password, row?.salt || crypto.randomUUID());
    check(candidate === row?.digest, 401, "账号或密码不正确");
    permit(row.enabled);
    const token = await hash(crypto.randomUUID() + crypto.randomUUID());
    await run("INSERT INTO sessions VALUES(?,?,unixepoch()+7200)", await hash(token), row.id);
    return { token, user: await get(row.id) };
  }
  if (route === "GET admin/summary")
    return one(
      "SELECT count(*) total,count(*) FILTER(WHERE enabled=0) disabled,count(*) FILTER(WHERE date(createdAt)=date('now','+8 hours')) today FROM users",
    );
  if (route === "GET admin/search" || route === "GET ") {
    auth(true);
    return (
      await all(
        "SELECT " +
          fields +
          " FROM users WHERE (instr(lower(username),lower(?)) OR instr(nickname,?) OR id=?) AND (?='' OR (?='ADMIN' AND role='ADMIN') OR (?='ACTIVE' AND enabled=1) OR (?='DISABLED' AND enabled=0)) ORDER BY id DESC LIMIT ? OFFSET ?",
        term,
        term,
        term,
        state,
        state,
        state,
        state,
        path ? 13 : 100,
        path ? offset : id(Number(q.offset || 0) + 1) - 1,
      )
    ).map(view);
  }
  const [s, t, op, extra] = path.split("/");
  found(extra === undefined);
  if (s === "profiles") {
    if (route === "GET profiles") {
      return (
        await all(
          profile +
            ` WHERE enabled=1 AND id<? AND (instr(lower(nickname),lower(?)) OR username=?)
    AND (?=0 OR id IN(SELECT fan FROM follows WHERE person=?))
    AND (?=0 OR id IN(SELECT person FROM follows WHERE fan=?)) ORDER BY id DESC LIMIT 30`,
          uid,
          before,
          term,
          term,
          q.fansOf || 0,
          q.fansOf || 0,
          q.followsOf || 0,
          q.followsOf || 0,
        )
      ).map(person);
    }
    if (route === "PUT profiles/me") {
      await run(
        "UPDATE users SET nickname=?,bio=? WHERE id=?",
        str(b.nickname, 32),
        str(b.bio, 140, false),
        uid,
      );
      return detail(uid);
    }
    if (route === "POST profiles/me/avatar") {
      await upload(c, true);
      return detail(uid);
    }
    const target = id(t);
    if (method === "GET" && !op) return detail(target);
    if (method === "GET" && op === "avatar") return photo(c, "avatar-" + target);
    if (method === "PUT" && op === "follow") {
      check(target !== uid);
      await detail(target);
      await run(
        flag(b.following)
          ? "INSERT OR IGNORE INTO follows VALUES(?,?)"
          : "DELETE FROM follows WHERE fan=? AND person=?",
        uid,
        target,
      );
      return detail(target);
    }
    found(false);
  }
  if (s === "inbox") {
    auth();
    if (route === "GET inbox/watch")
      return (
        await one(
          "SELECT max(coalesce((SELECT max(id) FROM messages WHERE sender=?),0),coalesce((SELECT max(id) FROM messages WHERE recipient=?),0)) cursor",
          uid,
          uid,
        )
      ).cursor;
    if (route === "GET inbox")
      return all(
        `WITH recent AS (
   SELECT CASE WHEN sender=? THEN recipient ELSE sender END peer,max(id) lastId,
   sum(CASE WHEN recipient=? AND seen=0 THEN 1 ELSE 0 END) unread
   FROM messages WHERE sender=? OR recipient=? GROUP BY peer)
   SELECT recent.*,nickname,revision,m.content,m.createdAt FROM recent JOIN users u ON u.id=peer JOIN messages m ON m.id=lastId ORDER BY lastId DESC`,
        uid,
        uid,
        uid,
        uid,
      );
    const peer = id(t);
    check(peer !== uid);
    const msg = "id,sender,recipient,content,postId,createdAt,seen";
    if (method === "GET" && !op)
      return all(
        "SELECT " +
          msg +
          " FROM messages WHERE ((sender=? AND recipient=?) OR (sender=? AND recipient=?)) AND id<? ORDER BY id DESC LIMIT 40",
        uid,
        peer,
        peer,
        uid,
        before,
      );
    if (method === "PUT" && op === "read") {
      await run(
        "UPDATE messages SET seen=1 WHERE recipient=? AND sender=? AND id<=? AND seen=0",
        uid,
        peer,
        id(q.through),
      );
      return true;
    }
    if (method === "POST" && !op) {
      found(await one("SELECT 1 FROM users WHERE id=? AND enabled=1", peer));
      const post = b.postId == null ? null : id(b.postId);
      if (post) found(await one("SELECT 1 FROM posts WHERE id=? AND removed=0", post));
      const nonce = str(b.nonce, 64),
        content = str(b.content, 1000);
      await run(
        "INSERT INTO messages(sender,recipient,nonce,content,postId) VALUES(?,?,?,?,?) ON CONFLICT(sender,nonce) DO NOTHING",
        uid,
        peer,
        nonce,
        content,
        post,
      );
      const m = await one("SELECT " + msg + " FROM messages WHERE sender=? AND nonce=?", uid, nonce);
      changed(m.recipient === peer && m.content === content && m.postId === post);
      return m;
    }
    found(false);
  }
  const target = id(s);
  found(!op);
  if (t === "status") {
    if (method === "GET") {
      auth();
      permit(admin || target === uid);
      return (await get(target)).enabled;
    }
    auth(true);
    if (method === "PUT") {
      const enabled = flag(b.enabled);
      changed((await get(target)).role !== "ADMIN");
      await logged(
        ["UPDATE users SET enabled=? WHERE id=? AND role='USER' AND enabled<>?", enabled, target, enabled],
        target,
        enabled ? "ENABLE" : "DISABLE",
        str(b.reason, 240, false),
      );
    } else found(false);
    return null;
  }
  auth();
  permit((admin && method === "GET") || target === uid);
  found(!t && ["GET", "PUT"].includes(method));
  if (method === "PUT") await run("UPDATE users SET nickname=? WHERE id=?", str(b.nickname, 32), target);
  return get(target);
}
