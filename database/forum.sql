USE reloop_product;
CREATE TABLE IF NOT EXISTS forum_post(
 id BIGINT PRIMARY KEY AUTO_INCREMENT, author_id BIGINT NOT NULL,
 author VARCHAR(32) NOT NULL, topic VARCHAR(15) NOT NULL,
 title VARCHAR(70) NOT NULL, content VARCHAR(1200) NOT NULL,
 product_id BIGINT, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX topic_feed(topic,id), INDEX author_posts(author_id,id),
 FOREIGN KEY(product_id) REFERENCES product(id)
);
CREATE TABLE IF NOT EXISTS forum_reply(
 id BIGINT PRIMARY KEY AUTO_INCREMENT, post_id BIGINT NOT NULL, author_id BIGINT NOT NULL,
 author VARCHAR(32) NOT NULL, content VARCHAR(500) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX reply_feed(post_id,id),
 FOREIGN KEY(post_id) REFERENCES forum_post(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS forum_like(
 post_id BIGINT NOT NULL,user_id BIGINT NOT NULL,PRIMARY KEY(post_id,user_id),
 FOREIGN KEY(post_id) REFERENCES forum_post(id) ON DELETE CASCADE
);
INSERT IGNORE INTO forum_post(id,author_id,author,topic,title,content,product_id) VALUES
 (1,4,'南南','问答','宿舍桌面只有八十厘米，怎么摆？','显示器支架占了大半张桌子，想给手账和台灯留点地方。大家都怎么收纳？',5),
 (2,2,'森森','分享','毕业前，拍完最后一卷胶片','第一张是刚来学校时的校门，最后一张留给明天的寝室合照。你们会把最后一张留给哪里？',2),
 (3,3,'小唐','求购','想收一副自习室用的耳机','预算 300 元以内，耳罩可以更换。最好能在图书馆附近当面试一下。',NULL),
 (4,4,'南南','分享','把旧书里的便签留给下一个人','翻到上届同学写的「这题别急，画个图」。我在下一页也添了一句。',4),
 (5,2,'森森','问答','第一次拍胶卷，傍晚去哪里取景？','周末带一卷 400 度胶卷走走，想拍逆光下的树和球场。有没有喜欢的机位？',NULL);
INSERT IGNORE INTO forum_reply(id,post_id,author_id,author,content) VALUES
 (1,5,3,'小唐','去西操场看台吧，日落前半小时，光正好穿过球网。'),
 (2,5,4,'南南','艺术楼的连廊也很好，记得给最后一格留个位置。'),
 (3,4,2,'森森','下次我也夹一张校园明信片进去。'),
 (4,1,3,'小唐','把灯放在小层架上，底下正好可以收键盘。'),
 (5,2,4,'南南','我会拍从寝室看出去的那扇窗。');
