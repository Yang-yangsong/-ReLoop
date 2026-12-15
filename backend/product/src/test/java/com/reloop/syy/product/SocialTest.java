package com.reloop.syy.product;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.reloop.syy.core.Api;
import com.reloop.syy.core.Updates;
import org.junit.jupiter.api.Test;

class SocialTest {

  @Test
  void optionalSellerDoesNotRequireUnboxing() {
    var db = mock(ProductMapper.class);
    var controller = new ProductController(mock(ProductService.class), db, mock(DeskMapper.class));
    for (Long seller : new Long[] { null, 3L }) {
      controller.market(null, null, null, null, null, "new", false, seller, 1, 12);
      verify(db).list("ON_SALE", seller, null, null, null, null, "new", 12, 0);
    }
  }

  @Test
  void heartbeatAndOtherConversationsMustNotWakeViewer() {
    var updates = new Updates();
    var listener = updates.watch(1, 5, () -> 5);
    updates.notifyChange(1, 5);
    updates.notifyChange(2, 6);
    assertFalse(listener.hasResult());
    updates.notifyChange(1, 7);
    assertEquals(Api.ok(7L), listener.getResult());
  }

  @Test
  void reconnectAfterOfflineDeliveryAndForumDeletion() {
    var updates = new Updates();
    assertEquals(Api.ok(12L), updates.watch(1, 8, () -> 12).getResult());
    assertEquals(Api.ok(7L), updates.watch(0, 10, () -> 7).getResult());
  }
}
