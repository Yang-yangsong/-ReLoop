package com.reloop.syy.order;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class TradeServiceTest {

  final TradeMapper db = mock(TradeMapper.class);
  final ProductClient products = mock(ProductClient.class);
  final TradeService service = new TradeService(db, mock(UserClient.class), products);

  private TradeMapper.Trade order(String state) {
    return new TradeMapper.Trade("test", 2, 1, 3L, "教材", BigDecimal.TEN, state, LocalDateTime.now());
  }

  private ProductClient.Snapshot snapshot(String state) {
    return new ProductClient.Snapshot("test", 1, 2, state, "教材", BigDecimal.TEN, 3);
  }

  @Test
  void uncertainLockFencedBeforeFailure() {
    when(db.change("test", "CREATING", "CANCELLING")).thenReturn(1);
    service.recover(order("CREATING"));
    var flow = inOrder(db, products);
    flow.verify(products).lookup("test");
    flow.verify(products).abort(1, "test", 2);
    flow.verify(db).change("test", "CANCELLING", "FAILED");
  }

  @Test
  void doNotUnlockSuccessfullyPersistedOrder() {
    when(products.lookup("test")).thenReturn(snapshot("LOCKED"));
    service.recover(order("CREATING"));
    verify(products, never()).abort(anyLong(), anyString(), anyLong());
  }

  @Test
  void confirmationAlreadyApplied() {
    when(products.lookup("test")).thenReturn(snapshot("SOLD"));
    service.recover(order("CONFIRMING"));
    verify(products, never()).finish(anyLong(), anyString(), anyBoolean());
    verify(db).change("test", "CONFIRMING", "COMPLETED");
  }

  @Test
  void cancelOnlyAfterCheckingLock() {
    when(products.lookup("test")).thenReturn(snapshot("LOCKED"));
    service.recover(order("CANCELLING"));
    var flow = inOrder(products, db);
    flow.verify(products).lookup("test");
    flow.verify(products).finish(1, "test", false);
    flow.verify(db).change("test", "CANCELLING", "CANCELLED");
  }

  @Test
  void conflictCannotBeReportedAsSuccess() {
    when(products.lookup("test")).thenReturn(snapshot("RELEASED"));
    assertThrows(ResponseStatusException.class, () -> service.recover(order("CONFIRMING")));
    verifyNoInteractions(db);
  }

  @Test
  void remoteFailureLeavesIntentForRecovery() {
    when(products.lookup("test")).thenThrow(new IllegalStateException("timeout"));
    assertThrows(IllegalStateException.class, () -> service.recover(order("CONFIRMING")));
    verifyNoInteractions(db);
  }
}
