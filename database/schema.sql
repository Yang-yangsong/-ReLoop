USE reloop_user;
CREATE TABLE IF NOT EXISTS sys_user (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(32) NOT NULL UNIQUE,
  nickname VARCHAR(32) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- 展示账号不可登录，真实管理员由用户服务按本地配置创建。
INSERT IGNORE INTO sys_user (id,username,nickname,password_hash)
VALUES (1,'studio','转场编辑部','!'), (2,'mori','森森','!'), (3,'tang','小唐','!'), (4,'nana','南南','!');

USE reloop_product;
CREATE TABLE IF NOT EXISTS product_category (
  id BIGINT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(20) NOT NULL UNIQUE
);
INSERT IGNORE INTO product_category VALUES (1,'数码'),(2,'书籍'),(3,'生活'),(4,'运动'),(5,'穿搭'),(6,'兴趣'),(7,'影像');
CREATE TABLE IF NOT EXISTS product (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  seller_id BIGINT NOT NULL,
  category_id BIGINT NOT NULL,
  name VARCHAR(70) NOT NULL,
  description VARCHAR(1500) NOT NULL,
  price DECIMAL(10,2) NOT NULL CHECK (price > 0),
  image VARCHAR(180) NOT NULL,
  quality VARCHAR(12) NOT NULL,
  location VARCHAR(40) NOT NULL,
  status ENUM('PENDING','ON_SALE','LOCKED','SOLD','OFFLINE','DELETED') NOT NULL DEFAULT 'PENDING',
  lock_order CHAR(36) UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX market(status,category_id,price), INDEX seller(seller_id,status),
  CONSTRAINT category_fk FOREIGN KEY(category_id) REFERENCES product_category(id),
  CHECK ((status='LOCKED') = (lock_order IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS product_transition (
  order_id CHAR(36) PRIMARY KEY, product_id BIGINT NOT NULL, buyer_id BIGINT NOT NULL,
  outcome ENUM('LOCKED','RELEASED','SOLD') NOT NULL,
  name VARCHAR(70) NOT NULL, price DECIMAL(10,2) NOT NULL, seller_id BIGINT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
INSERT IGNORE INTO product(id,seller_id,category_id,name,description,price,image,quality,location,status) VALUES
(1,2,1,'头戴式降噪耳机 · 橘色','耳罩柔软，图书馆自习用过几次。带原装收纳袋和充电线，见面可以试听。',269,'phones','九成新','图书馆南门','ON_SALE'),
(2,3,7,'复古银黑便携相机','小巧的随身相机，快门和闪光灯正常。附电池和腕带，适合记录校园生活。',428,'camera','九成新','东区食堂','ON_SALE'),
(3,4,5,'帆布双肩包 · 苔藓绿','可以装下 14 寸电脑，侧袋能放水杯，肩带可调。有轻微使用痕迹。',68,'bag','八成新','教学楼下','ON_SALE'),
(4,2,2,'微服务实训教材三册','《SpringBoot 微服务设计及工程实践（微课版）》《计算机操作系统》（第4版）和《软件工程》（第4版）一起出。封面和目录可以放大看。',45,'books','九成新','图书馆','ON_SALE'),
(5,3,3,'奶油白蘑菇台灯','暖光阅读灯，宿舍搬家闲置，灯罩没有划痕。',59,'lamp','几乎全新','西区宿舍','ON_SALE'),
(6,4,4,'室内训练篮球','七号球，抓握感很好，毕业带不走了。',79,'ball','八成新','体育馆','ON_SALE'),
(7,3,6,'黑胶唱片与纸套','唱片收藏，纸套边缘有些磨损，可以当面检查。',39,'vinyl','九成新','艺术楼','ON_SALE'),
(8,4,3,'大容量随行杯 · 海盐蓝','抽奖得到的保温杯，未使用。',35,'cup','全新','东区食堂','ON_SALE');

-- 影像专题。仅当标题不存在时插入，兼容已经创建订单的旧开发库。
INSERT INTO product(seller_id,category_id,name,description,price,image,quality,location,status)
SELECT 3,7,'手动定焦镜头 50mm F1.8','金属镜身，手动对焦顺畅，镜片通透。附前后盖，欢迎带机身当面试镜。',315,'lens','九成新','艺术楼门口','ON_SALE'
WHERE NOT EXISTS (SELECT 1 FROM product WHERE name='手动定焦镜头 50mm F1.8');
INSERT INTO product(seller_id,category_id,name,description,price,image,quality,location,status)
SELECT 4,7,'日光彩负胶卷 400','35 mm 彩色负片，36 张，未拆封，适合晴天出游。',55,'film','全新','图书馆西门','ON_SALE'
WHERE NOT EXISTS (SELECT 1 FROM product WHERE name='日光彩负胶卷 400');

USE reloop_order;
CREATE TABLE IF NOT EXISTS trade_order (
  id CHAR(36) PRIMARY KEY,
  request_key VARCHAR(64) NOT NULL, buyer_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL, seller_id BIGINT, product_name VARCHAR(70), price DECIMAL(10,2),
  status ENUM('CREATING','PENDING','CANCELLING','CONFIRMING','CANCELLED','COMPLETED','FAILED') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY repeat_request(buyer_id,request_key),
  INDEX buyer(buyer_id,created_at), INDEX seller(seller_id,created_at), INDEX recovery(status,updated_at)
);
