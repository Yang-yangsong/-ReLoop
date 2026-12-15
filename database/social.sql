-- 仅增加社交业务表，保留旧版用户、商品、订单及帖子。
USE reloop_user;
CREATE TABLE IF NOT EXISTS campus_profile (
 user_id BIGINT PRIMARY KEY, bio VARCHAR(140) NOT NULL DEFAULT '',
 avatar MEDIUMBLOB, revision INT NOT NULL DEFAULT 0,
 FOREIGN KEY(user_id) REFERENCES sys_user(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS campus_follow (
 follower BIGINT NOT NULL, followed BIGINT NOT NULL,
 created_at DATETIME(6) DEFAULT CURRENT_TIMESTAMP(6),
 PRIMARY KEY(follower,followed), INDEX by_author(followed,follower),
 FOREIGN KEY(follower) REFERENCES sys_user(id), FOREIGN KEY(followed) REFERENCES sys_user(id),
 CHECK (follower <> followed)
);
CREATE TABLE IF NOT EXISTS direct_message (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, sender BIGINT NOT NULL, recipient BIGINT NOT NULL,
 content VARCHAR(1000) NOT NULL, post_id BIGINT, nonce CHAR(36) NOT NULL,
 created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), seen BOOLEAN NOT NULL DEFAULT FALSE,
 UNIQUE KEY send_once(sender,nonce), INDEX sent(sender,recipient,id), INDEX received(recipient,sender,id),
 INDEX unread(recipient,seen,id),
 FOREIGN KEY(sender) REFERENCES sys_user(id), FOREIGN KEY(recipient) REFERENCES sys_user(id),
 CHECK (sender <> recipient)
);

USE reloop_product;
CREATE TABLE IF NOT EXISTS product_comment (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, product_id BIGINT NOT NULL, author_id BIGINT NOT NULL,
 author VARCHAR(32) NOT NULL, content VARCHAR(500) NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
 INDEX messages(product_id,id), FOREIGN KEY(product_id) REFERENCES product(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS forum_card (
 post_id BIGINT PRIMARY KEY, pictures VARCHAR(255) NOT NULL DEFAULT '', source_id BIGINT,
 FOREIGN KEY(post_id) REFERENCES forum_post(id) ON DELETE CASCADE,
 FOREIGN KEY(source_id) REFERENCES forum_post(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS forum_upload (
 filename CHAR(40) PRIMARY KEY, user_id BIGINT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
