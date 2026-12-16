package com.reloop.syy.product;

import static org.junit.jupiter.api.Assertions.*;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class ForumGifTest {
  private final byte[] source = Base64.getDecoder().decode(
    "R0lGODlhCAAIAIEAAPNbIQAAAAAAAAAAACH+FXByaXZhdGUgdGVzdCBtZXRhZGF0YQAh+QQAGgAAACwAAAAACAAIAAAIDwABCBxIsKDBgwgTKkwYEAAh+QQBGgABACwAAAAACAAIAIE9kfUAAAAAAAAAAAAIDwABCBxIsKDBgwgTKkwYEAA7"
  );

  @Test
  void keepsAnimationAndProvidesFirstFrame() throws Exception {
    for (boolean still : new boolean[] {false, true}) {
      var data = new ForumGif(source).render(still);
      var raw = new String(data, StandardCharsets.ISO_8859_1);
      assertFalse(raw.contains("private test metadata"));
      assertEquals(!still, raw.contains("NETSCAPE2.0"));
      try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
        var reader = ImageIO.getImageReaders(input).next();
        try {
          reader.setInput(input);
          assertEquals(still ? 1 : 2, reader.getNumImages(true));
          if (!still) assertNotEquals(reader.read(0).getRGB(1, 1), reader.read(1).getRGB(1, 1));
        } finally {
          reader.dispose();
        }
      }
    }
  }

  @Test
  void rejectsDamagedAndOversizedFiles() {
    assertThrows(ResponseStatusException.class, () -> new ForumGif(Arrays.copyOf(source, 34)).render(false));
    source[7] = 12;
    assertThrows(ResponseStatusException.class, () -> new ForumGif(source).render(false));
  }
}
