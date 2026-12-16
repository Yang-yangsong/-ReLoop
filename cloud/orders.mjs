import { check, found, permit, changed, id, str, now } from "./core.mjs";
const fields = "id,buyerId,sellerId,productId,productName,price,status,createdAt";
const select = "SELECT " + fields + " FROM orders ";
export async function orders(c) {
  const { one, all, run, route, uid, auth, admin, method, path, q, b, term, state, offset } = c;
  auth();
  if (route === "GET admin/summary") {
    const summary = await one(`SELECT count(*) total,count(*) FILTER(WHERE status='COMPLETED') completed,
   count(*) FILTER(WHERE status='PENDING') pending,count(*) FILTER(WHERE status='CANCELLED') cancelled,
   round(total(price) FILTER(WHERE status='COMPLETED'),2) volume,date('now','+8 hours') today FROM orders`);
    const days = await all(
      "SELECT date(finishedAt) day,count(*) completed,round(total(price),2) volume FROM orders WHERE status='COMPLETED' AND date(finishedAt)>=date('now','+8 hours','-6 days') GROUP BY day",
    );
    return { summary, days };
  }
  if (route === "GET admin/search")
    return all(
      select +
        "WHERE (?='' OR status=?) AND (instr(id,?) OR instr(productName,?) OR productId=? OR buyerId=? OR sellerId=?) ORDER BY createdAt DESC LIMIT 13 OFFSET ?",
      state,
      state,
      term,
      term,
      term,
      term,
      term,
      offset,
    );
  if (route === "GET ") {
    const buyer = q.buyerId ? id(q.buyerId) : 0,
      seller = q.sellerId ? id(q.sellerId) : 0;
    permit(admin || ((!buyer || buyer === uid) && (!seller || seller === uid)));
    return all(
      select +
        "WHERE ((buyerId=? OR sellerId=?) OR ?) AND (?=0 OR buyerId=?) AND (?=0 OR sellerId=?) ORDER BY createdAt DESC LIMIT 40 OFFSET ?",
      uid,
      uid,
      Number(admin && !!(buyer || seller)),
      buyer,
      buyer,
      seller,
      seller,
      (id(q.page || 1) - 1) * 40,
    );
  }
  if (route === "POST ") {
    check(Object.keys(b).length === 1);
    const target = id(b.productId);
    const key = str(c.req.headers.get("Idempotency-Key") ?? crypto.randomUUID(), 100);
    const product = found(await one("SELECT sellerId FROM products WHERE id=?", target));
    permit(uid !== product.sellerId);
    // The insert, availability check, and trigger that reserves the item share one transaction.
    await run(
      `INSERT INTO orders(id,buyerId,requestKey,productId,sellerId,productName,price)
   SELECT ?,?,?,p.id,p.sellerId,p.name,p.price FROM products p JOIN users u ON u.id=p.sellerId WHERE p.id=? AND p.status='ON_SALE' AND u.enabled=1
   ON CONFLICT(buyerId,requestKey) DO NOTHING`,
      crypto.randomUUID(),
      uid,
      key,
      target,
    );
    const order = await one(select + "WHERE buyerId=? AND requestKey=?", uid, key);
    changed(order?.productId === target);
    return order;
  }
  const [key, action, extra] = path.split("/");
  found(!extra);
  const order = found(await one(select + "WHERE id=?", key));
  const buyer = uid === order.buyerId,
    seller = uid === order.sellerId;
  if (method === "GET" && !action) {
    permit(buyer || seller || admin);
    return order;
  }
  found(method === "PUT" && ["confirm", "cancel"].includes(action));
  permit(buyer || (action === "cancel" && seller));
  const next = action === "confirm" ? "COMPLETED" : "CANCELLED";
  changed(
    await run("UPDATE orders SET status=?,finishedAt=" + now + " WHERE id=? AND status='PENDING'", next, key),
  );
  return { ...order, status: next };
}
