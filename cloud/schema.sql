CREATE TABLE users (
 id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, nickname TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'USER', enabled INTEGER NOT NULL DEFAULT 1,
 salt TEXT, digest TEXT, bio TEXT DEFAULT '', revision INTEGER DEFAULT 0,
 createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours'))
);
CREATE TABLE sessions (digest TEXT PRIMARY KEY, uid INTEGER REFERENCES users, expires INTEGER);
CREATE INDEX expiry ON sessions(expires);
CREATE TABLE limits (key TEXT PRIMARY KEY, hits INTEGER, expires INTEGER);
CREATE INDEX expiry_limits ON limits(expires);
CREATE TABLE media (id TEXT PRIMARY KEY, owner INTEGER REFERENCES users, jpeg BLOB NOT NULL);
CREATE TABLE follows (fan INTEGER REFERENCES users, person INTEGER REFERENCES users, PRIMARY KEY(fan,person));
CREATE INDEX fans ON follows(person);
CREATE TABLE categories (id INTEGER PRIMARY KEY, name TEXT UNIQUE);
CREATE TABLE products (
 id INTEGER PRIMARY KEY, sellerId INTEGER REFERENCES users, categoryId INTEGER REFERENCES categories,
 name TEXT, description TEXT, price REAL CHECK(price>0), image TEXT, quality TEXT, location TEXT,
 status TEXT DEFAULT 'PENDING', lockOrder TEXT, sample INTEGER DEFAULT 0,
 createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours'))
);
CREATE INDEX market ON products(status,id);
CREATE INDEX seller ON products(sellerId,id);
CREATE TABLE orders (
 id TEXT PRIMARY KEY, buyerId INTEGER REFERENCES users, sellerId INTEGER REFERENCES users, productId INTEGER REFERENCES products,
 productName TEXT, price REAL, requestKey TEXT, status TEXT DEFAULT 'PENDING',
 createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours')), finishedAt TEXT,
 UNIQUE(buyerId,requestKey)
);
CREATE INDEX seller_orders ON orders(sellerId,createdAt);
CREATE TRIGGER reserve AFTER INSERT ON orders BEGIN
 UPDATE products SET status='LOCKED',lockOrder=NEW.id WHERE id=NEW.productId AND status='ON_SALE';
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'item unavailable') END;
END;
CREATE TRIGGER settle AFTER UPDATE OF status ON orders BEGIN
 UPDATE products SET lockOrder=NULL,status=CASE NEW.status WHEN 'COMPLETED' THEN 'SOLD' ELSE 'ON_SALE' END
 WHERE id=NEW.productId AND lockOrder=NEW.id AND status='LOCKED';
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'invalid lock') END;
END;
CREATE TABLE posts (
 id INTEGER PRIMARY KEY AUTOINCREMENT, authorId INTEGER REFERENCES users, topic TEXT,title TEXT,content TEXT,
 productId INTEGER REFERENCES products,sourceId INTEGER REFERENCES posts,pictures TEXT,removed INTEGER DEFAULT 0,
 createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours'))
);
CREATE INDEX author_posts ON posts(authorId,id);
CREATE TABLE likes (postId INTEGER REFERENCES posts, uid INTEGER REFERENCES users, PRIMARY KEY(postId,uid));
CREATE TABLE replies (
 id INTEGER PRIMARY KEY AUTOINCREMENT, postId INTEGER REFERENCES posts, authorId INTEGER REFERENCES users, content TEXT,
 createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours'))
);
CREATE INDEX post_replies ON replies(postId,id);
CREATE TABLE comments (
 id INTEGER PRIMARY KEY AUTOINCREMENT, productId INTEGER REFERENCES products, authorId INTEGER REFERENCES users, content TEXT,
 createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours'))
);
CREATE INDEX product_comments ON comments(productId,id);
CREATE TABLE messages (
 id INTEGER PRIMARY KEY, sender INTEGER REFERENCES users,recipient INTEGER REFERENCES users,nonce TEXT,postId INTEGER REFERENCES posts,
 content TEXT, seen INTEGER DEFAULT 0, createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours')),
 UNIQUE(sender,nonce)
);
CREATE INDEX sent ON messages(sender,id);
CREATE INDEX received ON messages(recipient,id);
CREATE TABLE reports (
 id INTEGER PRIMARY KEY,reporter INTEGER REFERENCES users,kind TEXT,target INTEGER,title TEXT,reason TEXT,
 state TEXT DEFAULT 'OPEN',decision TEXT,reviewer INTEGER,reviewedAt TEXT,
 createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours'))
);
CREATE UNIQUE INDEX one_open ON reports(reporter,kind,target) WHERE state='OPEN';
CREATE TABLE logs (
 id INTEGER PRIMARY KEY,actor INTEGER,target INTEGER,action TEXT,detail TEXT,source TEXT,
 createdAt TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%f','now','+8 hours'))
);
