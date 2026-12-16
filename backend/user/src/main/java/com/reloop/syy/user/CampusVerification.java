package com.reloop.syy.user;

import static com.reloop.syy.core.Api.require;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Component
class CampusVerification {
  private final RestClient client;

  CampusVerification() {
    var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    var factory = new JdkClientHttpRequestFactory(http);
    factory.setReadTimeout(Duration.ofSeconds(12));
    client = RestClient.builder().baseUrl("https://syy.loc.cc/api/userssyy/email").requestFactory(factory).build();
  }

  void send(String username, String email, String challenge) {
    request("/send", Map.of("purpose","campus","username",username,"email",email,"challenge",challenge));
  }

  void verify(String username, String email, String code) {
    request("/verify", Map.of("purpose","campus","username",username,"email",email,"code",code));
  }

  // Only the registration challenge travels to Pages. The account and password stay in MySQL.
  private void request(String path, Map<String,String> payload) {
    try {
      var result = client.post().uri(path).body(payload).retrieve().body(Receipt.class);
      require(result != null && result.code() == 200 && result.data(), 400, "邮箱验证未通过");
    } catch (RestClientResponseException e) {
      if (e.getStatusCode().value() == 429) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "发送过于频繁，请稍后再试");
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "验证未通过，请重新获取验证码");
    } catch (RestClientException e) {
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "邮件服务暂不可用，请稍后重试");
    }
  }

  private record Receipt(int code, String message, boolean data) {}
}
