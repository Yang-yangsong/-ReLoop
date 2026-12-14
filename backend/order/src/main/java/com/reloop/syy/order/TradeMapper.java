package com.reloop.syy.order;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
interface TradeMapper {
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
