package com.reloop.syy.product;

import static com.reloop.syy.core.Api.*;

import com.reloop.syy.core.*;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/forumsyy")
class ForumController {

  private final ForumService service;
  private final ForumMapper db;

  ForumController(ForumService service, ForumMapper db) {
    this.service = service;
    this.db = db;
  }

  record Draft(
    @NotBlank @Pattern(regexp = "分享|问答|求购") String topic,
    @NotBlank @Size(max = 70) String title,
    @NotBlank @Size(max = 1200) String content,
    @Positive Long productId
  ) {}

  record Response(@NotBlank @Size(max = 500) String content) {}

  record Vote(@NotNull Boolean liked) {}

  private long viewer(Jwt principal) {
    return principal == null ? 0 : Identity.id();
  }

  @GetMapping
  @Operation(summary = "按话题与游标浏览校园论坛")
  public Api<List<ForumMapper.Post>> list(
    @RequestParam(required = false) String topic,
    @RequestParam(defaultValue = "9223372036854775807") long before,
    @AuthenticationPrincipal Jwt principal
  ) {
    return ok(db.list(topic, before, viewer(principal)));
  }

  @GetMapping("/{id}")
  @Operation(summary = "查询帖子及本人点赞状态")
  public Api<ForumMapper.Post> post(@PathVariable long id, @AuthenticationPrincipal Jwt principal) {
    return ok(service.post(id, viewer(principal)));
  }

  @PostMapping
  @Operation(summary = "发帖，可关联一件在售商品")
  public Api<ForumMapper.Post> create(@Valid @RequestBody Draft body) {
    return ok(service.create(body, service.author()));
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

  @DeleteMapping("/{id}")
  @Operation(summary = "作者或管理员删除帖子")
  public Api<Void> delete(@PathVariable long id) {
    require(db.delete(id, Identity.id(), Identity.admin()) == 1, 403, "无法删除该帖");
    return ok(null);
  }

  @DeleteMapping("/{id}/replies/{reply}")
  @Operation(summary = "作者或管理员删除回复")
  public Api<Void> remove(@PathVariable long id, @PathVariable long reply) {
    require(db.removeReply(id, reply, Identity.id(), Identity.admin()) == 1, 403, "无法删除该回复");
    return ok(null);
  }
}
