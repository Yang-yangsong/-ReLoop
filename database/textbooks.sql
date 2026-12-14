USE reloop_product;
-- 只替换旧版在售样例。保留自行编辑过的商品和既有交易记录。
UPDATE product SET name='微服务实训教材三册', description='《SpringBoot 微服务设计及工程实践（微课版）》《计算机操作系统》（第4版）和《软件工程》（第4版）一起出。封面和目录可以放大看。'
WHERE id=4 AND seller_id=2 AND category_id=2 AND image='books' AND status='ON_SALE'
  AND name='设计基础书籍三册' AND description='个人收藏的设计书，少量铅笔笔记，三本一起出。';
