// Keep palettes, graphic controls and image data. Strip comments and application
// metadata, and emit one loop extension regardless of the source loop count.
export function forumGif(bytes, still = false) {
  const invalid = (message = "GIF 文件损坏，请重新选择") => {
    throw Object.assign(new Error(message), { status: 400 });
  };
  const word = (i) => bytes[i] | (bytes[i + 1] << 8);
  const palette = (flags) => (flags & 128 ? 3 << ((flags & 7) + 1) : 0);
  if (bytes.length < 14 || !/^GIF8[79]a$/.test(String.fromCharCode(...bytes.subarray(0, 6)))) invalid();
  const width = word(6),
    height = word(8);
  if (!width || !height || Math.max(width, height) > 1920) invalid("GIF 最长边不能超过 1920 像素");
  let pos = 13 + palette(bytes[10]),
    frames = 0;
  if (pos >= bytes.length) invalid();
  const out = new Uint8Array(bytes.length + 20);
  out.set(bytes.subarray(0, pos));
  out[4] = 57;
  let end = pos;
  if (!still) {
    out.set([33, 255, 11, 78, 69, 84, 83, 67, 65, 80, 69, 50, 46, 48, 3, 1, 0, 0, 0], end);
    end += 19;
  }
  function blocks() {
    while (pos < bytes.length) {
      const count = bytes[pos++];
      if (!count) return;
      pos += count;
    }
    invalid();
  }
  while (pos < bytes.length) {
    const start = pos,
      kind = bytes[pos++];
    if (kind === 59) {
      if (!frames || pos !== bytes.length) invalid();
      out[end++] = 59;
      return out.slice(0, end);
    }
    if (kind === 33) {
      const label = bytes[pos++];
      if (label !== 249) {
        blocks();
        continue;
      }
      if (bytes[pos] !== 4 || bytes[pos + 5] !== 0) invalid();
      pos += 6;
    } else if (kind === 44) {
      if (pos + 10 > bytes.length) invalid();
      const w = word(pos + 4),
        h = word(pos + 6);
      if (
        !w ||
        !h ||
        word(pos) + w > width ||
        word(pos + 2) + h > height ||
        !(palette(bytes[10]) || palette(bytes[pos + 8]))
      )
        invalid();
      if (++frames > 300 || frames * width * height > 100000000) invalid("GIF 过长或尺寸过大，请缩小后重试");
      pos += 9 + palette(bytes[pos + 8]);
      const bits = bytes[pos++];
      if (bits < 2 || bits > 8 || !bytes[pos]) invalid();
      blocks();
    } else invalid();
    out.set(bytes.subarray(start, pos), end);
    end += pos - start;
    if (still && frames) {
      out[end++] = 59;
      return out.slice(0, end);
    }
  }
  invalid();
}
