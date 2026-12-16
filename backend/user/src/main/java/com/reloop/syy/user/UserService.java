package com.reloop.syy.user;

import static com.reloop.syy.core.Api.require;

import com.reloop.syy.core.*;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

@Service
class UserService implements ApplicationRunner {

  private final UserMapper users;
  private final JwtEncoder tokens;
  private final BCryptPasswordEncoder hash = new BCryptPasswordEncoder(11);
  private final String dummy = hash.encode(java.util.UUID.randomUUID().toString());

  @Value("${ADMIN_PASSWORD}")
  private String initialPassword;

  UserService(UserMapper users, JwtEncoder tokens) {
    this.users = users;
    this.tokens = tokens;
  }

  @Override
  public void run(ApplicationArguments args) {
    if (initialPassword.length() < 12) throw new IllegalStateException("ADMIN_PASSWORD too short");
    if (users.account("admin") == null) users.create(
      "admin",
      "转场管理员",
      hash.encode(initialPassword),
      "ADMIN"
    );
  }

  void edit(long id, String nickname) {
    users.edit(id, nickname);
  }

  @org.springframework.transaction.annotation.Transactional
  public void register(String username, String password, String nick, String email) {
    require(!username.equalsIgnoreCase("admin"), 409, "用户名已占用");
    require(password.matches("(?=.*[A-Za-z])(?=.*[0-9])[ -~]{8,64}"), 400, "密码须同时包含字母和数字");
    users.create(
      username,
      nick == null || nick.isBlank() ? username : nick.strip(),
      hash.encode(password),
      "USER"
    );
    require(users.bindEmail(username, email.toLowerCase(java.util.Locale.ROOT)) == 1, 409, "邮箱绑定失败");
  }

  record Login(String token, UserMapper.User user) {}

  Login login(String name, String password) {
    var account = name.contains("@") ? users.accountByEmail(name.toLowerCase(java.util.Locale.ROOT)) : users.account(name);
    boolean match = hash.matches(password, account == null ? dummy : account.passwordHash());
    require(match && account != null, 401, "账号或密码有误");
    var user = get(account.id());
    require(user.enabled(), 403, "账号已停用");
    Instant now = Instant.now();
    var claims = JwtClaimsSet.builder()
      .subject(String.valueOf(user.id()))
      .issuedAt(now)
      .expiresAt(now.plusSeconds(7200))
      .claim("role", user.role())
      .build();
    var header = JwsHeader.with(MacAlgorithm.HS256).build();
    return new Login(tokens.encode(JwtEncoderParameters.from(header, claims)).getTokenValue(), user);
  }

  UserMapper.User get(long id) {
    var user = users.get(id);
    require(user != null, 404, "用户不存在");
    return user;
  }
}
