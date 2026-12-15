package com.reloop.syy.order;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
interface TradeMapper {
  record Summary(
    long total,
    long completed,
    long pending,
    long cancelled,
    BigDecimal volume,
    java.time.LocalDate today
  ) {}

  @Select(
    """
    SELECT COUNT(*) total,COALESCE(SUM(status='COMPLETED'),0) completed,
    COALESCE(SUM(status='PENDING'),0) pending,COALESCE(SUM(status='CANCELLED'),0) cancelled,
    COALESCE(SUM(IF(status='COMPLETED',price,0)),0) volume,CURDATE() today FROM trade_order
    """
  )
  Summary summary();

  record Day(java.time.LocalDate day, long completed, BigDecimal volume) {}

  @Select(
    """
    SELECT DATE(updated_at) day,COUNT(*) completed,SUM(price) volume FROM trade_order
    WHERE status='COMPLETED' AND updated_at>=CURDATE()-INTERVAL 6 DAY
    GROUP BY DATE(updated_at) ORDER BY day
    """
  )
  List<Day> week();

  record Trade(
    String id,
    long buyerId,
    long productId,
    Long sellerId,
    String productName,
    BigDecimal price,
    String status,
    LocalDateTime createdAt
  ) {}

  String FIELDS = "id,buyer_id,product_id,seller_id,product_name,price,status,created_at";

  @Insert(
    "INSERT INTO trade_order(id,buyer_id,product_id,request_key,status) VALUES(#{id},#{buyer},#{product},#{key},'CREATING')"
  )
  void prepare(String id, long buyer, long product, String key);

  @Select(
    "SELECT " +
      FIELDS +
      " FROM trade_order WHERE (#{state}='' OR status=#{state}) AND (#{q}='' OR LOCATE(#{q},id)>0 OR LOCATE(#{q},product_name)>0 OR CAST(product_id AS CHAR)=#{q}) ORDER BY created_at DESC,id LIMIT 13 OFFSET #{offset}"
  )
  List<Trade> search(String q, String state, int offset);

  @Select("SELECT " + FIELDS + " FROM trade_order WHERE id=#{id}")
  Trade get(String id);

  @Select("SELECT " + FIELDS + " FROM trade_order WHERE buyer_id=#{buyer} AND request_key=#{key}")
  Trade replay(long buyer, String key);

  @Update(
    """
    UPDATE trade_order SET status='PENDING',seller_id=#{s.sellerId},product_name=#{s.name},price=#{s.price}
    WHERE id=#{s.orderId} AND status='CREATING'
    """
  )
  int save(@Param("s") ProductClient.Snapshot s);

  @Update("UPDATE trade_order SET status=#{next} WHERE id=#{id} AND status=#{current}")
  int change(String id, String current, String next);

  @Select(
    """
    SELECT id,buyer_id,product_id,seller_id,product_name,price,status,created_at
    FROM trade_order WHERE (#{admin} OR buyer_id=#{actor} OR seller_id=#{actor})
    AND (#{buyer} IS NULL OR buyer_id=#{buyer}) AND (#{seller} IS NULL OR seller_id=#{seller})
    AND status!='FAILED' ORDER BY created_at DESC,id LIMIT 40 OFFSET #{offset}
    """
  )
  List<Trade> list(boolean admin, long actor, Long buyer, Long seller, int offset);

  @Select(
    "SELECT " +
      FIELDS +
      " FROM trade_order WHERE status IN ('CREATING','CANCELLING','CONFIRMING') " +
      "AND updated_at < NOW()-INTERVAL 20 SECOND ORDER BY updated_at LIMIT 30"
  )
  List<Trade> unfinished();
}
