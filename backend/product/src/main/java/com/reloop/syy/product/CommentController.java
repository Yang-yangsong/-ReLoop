package com.reloop.syy.product;

import static com.reloop.syy.core.Api.*;

import com.reloop.syy.core.*;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/productssyy/{id}/comments")
class CommentController {

  private final DeskMapper desk;
  private final ProductMapper products;
  private final ForumMapper db;
  private final ForumService forum;

  CommentController(ProductMapper products, ForumMapper db, ForumService forum, DeskMapper desk) {
    this.desk = desk;
    this.products = products;
    this.db = db;
    this.forum = forum;
  }

  private void publicItem(long id) {
    var p = products.get(id);
    require(p != null && List.of("ON_SALE", "LOCKED", "SOLD").contains(p.status()), 404, "商品未公开");
  }

  @GetMapping
  public Api<List<ForumMapper.Reply>> list(
    @PathVariable long id,
    @RequestParam(defaultValue = "9223372036854775807") long before
  ) {
    publicItem(id);
    return ok(db.comments(id, before));
  }

  @PostMapping
  public Api<Void> create(@PathVariable long id, @Valid @RequestBody ForumController.Response body) {
    publicItem(id);
    db.comment(id, Identity.id(), forum.author(), body.content().strip());
    return ok(null);
  }

  @org.springframework.transaction.annotation.Transactional
  @DeleteMapping("/{comment}")
  public Api<Void> remove(@PathVariable long id, @PathVariable long comment) {
    require(db.removeComment(id, comment, Identity.id(), Identity.admin()) == 1, 403, "只能删除自己的留言");
    if (Identity.admin()) desk.log(Identity.id(), "DELETE_COMMENT", comment, "商品 #" + id);
    return ok(null);
  }
}
