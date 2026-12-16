package com.reloop.syy.core;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.*;
import io.swagger.v3.oas.models.servers.Server;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {

  @Bean
  SecretKeySpec key(@Value("${reloop.jwt}") String value) {
    if (value.length() < 32) throw new IllegalArgumentException("JWT_SECRET too short");
    return new SecretKeySpec(value.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
  }

  @Bean
  JwtDecoder decoder(SecretKeySpec key) {
    return NimbusJwtDecoder.withSecretKey(key).build();
  }

  @Bean
  JwtEncoder encoder(SecretKeySpec key) {
    return new NimbusJwtEncoder(new ImmutableSecret<>(key));
  }

  @Bean
  SecurityFilterChain api(HttpSecurity http, @Value("${reloop.internal}") String internal) throws Exception {
    if (internal.length() < 32) throw new IllegalArgumentException("INTERNAL_TOKEN too short");
    AuthenticationEntryPoint login = (req, res, ex) -> {
      res.setStatus(401);
      res.setContentType("application/json;charset=UTF-8");
      res.getWriter().print("{\"code\":401,\"message\":\"请重新登录\"}");
    };
    return http
      .csrf(c -> c.disable())
      .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
      .exceptionHandling(c -> c.authenticationEntryPoint(login))
      .oauth2ResourceServer(c -> c.jwt(j -> {}).authenticationEntryPoint(login))
      .authorizeHttpRequests(a ->
        a
          .requestMatchers("/internal/**")
          .access((auth, ctx) -> {
            String header = ctx.getRequest().getHeader("X-ReLoop-Internal");
            return new org.springframework.security.authorization.AuthorizationDecision(
              header != null &&
                MessageDigest.isEqual(
                  internal.getBytes(StandardCharsets.UTF_8),
                  header.getBytes(StandardCharsets.UTF_8)
                )
            );
          })
          .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html", "/error")
          .permitAll()
          .requestMatchers(HttpMethod.POST, "/api/userssyy/register", "/api/userssyy/login", "/api/userssyy/email/send")
          .permitAll()
          .requestMatchers(
            HttpMethod.GET,
            "/api/userssyy/profiles/**",
            "/api/productssyy/**",
            "/api/categoriessyy/**",
            "/api/forumsyy/**"
          )
          .permitAll()
          .anyRequest()
          .authenticated()
      )
      .build();
  }

  @Bean
  OpenAPI docs(@Value("${spring.application.name}") String name) {
    return new OpenAPI()
      .info(new Info().title("转场 TAKE TWO · " + name).version("1.0"))
      .servers(List.of(new Server().url("/")))
      .components(
        new Components().addSecuritySchemes(
          "bearer",
          new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")
        )
      )
      .addSecurityItem(new SecurityRequirement().addList("bearer"));
  }
}
