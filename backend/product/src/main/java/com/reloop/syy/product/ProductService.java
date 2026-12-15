package com.reloop.syy.product;

import static com.reloop.syy.core.Api.require;

import com.reloop.syy.core.Identity;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@FeignClient(name = "reloop-user")
interface UserClient {
  @GetMapping("/internal/userssyy/{id}/nickname")
  String nickname(@PathVariable("id") long id);

  @GetMapping("/internal/userssyy/{id}/active")
  boolean active(@PathVariable("id") long id);
}

@Service
class ProductService {

  private final ProductMapper db;
  private final UserClient users;

  ProductService(ProductMapper db, UserClient users) {
    this.db = db;
    this.users = users;
  }

  record Draft(
    @NotBlank @Size(max = 70) String name,
    @NotBlank @Size(max = 1500) String description,
    @Positive long categoryId,
    @NotNull @Positive @Digits(integer = 8, fraction = 2) BigDecimal price,
    @NotBlank
    @Pattern(
      regexp = "phones|camera|film|lens|bag|books|lamp|ball|vinyl|cup|binoculars|pencils|tote|instant|mouse|skate|speaker|notebook|cap|console|mug|clock|racket|radio|keyboard|cassette|[a-f0-9-]{36}[.]jpg"
    )
    String image,
    @NotBlank @Size(max = 12) String quality,
    @NotBlank @Size(max = 40) String location
  ) {}

  void checkSeller() {
    require(users.active(Identity.id()), 403, "账号已停用");
  }

  @Transactional
  public ProductMapper.Product publish(Long id, Draft draft) {
    require(
      db
        .categories()
        .stream()
        .anyMatch(c -> c.id() == draft.categoryId()),
      400,
      "分类不存在"
    );
    if (id == null) {
      db.create(Identity.id(), draft);
      id = db.latest();
    } else {
      require(db.edit(id, Identity.id(), draft) == 1, 409, "请检查商品归属和状态");
      db.resubmitted(id, Identity.id());
    }
    return db.get(id);
  }

  @Transactional
  public ProductMapper.Snapshot lock(long id, String key, long buyer) {
    var previous = db.lookup(key);
    if (previous != null) {
      require(previous.buyerId() == buyer && previous.productId() == id, 409, "请求冲突");
      return previous;
    }
    var item = db.get(id);
    require(item != null, 404, "商品不存在");
    require(item.sellerId() != buyer, 403, "不能购买自己的商品");
    require(db.lock(id, key, buyer) == 1, 409, "该商品已不可购买");
    db.save(id, buyer);
    return db.lookup(key);
  }

  @Transactional
  public void abort(long id, String key, long buyer) {
    db.fence(id, key, buyer);
    var snapshot = db.lookup(key);
    require(snapshot.buyerId() == buyer && snapshot.productId() == id, 409, "无法补偿不匹配的订单");
    finish(id, key, false);
  }

  @Transactional
  public void finish(long id, String key, boolean sold) {
    String outcome = sold ? "SOLD" : "RELEASED";
    var previous = db.lookup(key);
    require(previous != null && previous.productId() == id, 409, "锁定记录不匹配");
    if (outcome.equals(previous.outcome())) return;
    require(db.finish(id, key, sold ? "SOLD" : "ON_SALE") == 1, 409, "仅能变更本订单锁定的商品");
    require(db.result(key, outcome) == 1, 409, "商品状态已变更");
  }
}
