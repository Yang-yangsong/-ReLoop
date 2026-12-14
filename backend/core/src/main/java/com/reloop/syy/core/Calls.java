package com.reloop.syy.core;

import feign.RequestInterceptor;
import feign.FeignException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.*;

@RestControllerAdvice
class Calls {
    @Bean RequestInterceptor credentials(@Value("${reloop.internal}") String key) {
        return template -> {
            if (!template.path().startsWith("/internal/")) return;
            template.header("X-ReLoop-Internal",key);
            if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs)
                template.header("X-Request-Id",attrs.getRequest().getHeader("X-Request-Id"));
        };
    }

    @ExceptionHandler(FeignException.class)
    ResponseEntity<Api<Void>> remote() {
        return ResponseEntity.status(503).body(new Api<>(503,"关联服务暂不可用，请稍后重试",null));
    }
}
