package com.reloop.syy.product;

import static com.reloop.syy.core.Api.require;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

final class ForumGif {
  private static final byte[] LOOP = {
    33, -1, 11, 78, 69, 84, 83, 67, 65, 80, 69, 50, 46, 48, 3, 1, 0, 0, 0
  };
  private final byte[] data;
  private int pos;

  ForumGif(byte[] data) {
    this.data = data;
  }

  private static void valid(boolean ok) {
    require(ok, 400, "GIF 文件损坏，请重新选择");
  }

  private int at(int offset) {
    valid(offset < data.length);
    return data[offset] & 255;
  }

  private int word(int start) {
    return at(start) | (at(start + 1) << 8);
  }

  private int palette(int offset) {
    int flags = at(offset);
    return (flags & 128) == 0 ? 0 : 3 << ((flags & 7) + 1);
  }

  private void blocks() {
    int length;
    while ((length = at(pos++)) > 0) pos += length;
  }

  // Preserve frame timing, transparency and palettes. Remove comments and other application data.
  byte[] render(boolean still) {
    valid(data.length >= 14 && new String(data, 0, 6, StandardCharsets.US_ASCII).matches("GIF8[79]a"));
    int width = word(6), height = word(8), frames = 0;
    require(width > 0 && height > 0 && Math.max(width, height) <= 1920, 400, "GIF 最长边不能超过 1920 像素");
    pos = 13 + palette(10);
    valid(pos < data.length);
    var out = new ByteArrayOutputStream(data.length + 20);
    out.writeBytes("GIF89a".getBytes(StandardCharsets.US_ASCII));
    out.write(data, 6, pos - 6);
    if (!still) out.writeBytes(LOOP);
    while (pos < data.length) {
      int start = pos, kind = at(pos++);
      if (kind == 59) {
        valid(frames > 0 && pos == data.length);
        out.write(59);
        return out.toByteArray();
      }
      if (kind == 33) {
        if (at(pos++) != 249) {
          blocks();
          continue;
        }
        valid(at(pos) == 4 && at(pos + 5) == 0);
        pos += 6;
      } else {
        valid(kind == 44);
        int w = word(pos + 4), h = word(pos + 6);
        valid(w > 0 && h > 0 && word(pos) + w <= width && word(pos + 2) + h <= height);
        int local = palette(pos + 8);
        valid(palette(10) + local > 0);
        require(++frames <= 300 && (long) frames * width * height <= 100000000, 400, "GIF 过长或尺寸过大，请缩小后重试");
        pos += 9 + local;
        int bits = at(pos++);
        valid(bits >= 2 && bits <= 8 && at(pos) > 0);
        blocks();
      }
      out.write(data, start, pos - start);
      if (still && frames > 0) {
        out.write(59);
        return out.toByteArray();
      }
    }
    throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "缺少 GIF 结束标记");
  }
}
