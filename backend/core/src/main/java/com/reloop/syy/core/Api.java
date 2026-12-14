package com.reloop.syy.core;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public record Api<T>(int code, String message, T data) {
  public static <T> Api<T> ok(T data) {
    return new Api<>(200, "成功", data);
  }

  public static void require(boolean condition, int code, String message) {
    if (!condition) throw new ResponseStatusException(HttpStatus.valueOf(code), message);
  }
}
