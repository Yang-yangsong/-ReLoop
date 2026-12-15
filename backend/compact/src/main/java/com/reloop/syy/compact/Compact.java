package com.reloop.syy.compact;

import com.reloop.syy.order.OrderApplication;
import com.reloop.syy.product.ProductApplication;
import com.reloop.syy.user.UserApplication;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import java.util.ArrayList;

/** Share class metadata on small hosts. Each application retains its HTTP port, beans and database. */
public final class Compact {
  public static void main(String[] args) {
    var contexts = new ArrayList<ConfigurableApplicationContext>();
    try {
      contexts.add(start(UserApplication.class, "user", 18091));
      contexts.add(start(ProductApplication.class, "product", 18092));
      contexts.add(start(OrderApplication.class, "order", 18093));
    } catch (RuntimeException failure) {
      for (int i = contexts.size() - 1; i >= 0; i--) contexts.get(i).close();
      throw failure;
    }
  }

  private static ConfigurableApplicationContext start(Class<?> app, String service, int port) {
    return SpringApplication.run(app, "--spring.config.name=compact", "--service=" + service,
      "--spring.datasource.password=${DB_" + service.toUpperCase(java.util.Locale.ROOT) + "}",
      "--server.port=" + port);
  }
}
