import { check, found, permit, changed, id, str, flag, upload, photo, ownImage, now } from "./core.mjs";
import { entries, adminPosts } from "./forum.mjs";
const fields = "id,sellerId,categoryId,name,description,price,image,quality,location,status,createdAt";
const select = "SELECT " + fields + " FROM products ";
const keys =
  "film lens bag ball camera cup phones books lamp vinyl binoculars pencils tote instant mouse skate speaker notebook cap console mug clock racket radio keyboard cassette".split(
    " ",
  );
async function market(c) {
  const { q, term, path, uid, auth, all, db, stmt } = c;
  const paged = path === "page",
    mine = !paged && q.mine === "true";
  if (mine) auth();
  const size = id(q.size || (paged ? 12 : 24)),
    offset = (id(q.page || 1) - 1) * size;
  check(size <= 60 && ["new", "low", "high"].includes(q.sort || "new"));
  const filters = ["status<>'DELETED'"],
    args = [];
  const add = (clause, value) => {
    filters.push(clause);
    args.push(value);
  };
  if (mine) add("sellerId=?", uid);
  else if (q.sellerId) add("sellerId=?", id(q.sellerId));
  if (!mine || q.status) {
    if (q.status && q.status !== "ON_SALE" && !mine) auth(true);
    add("status=?", q.status || "ON_SALE");
  }
  if (term) add("instr(lower(name),lower(?))", term);
  if (q.categoryId) add("categoryId=?", id(q.categoryId));
  for (const k of ["min", "max"])
    if (q[k]) {
      check(Number.isFinite(+q[k]));
      add(k === "min" ? "price>=?" : "price<=?", +q[k]);
    }
  const where = "WHERE " + filters.join(" AND ");
  const sort = q.sort === "low" ? "price ASC," : q.sort === "high" ? "price DESC," : "";
  const list = [select + where + " ORDER BY " + sort + "id DESC LIMIT ? OFFSET ?", ...args, size, offset];
  if (!paged) return all(...list);
  const [rows, count] = await db.batch([
    stmt(...list),
    stmt("SELECT count(*) total FROM products " + where, ...args),
  ]);
  const total = count.results[0].total;
  return { items: rows.results, total, hasMore: offset + size < total };
}
async function draft(c) {
  const { b, one } = c;
  check(
    typeof b.price === "number" &&
      b.price > 0 &&
      b.price <= 99999999.99 &&
      Number(b.price.toFixed(2)) === b.price,
  );
  check(await one("SELECT 1 FROM categories WHERE id=?", id(b.categoryId)));
  const image = str(b.image, 64);
  if (!keys.includes(image)) await ownImage(c, image);
  return [
    id(b.categoryId),
    str(b.name, 70),
    str(b.description, 1500, false),
    b.price,
    image,
    str(b.quality, 16),
    str(b.location, 40),
  ];
}
async function moderation(c) {
  const { route, path, b, q, state, term, offset, one, all, uid, logged, method } = c;
  if (route === "GET admin/summary")
    return one(`SELECT count(*) FILTER(WHERE status='PENDING') pending,count(*) FILTER(WHERE status='ON_SALE') listed,
  (SELECT count(*) FROM posts WHERE removed=0) posts,(SELECT count(*) FROM reports WHERE state='OPEN') reports FROM products`);
  if (route === "GET admin/goods") {
    const filter = q.state || "PENDING";
    return all(
      "SELECT " +
        fields +
        ", EXISTS(SELECT 1 FROM picks WHERE kind='RECOMMEND' AND target=products.id) recommended FROM products " +
        "WHERE status<>'DELETED' AND (?='' OR status=?) AND (instr(lower(name),lower(?)) OR id=?) ORDER BY id DESC LIMIT 13 OFFSET ?",
      filter,
      filter,
      term,
      term,
      offset,
    );
  }
  if (route === "GET admin/posts") return adminPosts(c);
  if (route === "GET admin/reports")
    return all(
      "SELECT * FROM reports WHERE (?='' OR state=?) AND (instr(title,?) OR instr(reason,?) OR id=?) ORDER BY id DESC LIMIT 13 OFFSET ?",
      state,
      state,
      term,
      term,
      term,
      offset,
    );
  const [, a, d, e] = path.split("/");
  found(method === "PUT" && !e);
  if (a === "reports") {
    check(["HANDLED", "DISMISSED"].includes(b.state));
    const note = str(b.note, 240);
    return logged(
      [
        "UPDATE reports SET state=?,decision=?,reviewer=?,reviewedAt=" + now + " WHERE id=? AND state='OPEN'",
        b.state,
        note,
        uid,
        id(d),
      ],
      id(d),
      b.state,
      note,
    );
  }
  if (d === "withdraw")
    return logged(
      ["UPDATE products SET status='OFFLINE' WHERE id=? AND status='ON_SALE'", id(a)],
      id(a),
      "WITHDRAW",
      str(b.reason, 240),
    );
  found(false);
}
export async function products(c) {
  const { route, path, b, method, one, all, run, uid, auth, admin, logged } = c;
  if (c.service === "categoriessyy") {
    if (route === "GET ") return all("SELECT id,name FROM categories ORDER BY id");
    found(route === "POST ");
    auth(true);
    const name = str(b.name, 20);
    return logged(["INSERT OR IGNORE INTO categories(name) VALUES(?)", name], 0, "CATEGORY", name);
  }
  if (path.startsWith("admin/")) return moderation(c);
  if (route === "GET " || route === "GET page") return market(c);
  if (route === "GET showcase") return all(select + "WHERE sample=1 AND status='ON_SALE' ORDER BY id DESC");
  if (route === "GET reviews/mine") {
    auth();
    return all(
      `SELECT target,detail FROM logs l JOIN products p ON l.target=p.id WHERE p.sellerId=? AND p.status='OFFLINE'
   AND action IN ('REJECT','WITHDRAW') AND l.id=(SELECT max(id) FROM logs WHERE target=p.id AND action IN ('APPROVE','REJECT','WITHDRAW'))`,
      uid,
    );
  }
  if (route === "POST images") return upload(c);
  if (route === "POST reports") {
    const target = id(b.target);
    check(["PRODUCT", "POST"].includes(b.kind));
    const row = found(
      await one(
        b.kind === "POST"
          ? "SELECT title,authorId owner FROM posts WHERE id=? AND removed=0"
          : "SELECT name title,sellerId owner FROM products WHERE id=? AND status IN ('ON_SALE','LOCKED','SOLD')",
        target,
      ),
    );
    check(row.owner !== uid);
    return !!changed(
      await run(
        "INSERT OR IGNORE INTO reports(reporter,kind,target,title,reason) VALUES(?,?,?,?,?)",
        uid,
        b.kind,
        target,
        row.title,
        str(b.reason, 240),
      ),
    );
  }
  if (route === "POST ")
    return one(
      "INSERT INTO products(sellerId,categoryId,name,description,price,image,quality,location) VALUES(?,?,?,?,?,?,?,?) RETURNING " +
        fields,
      uid,
      ...(await draft(c)),
    );
  const [raw, action, sub] = path.split("/");
  if (method === "GET" && raw === "images" && !sub && /^[a-f0-9-]{36}\.(jpg|gif)$/.test(action))
    return photo(c, action);
  const target = id(raw);
  const get = async () => found(await one(select + "WHERE id=? AND status<>'DELETED'", target));
  const current = await get();
  if (action === "audit" && method === "PUT" && !sub) {
    auth(true);
    changed(current.status === "PENDING");
    const ok = flag(b.approved);
    return logged(
      ["UPDATE products SET status=? WHERE id=? AND status='PENDING'", ok ? "ON_SALE" : "OFFLINE", target],
      target,
      ok ? "APPROVE" : "REJECT",
      str(b.reason, 240, !ok),
    );
  }
  permit(admin || uid === current.sellerId || ["ON_SALE", "LOCKED", "SOLD"].includes(current.status));
  if (action === "comments") return entries(c, target, false);
  found(!sub);
  if (method === "GET" && !action) return current;
  permit(uid === current.sellerId);
  if (method === "PUT" && !action) {
    changed(
      await run(
        "UPDATE products SET categoryId=?,name=?,description=?,price=?,image=?,quality=?,location=?,status='PENDING' WHERE id=? AND status IN ('ON_SALE','PENDING','OFFLINE')",
        ...(await draft(c)),
        target,
      ),
    );
    return get();
  }
  if (method === "PUT" && action === "offline")
    return !!changed(
      await run(
        "UPDATE products SET status='OFFLINE' WHERE id=? AND status IN ('ON_SALE','PENDING')",
        target,
      ),
    );
  if (method === "DELETE" && !action)
    return !!changed(
      await run("UPDATE products SET status='DELETED' WHERE id=? AND status='OFFLINE'", target),
    );
  found(false);
}
