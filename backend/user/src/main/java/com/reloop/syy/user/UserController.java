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

  UserController(UserMapper users, UserService service) {
    this.users = users;
    this.service = service;
  }

  record Credentials(
    @NotBlank @Pattern(regexp = "[A-Za-z0-9_]{3,32}") String username,
    @NotBlank @Size(min = 8, max = 64) @Pattern(regexp = "[ -~]+") String password,
    @Size(max = 32) String nickname
  ) {}

  record Profile(@NotBlank @Size(max = 32) String nickname) {}

  record Status(@NotNull Boolean enabled) {}

  @PostMapping("/register")
  @Operation(summary = "注册普通账号，用户名为 3–32 位字母、数字或下划线")
  public Api<Void> register(@Valid @RequestBody Credentials body) {
    service.register(body.username(), body.password(), body.nickname());
    return ok(null);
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

  @PutMapping("/{id}/status")
  @Operation(summary = "管理员启用或停用普通账号")
  public Api<Void> update(@PathVariable long id, @Valid @RequestBody Status body) {
    Identity.checkAdmin();
    require(users.status(id, body.enabled()) == 1, 409, "无法更改该用户");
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
