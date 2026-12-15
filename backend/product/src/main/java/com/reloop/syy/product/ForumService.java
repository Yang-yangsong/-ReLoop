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
    var pictures = body.images() == null ? java.util.List.<String>of() : body.images();
    for (String key : pictures) require(db.owned(key, Identity.id()) == 1, 403, "请使用本人上传的图片");
    if (body.sourceId() != null) post(body.sourceId(), Identity.id());
    db.create(Identity.id(), name, body);
    long id = db.latest();
    if (!pictures.isEmpty() || body.sourceId() != null) db.card(
      id,
      String.join(",", pictures),
      body.sourceId()
    );
    return post(id, Identity.id());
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
