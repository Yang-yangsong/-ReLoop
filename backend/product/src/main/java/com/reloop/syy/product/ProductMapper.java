package com.reloop.syy.product;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
interface ProductMapper {
  record Product(
    long id,
    long sellerId,
    long categoryId,
    String name,
    String description,
    BigDecimal price,
    String image,
    String quality,
    String location,
    String status,
    LocalDateTime createdAt
  ) {}

  record Category(long id, String name) {}

  record Snapshot(
    String orderId,
    long productId,
    long buyerId,
    String outcome,
    String name,
    BigDecimal price,
    long sellerId
  ) {}

  String fields = "id,seller_id,category_id,name,description,price,image,quality,location,status,created_at";

  @Select("SELECT " + fields + " FROM product WHERE id=#{id} AND status!='DELETED'")
  Product get(long id);

  @Select(
    "SELECT " +
      fields +
      " FROM product WHERE id IN (" +
      "SELECT MIN(id) FROM product WHERE status='ON_SALE' AND image NOT LIKE '%.jpg' GROUP BY image" +
      ") ORDER BY id DESC LIMIT 60"
  )
  List<Product> showcase();

  @Select("""
    <script>
    SELECT COUNT(*) FROM product WHERE status='ON_SALE'
    <if test="category!=null"> AND category_id=#{category}</if>
    <if test="query!=null"> AND LOCATE(#{query},name)>0</if>
    </script>
    """)
  long marketCount(Long category, String query);

  @Select(
    """
    <script>
    SELECT id,seller_id,category_id,name,description,price,image,quality,location,status,created_at
    FROM product WHERE status!='DELETED'
    <if test="status!=null"> AND status=#{status}</if>
    <if test="seller!=null"> AND seller_id=#{seller}</if>
    <if test="category!=null"> AND category_id=#{category}</if>
    <if test="query!=null"> AND LOCATE(#{query},name)>0</if>
    <if test="min!=null"> AND price &gt;= #{min}</if>
    <if test="max!=null"> AND price &lt;= #{max}</if>
    ORDER BY
    <choose>
      <when test="sort=='low'">price ASC,</when>
      <when test="sort=='high'">price DESC,</when>
    </choose>
    created_at DESC,id DESC LIMIT #{size} OFFSET #{offset}
    </script>
    """
  )
  List<Product> list(
    String status,
    Long seller,
    Long category,
    String query,
    BigDecimal min,
    BigDecimal max,
    String sort,
    int size,
    int offset
  );

  @Insert(
    """
    INSERT INTO product(seller_id,category_id,name,description,price,image,quality,location)
    VALUES(#{seller},#{p.categoryId},#{p.name},#{p.description},#{p.price},#{p.image},#{p.quality},#{p.location})
    """
  )
  void create(long seller, ProductService.Draft p);

  @Select("SELECT LAST_INSERT_ID()")
  long latest();

  @Update(
    """
    UPDATE product SET category_id=#{p.categoryId},name=#{p.name},description=#{p.description},
      price=#{p.price},image=#{p.image},quality=#{p.quality},location=#{p.location},status='PENDING'
    WHERE id=#{id} AND seller_id=#{seller} AND status IN ('PENDING','OFFLINE','ON_SALE')
    """
  )
  int edit(long id, long seller, ProductService.Draft p);

  @Insert(
    """
    INSERT INTO admin_event(actor,action,target,detail)
    SELECT #{seller},'RESUBMIT',#{id},'' FROM DUAL WHERE EXISTS(
      SELECT 1 FROM admin_event WHERE target=#{id} AND action IN ('WITHDRAW','REJECT'))
    """
  )
  void resubmitted(long id, long seller);

  @Update("UPDATE product SET status=#{status} WHERE id=#{id} AND status='PENDING'")
  int audit(long id, String status);

  @Update(
    """
    UPDATE product SET status=#{status} WHERE id=#{id} AND seller_id=#{seller}
    AND (status IN ('PENDING','ON_SALE') OR (status='OFFLINE' AND #{status}='DELETED'))
    """
  )
  int remove(long id, long seller, String status);

  @Select("SELECT id,name FROM product_category ORDER BY id")
  List<Category> categories();

  @Insert("INSERT INTO product_category(name) VALUES(#{name})")
  void category(String name);

  @Update(
    """
    UPDATE product SET status='LOCKED',lock_order=#{orderId}
    WHERE id=#{id} AND status='ON_SALE' AND seller_id!=#{buyer}
    """
  )
  int lock(long id, String orderId, long buyer);

  @Insert(
    """
    INSERT INTO product_transition(order_id,product_id,buyer_id,outcome,name,price,seller_id)
    SELECT lock_order,id,#{buyer},'LOCKED',name,price,seller_id FROM product WHERE id=#{id}
    """
  )
  void save(long id, long buyer);

  @Select(
    "SELECT order_id,product_id,buyer_id,outcome,name,price,seller_id FROM product_transition WHERE order_id=#{key}"
  )
  Snapshot lookup(String key);

  @Update(
    """
    UPDATE product SET status=#{status},lock_order=NULL
    WHERE id=#{id} AND status='LOCKED' AND lock_order=#{key}
    """
  )
  int finish(long id, String key, String status);

  @Update("UPDATE product_transition SET outcome=#{outcome} WHERE order_id=#{key} AND outcome='LOCKED'")
  int result(String key, String outcome);

  @Insert(
    """
    INSERT INTO product_transition(order_id,product_id,buyer_id,outcome,name,price,seller_id)
    VALUES(#{key},#{id},#{buyer},'RELEASED','',0,0)
    ON DUPLICATE KEY UPDATE order_id=order_id
    """
  )
  void fence(long id, String key, long buyer);
}
