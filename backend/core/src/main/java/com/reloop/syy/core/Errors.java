package com.reloop.syy.core;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
class Errors {

  private ResponseEntity<Api<Void>> error(int code, String msg) {
    return ResponseEntity.status(code).body(new Api<>(code, msg, null));
  }

  @ExceptionHandler(ResponseStatusException.class)
  ResponseEntity<Api<Void>> known(ResponseStatusException e) {
    return error(e.getStatusCode().value(), e.getReason());
  }

  @ExceptionHandler({
    MethodArgumentNotValidException.class,
    HttpMessageNotReadableException.class,
    MethodArgumentTypeMismatchException.class,
    ServletRequestBindingException.class,
  })
  ResponseEntity<Api<Void>> invalid() {
    return error(400, "请检查提交的字段和格式");
  }

  @ExceptionHandler(MaxUploadSizeExceededException.class)
  ResponseEntity<Api<Void>> large() {
    return error(413, "图片大小不能超过 5 MB");
  }

  @ExceptionHandler(DuplicateKeyException.class)
  ResponseEntity<Api<Void>> duplicate() {
    return error(409, "名称已存在或请求重复");
  }
}
