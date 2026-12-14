package com.reloop.syy.core;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;

public final class Identity {
    private Identity() {}
    private static Jwt token() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt) return jwt;
        return null;
    }

    public static long id() {
        Jwt jwt = token();
        Api.require(jwt != null,401,"请先登录");
        return Long.parseLong(jwt.getSubject());
    }

    public static boolean admin() {
        Jwt jwt = token();
        return jwt != null && "ADMIN".equals(jwt.getClaimAsString("role"));
    }

    public static void checkAdmin() {
        id();
        Api.require(admin(),403,"仅管理员可操作");
    }
}
