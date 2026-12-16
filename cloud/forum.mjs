import { check, found, permit, id, str, flag, ownImage } from "./core.mjs";
const post = `SELECT p.*,u.nickname author,
 EXISTS(SELECT 1 FROM picks WHERE kind='PIN' AND target=p.id) pinned,
 EXISTS(SELECT 1 FROM picks WHERE kind='FEATURE' AND target=p.id) featured,
 (SELECT count(*) FROM replies WHERE postId=p.id) replies,
 (SELECT count(*) FROM likes WHERE postId=p.id) likes,
 EXISTS(SELECT 1 FROM likes WHERE postId=p.id AND uid=?) liked
 FROM posts p JOIN users u ON p.authorId=u.id WHERE removed=0`;
const view = (p) => ({ ...p, liked: !!p.liked });
export function adminPosts({ all, uid, term, q, offset }) {
  const topic = q.topic || "";
  return all(
    post +
      " AND (?='' OR p.topic=?) AND (instr(lower(p.title),lower(?)) OR instr(u.nickname,?) OR p.id=?) ORDER BY p.id DESC LIMIT 13 OFFSET ?",
    uid,
    topic,
    topic,
    term,
    term,
    term,
    offset,
  ).then((rows) => rows.map(view));
}
export async function entries(c, parent, reply) {
  const { uid, path, admin, method, one, all, run, logged, q, b, before } = c;
  const [, , entry, extra] = path.split("/");
  found(extra === undefined);
  const table = reply ? "replies" : "comments",
    key = reply ? "postId" : "productId";
  const select =
    "SELECT e.*,u.nickname author FROM " + table + " e JOIN users u ON u.id=e.authorId WHERE e." + key + "=?";
  if (method === "GET" && !entry) {
    return reply
      ? all(select + " AND e.id>? ORDER BY e.id LIMIT 40", parent, Number(q.after) || 0)
      : all(select + " AND e.id<? ORDER BY e.id DESC LIMIT 24", parent, before);
  }
  if (method === "POST" && !entry) {
    const row = await one(
      "INSERT INTO " + table + " (" + key + ",authorId,content) VALUES(?,?,?) RETURNING id",
      parent,
      uid,
      str(b.content, 500),
    );
    return one(select + " AND e.id=?", parent, row.id);
  }
  if (method === "DELETE" && entry) {
    const row = found(await one(select + " AND e.id=?", parent, id(entry)));
    const args = ["DELETE FROM " + table + " WHERE id=? AND " + key + "=?", row.id, parent];
    if (admin) {
      const why = str(b.reason, 240, false) || "请遵守社区规范";
      const [removed] = await c.db.batch([
        c.stmt(...args),
        c.stmt(
          "INSERT INTO logs(actor,target,action,detail,source) SELECT ?,?,?,?,'productssyy' WHERE changes()>0",
          uid,
          row.id,
          reply ? "DELETE_REPLY" : "DELETE_COMMENT",
          why,
        ),
        c.stmt(
          "INSERT INTO notices(recipient,title,content) SELECT ?,?,? WHERE changes()>0",
          row.authorId,
          reply ? "回复被移除" : "留言被移除",
          why,
        ),
      ]);
      return !!removed.meta.changes;
    }
    permit(row.authorId === uid);
    return !!(await run(...args));
  }
  found(false);
}
export async function forum(c) {
  const { route, path, q, uid, admin, method, one, all, run, before, b, logged } = c;
  const get = async (target) => view(found(await one(post + " AND p.id=?", uid, target)));
  if (route === "GET page") {
    const topic = q.topic || "";
    check(["", "分享", "问答", "求购"].includes(topic));
    const where =
      " AND (?='' OR p.topic=?) AND (?='' OR instr(lower(p.title),lower(?)) OR instr(lower(p.content),lower(?)) OR instr(lower(u.nickname),lower(?)))";
    const args = [topic, topic, c.term, c.term, c.term, c.term];
    const [rows, count] = await c.db.batch([
      c.stmt(post + where + " ORDER BY pinned DESC,p.id DESC LIMIT 12 OFFSET ?", uid, ...args, c.offset),
      c.stmt(
        "SELECT count(*) total FROM posts p JOIN users u ON u.id=p.authorId WHERE p.removed=0" + where,
        ...args,
      ),
    ]);
    return { items: rows.results.map(view), total: count.results[0].total };
  }
  if (route === "GET watch")
    return (await one("SELECT coalesce(max(id),0) cursor FROM posts WHERE removed=0")).cursor;
  if (route === "GET ") {
    const topic = q.topic || "",
      author = q.author ? id(q.author) : 0;
    return (
      await all(
        post + " AND p.id<? AND (?='' OR topic=?) AND (?=0 OR authorId=?) ORDER BY p.id DESC LIMIT 12",
        uid,
        before,
        topic,
        topic,
        author,
        author,
      )
    ).map(view);
  }
  if (route === "POST ") {
    check(
      Object.keys(b).every((k) =>
        ["title", "topic", "content", "sourceId", "productId", "images"].includes(k),
      ),
    );
    check(["分享", "求购", "问答"].includes(b.topic));
    const images = b.images ?? [];
    check(Array.isArray(images) && images.length <= 6);
    for (const key of images) await ownImage(c, key);
    const source = b.sourceId == null ? null : id(b.sourceId),
      product = b.productId == null ? null : id(b.productId);
    if (source) await get(source);
    if (product) found(await one("SELECT id FROM products WHERE id=? AND status='ON_SALE'", product));
    const row = await one(
      "INSERT INTO posts(authorId,topic,title,content,sourceId,productId,pictures) VALUES(?,?,?,?,?,?,?) RETURNING id",
      uid,
      b.topic,
      str(b.title, 70),
      str(b.content, 1200),
      source,
      product,
      images.join(","),
    );
    return get(row.id);
  }
  const [raw, action, sub] = path.split("/");
  const target = id(raw),
    current = await get(target);
  if (action === "replies") return entries(c, target, true);
  found(!sub);
  if (method === "GET" && !action) return current;
  if (method === "PUT" && action === "like") {
    await run(
      flag(b.liked)
        ? "INSERT OR IGNORE INTO likes VALUES(?,?)"
        : "DELETE FROM likes WHERE postId=? AND uid=?",
      target,
      uid,
    );
    return get(target);
  }
  if (method === "DELETE" && !action) {
    const args = ["UPDATE posts SET removed=1 WHERE id=? AND removed=0", target];
    if (admin) return logged(args, target, "DELETE_POST", str(b.reason, 240, false));
    permit(current.authorId === uid);
    return !!(await run(...args));
  }
  found(false);
}
