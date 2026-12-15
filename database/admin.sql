-- 保留原站数据。各服务只访问自己的库，管理端按时间合并操作记录。
USE reloop_user;
CREATE TABLE IF NOT EXISTS admin_event (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, actor BIGINT NOT NULL,
 action VARCHAR(32) NOT NULL, target BIGINT NOT NULL,
 detail VARCHAR(320) NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX timeline(created_at,id), INDEX by_target(target,action,id)
);
USE reloop_product;
CREATE TABLE IF NOT EXISTS admin_event (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, actor BIGINT NOT NULL,
 action VARCHAR(32) NOT NULL, target BIGINT NOT NULL,
 detail VARCHAR(320) NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX timeline(created_at,id), INDEX by_target(target,action,id)
);
CREATE TABLE IF NOT EXISTS content_report (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, reporter BIGINT NOT NULL,
 kind ENUM('PRODUCT','POST') NOT NULL, target BIGINT NOT NULL,
 title VARCHAR(70) NOT NULL, reason VARCHAR(240) NOT NULL,
 state ENUM('OPEN','HANDLED','DISMISSED') NOT NULL DEFAULT 'OPEN',
 decision VARCHAR(240), reviewer BIGINT, reviewed_at DATETIME(3),
 created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
 active TINYINT GENERATED ALWAYS AS (IF(state='OPEN',1,NULL)) STORED,
 UNIQUE KEY one_pending(reporter,kind,target,active), INDEX queue(state,id)
);
