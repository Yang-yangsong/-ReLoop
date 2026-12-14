package com.reloop.syy.gateway;

import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class Routes {

  private static final Logger log = LoggerFactory.getLogger(Routes.class);

  @Bean
  RouteLocator business(RouteLocatorBuilder builder) {
    var routes = builder.routes();
    routes.route("users", p -> p.path("/api/userssyy/**").uri("lb://reloop-user"));
    routes.route("products", p ->
      p.path("/api/productssyy/**", "/api/categoriessyy/**", "/api/forumsyy/**").uri("lb://reloop-product")
    );
    routes.route("orders", p -> p.path("/api/orderssyy/**").uri("lb://reloop-order"));
    routes.route("swagger", p -> p.path("/swagger-ui/**", "/swagger-ui.html").uri("lb://reloop-user"));
    for (String module : new String[] { "user", "product", "order" }) {
      routes.route("docs-" + module, p ->
        p
          .path("/docs/" + module + "/**")
          .filters(f -> f.rewritePath("/docs/" + module + "(?<tail>/?.*)", "/v3/api-docs${tail}"))
          .uri("lb://reloop-" + module)
      );
    }
    return routes.build();
  }

  @Bean
  GlobalFilter trace() {
    return (exchange, chain) -> {
      String id = UUID.randomUUID().toString();
      exchange.getResponse().getHeaders().set("X-Request-Id", id);
      var request = exchange
        .getRequest()
        .mutate()
        .headers(h -> {
          h.remove("X-ReLoop-Internal");
          h.set("X-Request-Id", id);
        })
        .build();
      long started = System.nanoTime();
      return chain
        .filter(exchange.mutate().request(request).build())
        .doFinally(signal ->
          log.info(
            "{} {} {} {} {}ms",
            id,
            request.getMethod(),
            request.getPath(),
            exchange.getResponse().getStatusCode(),
            (System.nanoTime() - started) / 1_000_000
          )
        );
    };
  }
}
