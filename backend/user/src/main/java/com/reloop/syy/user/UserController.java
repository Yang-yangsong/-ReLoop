package com.reloop.syy.user;

import static com.reloop.syy.core.Api.*;

import com.reloop.syy.core.*;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/userssyy")
class UserController {

  private final UserMapper users;
  private final UserService service;
  private final CampusVerification verification;

  UserController(UserMapper users, UserService service, CampusVerification verification) {
    this.users = users;
    this.service = service;
    this.verification = verification;
  }

  record Credentials(
    @NotBlank @Size(max = 254) @Pattern(regexp = "[A-Za-z0-9_]{3,32}|[^@\\s]+@[^@\\s]+") String username,
    @NotBlank @Size(min = 8, max = 64) @Pattern(regexp = "[ -~]+") String password,
    @Size(max = 32) String nickname
  ) {}

  record Profile(@NotBlank @Size(max = 32) String nickname) {}

  record Status(@NotNull Boolean enabled, @Size(max = 240) String reason) {}

  @GetMapping("/admin/summary")
  public Api<UserMapper.Counts> summary() {
    Identity.checkAdmin();
    return ok(users.counts());
  }

  @GetMapping("/admin/logs")
  public Api<List<UserMapper.Event>> logs(@RequestParam(defaultValue = "9223372036854775807") long before) {
    Identity.checkAdmin();
    return ok(users.logs(before));
  }

  @GetMapping("/admin/search")
  public Api<List<UserMapper.User>> search(
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "") String state,
    @RequestParam(defaultValue = "1") int page
  ) {
    Identity.checkAdmin();
    require(page > 0 && page <= 100000 && q.length() <= 70, 400, "查询条件无效");
    return ok(users.search(q.strip(), state, (page - 1) * 12));
  }

  record SendCode(
    @NotBlank @Pattern(regexp = "[A-Za-z0-9_]{3,32}") String username,
    @NotBlank @Email @Size(max = 254) String email,
    @NotBlank @Size(max = 2048) String challenge,
    String purpose
  ) {}

  record Registration(
    @NotBlank @Pattern(regexp = "[A-Za-z0-9_]{3,32}") String username,
    @NotBlank @Email @Size(max = 254) String email,
    @NotBlank @Pattern(regexp = "[0-9]{6}") String code,
    @NotBlank @Pattern(regexp = "(?=.*[A-Za-z])(?=.*[0-9])[ -~]{8,64}") String password,
    @Size(max = 32) String nickname,
    String purpose
  ) {}

  @PostMapping("/email/send")
  public Api<Void> sendCode(@Valid @RequestBody SendCode body) {
    require(users.account(body.username()) == null, 409, "用户名已占用");
    require(users.hasEmail(body.email()) == 0, 409, "该邮箱已注册");
    verification.send(body.username(), body.email(), body.challenge());
    return ok(null);
  }

  @PostMapping("/register")
  @Operation(summary = "通过邮箱验证码注册，密码必须同时包含英文字母和数字")
  public Api<UserService.Login> register(@Valid @RequestBody Registration body) {
    verification.verify(body.username(), body.email(), body.code());
    service.register(body.username(), body.password(), body.nickname(), body.email());
    return ok(service.login(body.username(), body.password()));
  }

  @PostMapping("/login")
  @Operation(summary = "登录，获取有效期两小时的访问令牌")
  public Api<UserService.Login> login(@Valid @RequestBody Credentials body) {
    return ok(service.login(body.username(), body.password()));
  }

  @GetMapping
  @Operation(summary = "管理员查询用户")
  public Api<List<UserMapper.User>> list(@RequestParam(defaultValue = "0") int offset) {
    Identity.checkAdmin();
    require(offset >= 0, 400, "分页参数错误");
    return ok(users.list(offset));
  }

  @GetMapping("/{id}")
  @Operation(summary = "本人或管理员查询资料")
  public Api<UserMapper.User> get(@PathVariable long id) {
    require(Identity.id() == id || Identity.admin(), 403, "无权查看");
    return ok(service.get(id));
  }

  @PutMapping("/{id}")
  @Operation(summary = "修改个人昵称")
  public Api<UserMapper.User> edit(@PathVariable long id, @Valid @RequestBody Profile body) {
    require(Identity.id() == id && service.get(id).enabled(), 403, "无权编辑");
    users.edit(id, body.nickname().strip());
    return get(id);
  }

  @org.springframework.transaction.annotation.Transactional
  @PutMapping("/{id}/status")
  @Operation(summary = "管理员启用或停用普通账号")
  public Api<Void> update(@PathVariable long id, @Valid @RequestBody Status body) {
    Identity.checkAdmin();
    require(users.status(id, body.enabled()) == 1, 409, "无法更改该用户或状态已变化");
    users.log(
      Identity.id(),
      body.enabled() ? "ENABLE" : "DISABLE",
      id,
      body.reason() == null ? "" : body.reason().strip()
    );
    return ok(null);
  }

  @GetMapping("/{id}/status")
  @Operation(summary = "获取用户状态")
  public Api<Boolean> status(@PathVariable long id) {
    return ok(get(id).data().enabled());
  }
}

@RestController
class UserInternalController {

  private final UserMapper users;

  UserInternalController(UserMapper users) {
    this.users = users;
  }

  @GetMapping("/internal/userssyy/{id}/nickname")
  public String nickname(@PathVariable long id) {
    var user = users.get(id);
    return user != null && user.enabled() ? user.nickname() : "";
  }

  @GetMapping("/internal/userssyy/{id}/active")
  public boolean active(@PathVariable long id) {
    var user = users.get(id);
    return user != null && user.enabled();
  }
}
