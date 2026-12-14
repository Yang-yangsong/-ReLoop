package com.reloop.syy.product;

import static com.reloop.syy.core.Api.require;

import com.reloop.syy.core.Identity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ForumService {

  private final ForumMapper db;
  private final UserClient users;
  private final ProductMapper products;

  ForumService(ForumMapper db, UserClient users, ProductMapper products) {
    this.db = db;
    this.users = users;
    this.products = products;
  }

  String author() {
    String name = users.nickname(Identity.id());
    require(name != null && !name.isBlank(), 403, "账号已停用");
    return name;
  }

  ForumMapper.Post post(long id, long viewer) {
    var post = db.get(id, viewer);
    require(post != null, 404, "帖子不存在或已被删除");
    return post;
  }

  @Transactional
  public ForumMapper.Post create(ForumController.Draft body, String name) {
    if (body.productId() != null) {
      var product = products.get(body.productId());
      require(product != null && "ON_SALE".equals(product.status()), 409, "只能关联在售商品");
    }
    db.create(Identity.id(), name, body);
    return post(db.latest(), Identity.id());
  }

  @Transactional
  public ForumMapper.Post like(long id, boolean on) {
    long user = Identity.id();
    post(id, user);
    if (on) db.like(id, user);
    else db.unlike(id, user);
    return post(id, user);
  }
}
