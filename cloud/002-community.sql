-- Apply once, after schema.sql and the public fixtures. No account or order rewrites.
CREATE TABLE IF NOT EXISTS account_rules(
 uid INTEGER PRIMARY KEY REFERENCES users, mutedUntil INTEGER DEFAULT 0, bannedUntil INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS signins(
 day TEXT NOT NULL, uid INTEGER NOT NULL REFERENCES users, PRIMARY KEY(day,uid)
);
CREATE INDEX IF NOT EXISTS join_date ON users(createdAt);
CREATE TABLE IF NOT EXISTS mail_accounts(
 uid INTEGER PRIMARY KEY REFERENCES users, email TEXT NOT NULL UNIQUE COLLATE NOCASE
);
CREATE TABLE IF NOT EXISTS mail_codes(
 address TEXT PRIMARY KEY, purpose TEXT NOT NULL, proof TEXT NOT NULL, expires INTEGER NOT NULL,
 issued INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS notices(
 id INTEGER PRIMARY KEY AUTOINCREMENT, recipient INTEGER REFERENCES users, title TEXT NOT NULL, content TEXT NOT NULL,
 createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours'))
);
CREATE INDEX IF NOT EXISTS notice_feed ON notices(recipient,id);
CREATE TABLE IF NOT EXISTS notice_reads(uid INTEGER PRIMARY KEY REFERENCES users, lastId INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS picks(
 kind TEXT NOT NULL, target INTEGER NOT NULL, markedAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours')),
 PRIMARY KEY(kind,target)
);
CREATE TRIGGER IF NOT EXISTS review_notice AFTER INSERT ON logs WHEN NEW.action IN ('APPROVE','REJECT','WITHDRAW') BEGIN
 INSERT INTO notices(recipient,title,content)
 SELECT sellerId, CASE NEW.action WHEN 'APPROVE' THEN '商品已上架' WHEN 'REJECT' THEN '商品审核未通过' ELSE '商品已下架' END,
 '《'||name||'》'||CASE WHEN NEW.detail='' THEN '' ELSE ' · '||NEW.detail END FROM products WHERE id=NEW.target;
END;
CREATE TRIGGER IF NOT EXISTS user_notice AFTER INSERT ON logs WHEN NEW.action IN ('WARN','MUTE','BAN','DISABLE','ENABLE','RESTORE') BEGIN
 INSERT INTO notices(recipient,title,content) VALUES(NEW.target,CASE NEW.action WHEN 'WARN' THEN '社区提醒' WHEN 'MUTE' THEN '限时禁言' WHEN 'BAN' THEN '限时停用' WHEN 'DISABLE' THEN '账号停用' WHEN 'RESTORE' THEN '解除限制' ELSE '账号已启用' END,NEW.detail);
END;
CREATE TRIGGER IF NOT EXISTS report_notice AFTER INSERT ON logs WHEN NEW.action IN ('HANDLED','DISMISSED') BEGIN
 INSERT INTO notices(recipient,title,content) SELECT reporter,'举报处理结果',title||' · '||NEW.detail FROM reports WHERE id=NEW.target;
END;
CREATE TRIGGER IF NOT EXISTS post_notice AFTER INSERT ON logs WHEN NEW.action='DELETE_POST' BEGIN
 INSERT INTO notices(recipient,title,content) SELECT authorId,'帖子已移除',title||' · '||NEW.detail FROM posts WHERE id=NEW.target;
END;
CREATE TRIGGER IF NOT EXISTS clean_product_picks AFTER UPDATE OF status ON products WHEN NEW.status<>'ON_SALE' BEGIN
 DELETE FROM picks WHERE kind='RECOMMEND' AND target=NEW.id;
END;
CREATE TRIGGER IF NOT EXISTS clean_post_picks AFTER UPDATE OF removed ON posts WHEN NEW.removed=1 BEGIN
 DELETE FROM picks WHERE kind IN ('PIN','FEATURE') AND target=NEW.id;
END;
CREATE TABLE IF NOT EXISTS reporting(started TEXT PRIMARY KEY);
INSERT INTO reporting SELECT date('now','+8 hours') WHERE NOT EXISTS(SELECT 1 FROM reporting);
