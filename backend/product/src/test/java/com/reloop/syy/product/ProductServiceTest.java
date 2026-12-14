package com.reloop.syy.product;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import jakarta.validation.Validation;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class ProductServiceTest {

  final ProductMapper db = mock(ProductMapper.class);
  final ProductService service = new ProductService(db, mock(UserClient.class));

  ProductMapper.Product item() {
    return new ProductMapper.Product(
      1,
      3,
      1,
      "书",
      "教材",
      BigDecimal.TEN,
      "books",
      "全新",
      "图书馆",
      "ON_SALE",
      null
    );
  }

  @Test
  void noSelfPurchase() {
    when(db.get(1)).thenReturn(item());
    var error = assertThrows(ResponseStatusException.class, () -> service.lock(1, "a", 3));
    assertEquals(403, error.getStatusCode().value());
    verify(db, never()).lock(anyLong(), anyString(), anyLong());
  }

  @Test
  void lostRaceDoesNotSaveSnapshot() {
    when(db.get(1)).thenReturn(item());
    var error = assertThrows(ResponseStatusException.class, () -> service.lock(1, "a", 7));
    assertEquals(409, error.getStatusCode().value());
    verify(db, never()).save(anyLong(), anyLong());
  }

  @Test
  void mismatchedOrderCannotReleaseLock() {
    when(db.lookup("a")).thenReturn(new ProductMapper.Snapshot("a", 7, 3, "LOCKED", "书", BigDecimal.TEN, 2));
    assertThrows(ResponseStatusException.class, () -> service.finish(2, "a", false));
    verify(db, never()).finish(anyLong(), anyString(), anyString());
  }

  @Test
  void priceMustBePositiveWithinTwoDecimalPlaces() {
    try (var factory = Validation.buildDefaultValidatorFactory()) {
      for (String price : new String[] { "0", "-1", "1.001", "100000000" }) {
        var p = new ProductService.Draft("书", "教材", 1, new BigDecimal(price), "books", "全新", "图书馆");
        assertFalse(factory.getValidator().validate(p).isEmpty());
      }
    }
  }
}
