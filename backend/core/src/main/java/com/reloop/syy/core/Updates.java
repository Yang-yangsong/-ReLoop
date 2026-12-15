package com.reloop.syy.core;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;
import org.springframework.web.context.request.async.DeferredResult;

/** Shorter than the gateway timeout. Only wake the recipient, never push message bodies. */
public final class Updates {

  private record Listener(long channel, long after, DeferredResult<Api<Long>> response) {}

  private final Set<Listener> listeners = ConcurrentHashMap.newKeySet();

  public DeferredResult<Api<Long>> watch(long channel, long after, LongSupplier latest) {
    Api.require(after >= 0, 400, "游标无效");
    var response = new DeferredResult<Api<Long>>(8000L, Api.ok(after));
    var listener = new Listener(channel, after, response);
    listeners.add(listener);
    response.onCompletion(() -> listeners.remove(listener));
    // 先注册再查库，覆盖订阅前刚好提交、或者断线期间错过的消息。
    try {
      long cursor = latest.getAsLong();
      if (cursor != after) response.setResult(Api.ok(cursor));
      return response;
    } catch (RuntimeException error) {
      listeners.remove(listener);
      throw error;
    }
  }

  public boolean waiting() {
    return !listeners.isEmpty();
  }

  public void notifyChange(long channel, long cursor) {
    for (var listener : listeners) {
      if (listener.channel == channel && listener.after != cursor) {
        listener.response.setResult(Api.ok(cursor));
      }
    }
  }
}
