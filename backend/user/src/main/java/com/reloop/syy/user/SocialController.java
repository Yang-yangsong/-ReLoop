package com.reloop.syy.user;

import static com.reloop.syy.core.Api.*;

import com.reloop.syy.core.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.List;
import javax.imageio.ImageIO;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.async.DeferredResult;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/userssyy")
class SocialController {

  private final SocialMapper db;
  private final UserService users;
  private final Updates updates = new Updates();

  SocialController(SocialMapper db, UserService users) {
    this.db = db;
    this.users = users;
  }

  private long active() {
    long id = Identity.id();
    require(users.get(id).enabled(), 403, "账号已停用");
    return id;
  }

  @GetMapping("/profiles/{id}")
  public Api<SocialMapper.Person> person(@PathVariable long id, @AuthenticationPrincipal Jwt viewer) {
    var person = db.profile(viewer == null ? 0 : Identity.id(), id);
    require(person != null, 404, "找不到该同学");
    return ok(person);
  }

  @GetMapping("/profiles")
  public Api<List<SocialMapper.Person>> directory(
    @RequestParam(defaultValue = "") String q,
    @RequestParam(required = false) Long fansOf,
    @RequestParam(required = false) Long followsOf,
    @RequestParam(defaultValue = "9223372036854775807") long before,
    @AuthenticationPrincipal Jwt viewer
  ) {
    require(q.length() <= 32 && before > 0, 400, "查询参数无效");
    return ok(db.directory(viewer == null ? 0 : Identity.id(), q.strip(), fansOf, followsOf, before));
  }

  record Edit(@NotBlank @Size(max = 32) String nickname, @NotNull @Size(max = 140) String bio) {}

  @PutMapping("/profiles/me")
  @Transactional
  public Api<SocialMapper.Person> edit(@Valid @RequestBody Edit body) {
    long me = active();
    users.edit(me, body.nickname().strip());
    db.bio(me, body.bio().strip());
    return ok(db.profile(me, me));
  }

  @GetMapping(value = "/profiles/{id}/avatar", produces = MediaType.IMAGE_JPEG_VALUE)
  public ResponseEntity<byte[]> avatar(@PathVariable long id) {
    var picture = db.picture(id);
    require(picture != null && picture.avatar() != null, 404, "未设置头像");
    return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(picture.avatar());
  }

  @PostMapping(value = "/profiles/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public Api<SocialMapper.Person> upload(@RequestParam MultipartFile file) {
    long me = active();
    require(file.getSize() <= 1024 * 1024, 413, "头像不能超过 1 MB");
    // 客户端完成构图，服务端独立校验尺寸、重新编码并舍弃原文件和元数据。
    try (var in = ImageIO.createImageInputStream(file.getInputStream())) {
      var readers = ImageIO.getImageReaders(in);
      require(readers.hasNext(), 400, "请上传方形照片");
      var reader = readers.next();
      try {
        reader.setInput(in);
        int w = reader.getWidth(0);
        require(
          "JPEG".equalsIgnoreCase(reader.getFormatName()) && w == reader.getHeight(0) && w >= 64 && w <= 1024,
          400,
          "请选择方形 JPEG 头像"
        );
        var thumb = new BufferedImage(384, 384, BufferedImage.TYPE_INT_RGB);
        var g = thumb.createGraphics();
        try {
          g.drawImage(reader.read(0), 0, 0, 384, 384, null);
        } finally {
          g.dispose();
        }
        var out = new ByteArrayOutputStream();
        ImageIO.write(thumb, "jpg", out);
        db.avatar(me, out.toByteArray());
      } finally {
        reader.dispose();
      }
    } catch (IOException ex) {
      throw new org.springframework.web.server.ResponseStatusException(
        HttpStatus.BAD_REQUEST,
        "头像无法解码"
      );
    }
    return ok(db.profile(me, me));
  }

  record Subscription(@NotNull Boolean following) {}

  @PutMapping("/profiles/{id}/follow")
  public Api<SocialMapper.Person> follow(@PathVariable long id, @Valid @RequestBody Subscription body) {
    long me = active();
    require(me != id, 400, "不能关注自己");
    if (body.following()) {
      require(users.get(id).enabled(), 404, "无法关注此账号");
      db.follow(me, id);
    } else db.unfollow(me, id);
    return ok(db.profile(me, id));
  }

  @GetMapping("/inbox")
  public Api<List<SocialMapper.Thread>> inbox() {
    return ok(db.threads(active()));
  }

  @GetMapping("/inbox/watch")
  public DeferredResult<Api<Long>> watch(@RequestParam long after) {
    long me = active();
    return updates.watch(me, after, () -> db.latest(me));
  }

  @GetMapping("/inbox/{peer}")
  public Api<List<SocialMapper.Message>> history(
    @PathVariable long peer,
    @RequestParam(defaultValue = "9223372036854775807") long before
  ) {
    require(before > 0, 400, "游标无效");
    return ok(db.history(active(), peer, before));
  }

  @PutMapping("/inbox/{peer}/read")
  public Api<Void> read(@PathVariable long peer, @RequestParam long through) {
    db.read(active(), peer, through);
    return ok(null);
  }

  record Send(
    @NotBlank @Size(max = 1000) String content,
    @Positive Long postId,
    @NotBlank @Pattern(regexp = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}") String nonce
  ) {}

  @PostMapping("/inbox/{peer}")
  public Api<SocialMapper.Message> send(@PathVariable long peer, @Valid @RequestBody Send body) {
    long me = active();
    require(me != peer && users.get(peer).enabled(), 400, "无法发送给此账号");
    String content = body.content().strip();
    db.send(me, peer, content, body.postId(), body.nonce());
    var saved = db.sent(me, body.nonce());
    require(
      saved.recipient() == peer &&
        content.equals(saved.content()) &&
        java.util.Objects.equals(saved.postId(), body.postId()),
      409,
      "消息标识重复"
    );
    updates.notifyChange(peer, saved.id());
    updates.notifyChange(me, saved.id());
    return ok(saved);
  }
}
