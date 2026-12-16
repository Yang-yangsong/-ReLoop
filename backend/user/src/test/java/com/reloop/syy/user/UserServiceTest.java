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
  void loginSearchesOnlyVerifiedMailForEmailIdentifiers() {
    assertThrows(ResponseStatusException.class, () -> service.login("Student@Example.test", "sample123"));
    verify(users).accountByEmail("student@example.test");
    verifyNoMoreInteractions(users);
  }

  @Test
  void administratorNameReserved() {
    assertThrows(ResponseStatusException.class, () -> service.register("ADMIN", "password1", "admin", "a@example.test"));
    verifyNoInteractions(users);
  }

  @Test
  void passwordNeverStoredAsPlainText() {
    when(users.bindEmail("sample","a@example.test")).thenReturn(1);
    service.register("sample", "test-input1", "同学", "a@example.test");
    verify(users).create(
      eq("sample"),
      eq("同学"),
      argThat(
        value -> !value.equals("test-input1") && new BCryptPasswordEncoder().matches("test-input1", value)
      ),
      eq("USER")
    );
  }
}
