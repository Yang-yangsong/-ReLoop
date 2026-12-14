package com.reloop.syy.order;

import static com.reloop.syy.core.Api.require;

import com.reloop.syy.core.Identity;
import feign.FeignException;
import java.math.BigDecimal;
import java.util.UUID;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@FeignClient(name = "reloop-user")
interface UserClient {
  @GetMapping("/internal/userssyy/{id}/active")
  boolean active(@PathVariable("id") long id);
}

@FeignClient(name = "reloop-product")
interface ProductClient {
  record Snapshot(
    String orderId,
    long productId,
    long buyerId,
    String outcome,
    String name,
    BigDecimal price,
    long sellerId
  ) {}

  @PostMapping("/internal/productssyy/{id}/lock/{key}")
  Snapshot lock(
    @PathVariable("id") long id,
    @PathVariable("key") String key,
    @RequestParam("buyer") long buyer
  );

  @GetMapping("/internal/productssyy/locks/{key}")
  Snapshot lookup(@PathVariable("key") String key);

  @PutMapping("/internal/productssyy/{id}/finish/{key}")
  void finish(
    @PathVariable("id") long id,
    @PathVariable("key") String key,
    @RequestParam("sold") boolean sold
  );

  @PutMapping("/internal/productssyy/{id}/abort/{key}")
  void abort(@PathVariable("id") long id, @PathVariable("key") String key, @RequestParam("buyer") long buyer);
}

@Service
class TradeService {

  private static final org.slf4j.Logger log = LoggerFactory.getLogger(TradeService.class);
  private final TradeMapper db;
  private final UserClient users;
  private final ProductClient products;

  TradeService(TradeMapper db, UserClient users, ProductClient products) {
    this.db = db;
    this.users = users;
    this.products = products;
  }

  // 每个本地步骤单独提交。远程超时后保留中间态，以便重启后核对。
  TradeMapper.Trade create(long product, String key) {
    long buyer = Identity.id();
    require(users.active(buyer), 403, "账号已停用");
    String id = UUID.randomUUID().toString();
    try {
      db.prepare(id, buyer, product, key);
    } catch (DuplicateKeyException e) {
      var old = db.replay(buyer, key);
      require(
        old != null && old.productId() == product && !"FAILED".equals(old.status()),
        409,
        "请更换请求标识"
      );
      require(!"CREATING".equals(old.status()), 409, "正在核对，请稍后刷新订单");
      return old;
    }
    ProductClient.Snapshot snapshot;
    try {
      snapshot = products.lock(product, id, buyer);
    } catch (FeignException e) {
      if (e.status() == 403 || e.status() == 404 || e.status() == 409) {
        db.change(id, "CREATING", "FAILED");
        throw new ResponseStatusException(
          HttpStatus.valueOf(e.status()),
          switch (e.status()) {
            case 403 -> "不能购买自己发布的商品";
            case 404 -> "商品不存在";
            default -> "商品已被预订或下架";
          }
        );
      }
      log.warn("待核对下单结果 {} HTTP {}", id, e.status());
      throw e;
    }
    require(
      snapshot != null &&
        "LOCKED".equals(snapshot.outcome()) &&
        id.equals(snapshot.orderId()) &&
        buyer == snapshot.buyerId() &&
        product == snapshot.productId(),
      503,
      "订单状态待核对"
    );
    require(db.save(snapshot) == 1, 409, "订单已处理");
    return db.get(id);
  }

  TradeMapper.Trade get(String id) {
    var order = db.get(id);
    require(order != null, 404, "订单不存在");
    long actor = Identity.id();
    require(
      Identity.admin() || actor == order.buyerId() || Long.valueOf(actor).equals(order.sellerId()),
      403,
      "无权查看订单"
    );
    return order;
  }

  TradeMapper.Trade finish(String id, boolean sold) {
    var order = get(id);
    long actor = Identity.id();
    require(
      actor == order.buyerId() || (!sold && Long.valueOf(actor).equals(order.sellerId())),
      403,
      "无权执行此操作"
    );
    String action = sold ? "CONFIRMING" : "CANCELLING";
    require(db.change(id, "PENDING", action) == 1, 409, "订单已处理或正在处理中");
    products.finish(order.productId(), id, sold);
    db.change(id, action, sold ? "COMPLETED" : "CANCELLED");
    return db.get(id);
  }

  @Scheduled(fixedDelay = 15000)
  void reconcile() {
    for (var order : db.unfinished()) {
      try {
        recover(order);
      } catch (RuntimeException e) {
        log.warn("订单 {} 待再次核对 {}", order.id(), e.getClass().getSimpleName());
      }
    }
  }

  void recover(TradeMapper.Trade order) {
    String id = order.id();
    var current = products.lookup(id);
    if (
      "CREATING".equals(order.status()) || ("CANCELLING".equals(order.status()) && order.sellerId() == null)
    ) {
      if ("CREATING".equals(order.status()) && db.change(id, "CREATING", "CANCELLING") != 1) return;
      // 订单未成功保存，先封存请求号，避免迟到的锁定请求重新占用商品。
      products.abort(order.productId(), id, order.buyerId());
      db.change(id, "CANCELLING", "FAILED");
    } else if (current != null) {
      boolean sold = "CONFIRMING".equals(order.status());
      if ("LOCKED".equals(current.outcome())) products.finish(order.productId(), id, sold);
      else require((sold ? "SOLD" : "RELEASED").equals(current.outcome()), 409, "交易记录不一致");
      db.change(id, order.status(), sold ? "COMPLETED" : "CANCELLED");
    }
  }
}
