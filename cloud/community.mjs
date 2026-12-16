import { check, permit, found, flag, id, str, now } from "./core.mjs";

const date = "date('now','+8 hours')";
const real = "role='USER' AND (digest IS NOT NULL OR EXISTS(SELECT 1 FROM mail_accounts m WHERE m.uid=u.id))";
const notes = `SELECT e.id,e.authorId,u.nickname author,e.content,e.createdAt,'COMMENT' kind,p.name title,p.id parent
 FROM comments e JOIN users u ON u.id=e.authorId JOIN products p ON e.productId=p.id WHERE p.status<>'DELETED'
 UNION ALL SELECT e.id,e.authorId,u.nickname,e.content,e.createdAt,'REPLY',p.title,p.id
 FROM replies e JOIN users u ON u.id=e.authorId JOIN posts p ON e.postId=p.id WHERE p.removed=0`;
const biography = {
  goods:
    "SELECT name label,status detail,createdAt FROM products WHERE sellerId=? AND status<>'DELETED' ORDER BY id DESC",
  posts:
    "SELECT title label,topic detail,createdAt FROM posts WHERE authorId=? AND removed=0 ORDER BY id DESC",
  notes:
    "SELECT content label,title detail,createdAt FROM (" +
    notes +
    ") WHERE authorId=? ORDER BY createdAt DESC",
  orders:
    "SELECT productName||' · ¥'||price label,status detail,createdAt FROM orders WHERE ? IN (buyerId,sellerId) ORDER BY createdAt DESC",
  fans: "SELECT nickname label,'@'||username detail FROM follows JOIN users ON id=fan WHERE person=? ORDER BY id DESC",
  follows:
    "SELECT nickname label,'@'||username detail FROM follows JOIN users ON id=person WHERE fan=? ORDER BY id DESC",
  history:
    "SELECT action label,detail,createdAt FROM logs WHERE source='userssyy' AND target=? AND action IN ('WARN','MUTE','BAN','ENABLE','DISABLE','RESTORE') ORDER BY id DESC",
};
export async function community(c) {
  const { route, q, uid, auth, one, all, stmt, db, run, logged, b, term, state, offset } = c;
  if (route === "GET highlights") {
    const [goods, posts] = await db.batch([
      stmt(
        "SELECT p.* FROM products p JOIN picks x ON x.target=p.id AND x.kind='RECOMMEND' WHERE p.status='ON_SALE' ORDER BY x.markedAt DESC LIMIT 6",
      ),
      stmt(
        "SELECT p.id,p.title,max(x.kind='PIN') pinned,max(x.kind='FEATURE') featured FROM posts p JOIN picks x ON x.target=p.id AND x.kind IN ('PIN','FEATURE') WHERE removed=0 GROUP BY p.id ORDER BY pinned DESC,max(x.markedAt) DESC LIMIT 8",
      ),
    ]);
    return { goods: goods.results, posts: posts.results };
  }
  if (route === "GET notices") {
    auth();
    return all(
      "SELECT id,title,content,createdAt,recipient IS NULL public,id>coalesce((SELECT lastId FROM notice_reads WHERE uid=?),0) unread FROM notices WHERE (recipient IS NULL OR recipient=?) AND id<? ORDER BY id DESC LIMIT 20",
      uid,
      uid,
      c.before,
    );
  }
  if (route === "PUT notices/read") {
    await run(
      "INSERT INTO notice_reads VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET lastId=max(lastId,excluded.lastId)",
      uid,
      id(b.through),
    );
    return true;
  }
  auth(true);
  if (route === "GET admin/summary") {
    const [summary, days, latest, hot] = await db.batch([
      stmt(
        `SELECT count(*) total,count(*) FILTER(WHERE enabled=0 OR r.bannedUntil>unixepoch()) disabled,count(*) FILTER(WHERE date(createdAt)=${date}) today FROM users u LEFT JOIN account_rules r ON r.uid=u.id WHERE ${real}`,
      ),
      stmt(`WITH RECURSIVE dates(day) AS (SELECT date('now','+8 hours','-6 days') UNION ALL SELECT date(day,'+1 day') FROM dates WHERE day<${date})
    SELECT day,day>=(SELECT started FROM reporting LIMIT 1) tracked,(SELECT count(*) FROM users u WHERE createdAt>=day AND createdAt<date(day,'+1 day') AND ${real}) joined,
    (SELECT count(*) FROM signins s JOIN users u ON u.id=s.uid WHERE s.day=dates.day AND ${real}) active FROM dates`),
      stmt(`SELECT id,nickname,createdAt FROM users u WHERE ${real} ORDER BY createdAt DESC,id DESC LIMIT 5`),
      stmt(
        "SELECT c.name,count(*) count FROM categories c JOIN products p ON p.categoryId=c.id WHERE status='ON_SALE' GROUP BY c.id ORDER BY count DESC,c.id LIMIT 5",
      ),
    ]);
    return { ...summary.results[0], days: days.results, latest: latest.results, hot: hot.results };
  }
  if (route === "GET admin/search") {
    const filter = {
      ACTIVE: "enabled=1 AND coalesce(r.bannedUntil,0)<=unixepoch()",
      DISABLED: "(enabled=0 OR r.bannedUntil>unixepoch())",
      ADMIN: "role='ADMIN'",
      TODAY: `date(createdAt)=${date} AND ${real}`,
      MUTED: "r.mutedUntil>unixepoch()",
    };
    check(!state || Object.hasOwn(filter, state));
    const list = await all(
      `SELECT id,nickname,username,role,enabled,createdAt,r.mutedUntil,r.bannedUntil,(${real}) member FROM users u LEFT JOIN account_rules r ON r.uid=u.id WHERE ${state ? filter[state] : "1"} AND (instr(lower(username),lower(?)) OR instr(nickname,?) OR u.id=?) ORDER BY createdAt DESC,u.id DESC LIMIT 13 OFFSET ?`,
      term,
      term,
      term,
      offset,
    );
    return list.map((x) => ({ ...x, enabled: !!x.enabled }));
  }
  if (route === "GET admin/file") {
    const target = id(q.user);
    check(Object.hasOwn(biography, q.tab));
    return all(biography[q.tab] + " LIMIT 13 OFFSET ?", target, offset);
  }
  if (route === "PUT admin/rules") {
    const target = id(b.user),
      action = b.action,
      reason = str(b.reason, 240);
    permit((await one("SELECT role FROM users WHERE id=?", target))?.role === "USER");
    if (action === "WARN")
      return logged(
        [
          "INSERT OR IGNORE INTO account_rules(uid) VALUES(?) ON CONFLICT(uid) DO UPDATE SET uid=excluded.uid",
          target,
        ],
        target,
        action,
        reason,
      );
    if (action === "RESTORE")
      return logged(
        ["UPDATE account_rules SET mutedUntil=0,bannedUntil=0 WHERE uid=?", target],
        target,
        action,
        reason,
      );
    check(["MUTE", "BAN"].includes(action) && [1, 24, 72, 168, 720].includes(b.hours));
    const col = action === "BAN" ? "bannedUntil" : "mutedUntil";
    const until = Math.floor(Date.now() / 1000) + b.hours * 3600;
    return logged(
      [
        `INSERT INTO account_rules(uid,${col}) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET ${col}=excluded.${col}`,
        target,
        until,
      ],
      target,
      action,
      b.hours + " 小时 · " + reason,
    );
  }
  if (route === "GET admin/comments") {
    return all(
      "SELECT * FROM (" +
        notes +
        ") WHERE (?='' OR kind=?) AND (instr(lower(content),lower(?)) OR instr(author,?) OR instr(title,?)) ORDER BY createdAt DESC,kind,id DESC LIMIT 13 OFFSET ?",
      state,
      state,
      term,
      term,
      term,
      offset,
    );
  }
  if (route === "GET admin/bulletins")
    return all(
      "SELECT id,title,content,createdAt FROM notices WHERE recipient IS NULL AND (instr(title,?) OR instr(content,?)) ORDER BY id DESC LIMIT 13 OFFSET ?",
      term,
      term,
      offset,
    );
  if (route === "POST admin/bulletins") {
    const title = str(b.title, 60),
      content = str(b.content, 800);
    await db.batch([
      stmt("INSERT INTO notices(title,content) VALUES(?,?)", title, content),
      stmt(
        "INSERT INTO logs(actor,target,action,detail,source) VALUES(?,last_insert_rowid(),'PUBLISH',?,'userssyy')",
        uid,
        title,
      ),
    ]);
    return true;
  }
  if (route === "DELETE admin/bulletins")
    return logged(
      ["DELETE FROM notices WHERE id=? AND recipient IS NULL", id(q.id)],
      id(q.id),
      "RECALL",
      str(b.reason, 240),
    );
  if (route === "PUT admin/pick") {
    const kind = b.kind,
      target = id(b.target),
      on = flag(b.on);
    check(["PIN", "FEATURE", "RECOMMEND"].includes(kind));
    const source = kind === "RECOMMEND" ? "products WHERE status='ON_SALE'" : "posts WHERE removed=0";
    const args = on
      ? [`INSERT OR IGNORE INTO picks(kind,target) SELECT ?,id FROM ${source} AND id=?`, kind, target]
      : ["DELETE FROM picks WHERE kind=? AND target=?", kind, target];
    return logged(args, target, on ? kind : "UN" + kind, on ? "设置展示" : "取消展示");
  }
  found(false);
}
