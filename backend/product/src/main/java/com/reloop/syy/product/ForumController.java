package com.reloop.syy.product;

import static com.reloop.syy.core.Api.*;

import com.reloop.syy.core.*;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.async.DeferredResult;

@RestController
@RequestMapping("/api/forumsyy")
class ForumController {

  private final DeskMapper desk;
  private final ForumService service;
  private final ForumMapper db;
  private final ForumUpdates updates;

  ForumController(ForumService service, ForumMapper db, ForumUpdates updates, DeskMapper desk) {
    this.desk = desk;
    this.updates = updates;
    this.service = service;
    this.db = db;
  }

  record Draft(
    @NotBlank @Pattern(regexp = "分享|问答|求购") String topic,
    @NotBlank @Size(max = 70) String title,
    @NotBlank @Size(max = 1200) String content,
    @Positive Long productId,
    @Positive Long sourceId,
    @Size(max = 6) List<@NotNull @Pattern(regexp = "[a-f0-9-]{36}[.](jpg|gif)") String> images
  ) {}

  record Response(@NotBlank @Size(max = 500) String content) {}

  record Removal(@NotBlank @Size(max = 240) String reason) {}

  record Vote(@NotNull Boolean liked) {}

  private long viewer(Jwt principal) {
    return principal == null ? 0 : Identity.id();
  }

  @GetMapping
  @Operation(summary = "按话题与游标浏览校园论坛")
  public Api<List<ForumMapper.Post>> list(
    @RequestParam(required = false) String topic,
    @RequestParam(required = false) Long author,
    @RequestParam(defaultValue = "9223372036854775807") long before,
    @AuthenticationPrincipal Jwt principal
  ) {
    return ok(db.list(topic, before, viewer(principal), author));
  }

  record Page(List<ForumMapper.Post> items, long total) {}

  @GetMapping("/page")
  @Operation(summary = "按标题、正文、作者和话题分页搜索帖子")
  @org.springframework.transaction.annotation.Transactional(readOnly = true)
  public Api<Page> page(
    @RequestParam(required = false) String topic,
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "1") int page,
    @AuthenticationPrincipal Jwt principal
  ) {
    require(page > 0 && page <= 100000 && q.length() <= 100, 400, "搜索或页码无效");
    require(topic == null || List.of("分享", "问答", "求购").contains(topic), 400, "话题无效");
    String term = q.strip();
    return ok(new Page(db.page(topic, term, viewer(principal), (page - 1) * 12), db.count(topic, term)));
  }

  @GetMapping("/watch")
  public DeferredResult<Api<Long>> watch(@RequestParam long after) {
    return updates.events.watch(0, after, db::head);
  }

  @GetMapping("/{id}")
  @Operation(summary = "查询帖子及本人点赞状态")
  public Api<ForumMapper.Post> post(@PathVariable long id, @AuthenticationPrincipal Jwt principal) {
    return ok(service.post(id, viewer(principal)));
  }

  @PostMapping
  @Operation(summary = "发帖，可关联一件在售商品")
  public Api<ForumMapper.Post> create(@Valid @RequestBody Draft body) {
    var saved = service.create(body, service.author());
    updates.events.notifyChange(0, saved.id());
    return ok(saved);
  }

  @GetMapping("/{id}/replies")
  @Operation(summary = "分页读取讨论回复")
  public Api<List<ForumMapper.Reply>> replies(
    @PathVariable long id,
    @RequestParam(defaultValue = "0") long after
  ) {
    service.post(id, 0);
    return ok(db.replies(id, after));
  }

  @PostMapping("/{id}/replies")
  @Operation(summary = "回复帖子")
  public Api<Void> reply(@PathVariable long id, @Valid @RequestBody Response body) {
    service.post(id, Identity.id());
    db.reply(id, Identity.id(), service.author(), body.content().strip());
    return ok(null);
  }

  @PutMapping("/{id}/like")
  @Operation(summary = "设置点赞状态，重复提交保持一致")
  public Api<ForumMapper.Post> like(@PathVariable long id, @Valid @RequestBody Vote body) {
    service.author();
    return ok(service.like(id, body.liked()));
  }

  @org.springframework.transaction.annotation.Transactional
  @DeleteMapping("/{id}")
  @Operation(summary = "作者或管理员删除帖子")
  public Api<Void> delete(@PathVariable long id, @Valid @RequestBody(required = false) Removal body) {
    String reason = body == null ? "" : body.reason();
    require(db.delete(id, Identity.id(), Identity.admin()) == 1, 403, "无法删除该帖");
    if (Identity.admin()) desk.log(Identity.id(), "DELETE_POST", id, reason.strip());
    return ok(null);
  }

  @org.springframework.transaction.annotation.Transactional
  @DeleteMapping("/{id}/replies/{reply}")
  @Operation(summary = "作者或管理员删除回复")
  public Api<Void> remove(@PathVariable long id, @PathVariable long reply) {
    require(db.removeReply(id, reply, Identity.id(), Identity.admin()) == 1, 403, "无法删除该回复");
    if (Identity.admin()) desk.log(Identity.id(), "DELETE_REPLY", reply, "帖子 #" + id);
    return ok(null);
  }
}

@Component
class ForumUpdates {

  final Updates events = new Updates();
  private final ForumMapper db;
  private long head;

  ForumUpdates(ForumMapper db) {
    this.db = db;
  }

  // 其它商品实例发布的帖子也会触发通知，每个实例合并为一次轻量查询。
  @Scheduled(fixedDelay = 900)
  public void checkFeed() {
    if (!events.waiting()) return;
    long current = db.head();
    if (current != head) {
      head = current;
      events.notifyChange(0, current);
    }
  }
}
