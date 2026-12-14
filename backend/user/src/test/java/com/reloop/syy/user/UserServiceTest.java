package com.reloop.syy.user;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.web.server.ResponseStatusException;

class UserServiceTest {

  final UserMapper users = mock(UserMapper.class);
  final UserService service = new UserService(users, mock(JwtEncoder.class));

  @Test
  void administratorNameReserved() {
    assertThrows(ResponseStatusException.class, () -> service.register("ADMIN", "password", "admin"));
    verifyNoInteractions(users);
  }

  @Test
  void passwordNeverStoredAsPlainText() {
    service.register("sample", "test-input", "同学");
    verify(users).create(
      eq("sample"),
      eq("同学"),
      argThat(
        value -> !value.equals("test-input") && new BCryptPasswordEncoder().matches("test-input", value)
      ),
      eq("USER")
    );
  }
}
