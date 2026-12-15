package com.reloop.syy.product;

import static com.reloop.syy.core.Api.*;

import com.reloop.syy.core.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/productssyy")
class DeskController {

  private final DeskMapper db;
  private final ProductMapper products;
  private final ForumService forum;

  DeskController(DeskMapper db, ProductMapper products, ForumService forum) {
    this.db = db;
    this.products = products;
    this.forum = forum;
  }

  @GetMapping("/admin/summary")
  public Api<DeskMapper.Counts> summary() {
    Identity.checkAdmin();
    return ok(db.counts());
  }

  @GetMapping("/admin/goods")
  public Api<List<ProductMapper.Product>> goods(
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "PENDING") String state,
    @RequestParam(defaultValue = "1") int page
  ) {
    Identity.checkAdmin();
    check(q, page);
    require(List.of("PENDING", "ON_SALE", "OFFLINE", "SOLD", "LOCKED").contains(state), 400, "商品状态无效");
    return ok(products.list(state, null, null, q.strip(), null, null, "new", 13, (page - 1) * 12));
  }

  @GetMapping("/admin/posts")
  public Api<List<ForumMapper.Post>> posts(
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "") String topic,
    @RequestParam(defaultValue = "1") int page
  ) {
    Identity.checkAdmin();
    check(q, page);
    return ok(db.posts(q.strip(), topic, Identity.id(), (page - 1) * 12));
  }

  private void check(String q, int page) {
    require(page > 0 && page <= 100000 && q.length() <= 70, 400, "查询条件无效");
  }

  @GetMapping("/admin/logs")
  public Api<List<DeskMapper.Event>> logs(@RequestParam(defaultValue = "9223372036854775807") long before) {
    Identity.checkAdmin();
    return ok(db.logs(before));
  }

  @GetMapping("/reviews/mine")
  public Api<List<DeskMapper.Note>> notices() {
    return ok(db.notices(Identity.id()));
  }

  record Reason(@NotBlank @Size(max = 240) String reason) {}

  @PutMapping("/admin/{id}/withdraw")
  @Transactional
  public Api<Void> withdraw(@PathVariable long id, @Valid @RequestBody Reason body) {
    Identity.checkAdmin();
    require(db.withdraw(id) == 1, 409, "仅能下架在售商品，预订中的商品请先核对订单");
    db.log(Identity.id(), "WITHDRAW", id, body.reason().strip());
    return ok(null);
  }

  record Complaint(
    @NotNull @Pattern(regexp = "PRODUCT|POST") String kind,
    @Positive long target,
    @NotBlank @Size(max = 240) String reason
  ) {}

  @PostMapping("/reports")
  public Api<Void> report(@Valid @RequestBody Complaint body) {
    long me = Identity.id();
    forum.author();
    String title;
    if (body.kind().equals("POST")) {
      var post = forum.post(body.target(), me);
      require(post.authorId() != me, 400, "不能举报自己的帖子");
      title = post.title();
    } else {
      var p = products.get(body.target());
      require(p != null && List.of("ON_SALE", "SOLD", "LOCKED").contains(p.status()), 404, "商品未公开");
      require(p.sellerId() != me, 400, "不能举报自己的商品");
      title = p.name();
    }
    try {
      db.report(me, body.kind(), body.target(), title, body.reason().strip());
    } catch (DuplicateKeyException e) {
      require(false, 409, "已收到你的举报，正在等待处理");
    }
    return ok(null);
  }

  @GetMapping("/admin/reports")
  public Api<List<DeskMapper.Report>> reports(
    @RequestParam(defaultValue = "") String state,
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "1") int page
  ) {
    Identity.checkAdmin();
    check(q, page);
    return ok(db.reports(state, q.strip(), (page - 1) * 12));
  }

  record Decision(
    @NotNull @Pattern(regexp = "HANDLED|DISMISSED") String state,
    @NotBlank @Size(max = 240) String note
  ) {}

  @PutMapping("/admin/reports/{id}")
  @Transactional
  public Api<Void> decide(@PathVariable long id, @Valid @RequestBody Decision body) {
    Identity.checkAdmin();
    long me = Identity.id();
    require(db.resolve(me, id, body.state(), body.note().strip()) == 1, 409, "举报已处理或不存在");
    db.log(me, body.state(), id, body.note().strip());
    return ok(null);
  }
}
