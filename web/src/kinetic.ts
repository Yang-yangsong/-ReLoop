// 转场片头：每一幕在同一画布坐标系里排版，场景交接时保留前后两层。
export const duration = 10.4;
const bg = "#f4f3eb",
  K = "#101112",
  B = "#103eea",
  G = "#25eb88",
  Y = "#ffcf00",
  R = "#ff5324",
  pi = Math.PI;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => 1 - (1 - clamp(n)) ** 4;
const smooth = (n: number) => {
  const v = clamp(n);
  return v * v * (3 - 2 * v);
};
const spring = (n: number) => 1 + 2.6 * (clamp(n) - 1) ** 3 + 1.6 * (clamp(n) - 1) ** 2;
export function graphic(el: HTMLCanvasElement) {
  const c = el.getContext("2d")!;
  const imgs = ["camera", "lens", "film", "vinyl", "phones", "room"].map((key) => {
    const image = new Image();
    image.src = import.meta.env.BASE_URL + (key === "room" ? "room-night.webp" : "objects/" + key + ".webp");
    return image;
  });
  const plates = imgs.map((image, k) => {
    const plate = document.createElement("canvas");
    plate.width = plate.height = 740;
    const b = plate.getContext("2d")!;
    image
      .decode()
      .then(() => {
        b.fillStyle = "#fff";
        b.fillRect(0, 0, 740, 740);
        const h = k === 5 ? 860 : 1170;
        b.drawImage(
          image,
          370 - (h * image.width) / image.height / 2,
          370 - h / 2,
          (h * image.width) / image.height,
          h,
        );
        const im = b.getImageData(0, 0, 740, 740);
        let seed = 43112;
        for (let i = 0; i < im.data.length; i += 4) {
          seed = (214013 * seed + 2531011) >>> 0;
          const d = im.data,
            v = clamp((d[i] + d[i + 1] + d[i + 2]) / 736 + (seed / 4294967296 - 0.5) * 0.17);
          if (k === 2) {
            d[i] = v * 260;
            d[i + 1] = v * 224;
            d[i + 2] = v * 18;
          } else {
            d[i] = 6 + v ** 2 * 143;
            d[i + 1] = 14 + v ** 1.68 * 192;
            d[i + 2] = 47 + v ** 0.9 * 210;
          }
        }
        b.putImageData(im, 0, 0);
        b.strokeStyle = "#ffffff38";
        for (let j = 0; j < 740; j += 64) {
          b.strokeRect(j, 0, 64, 740);
          b.strokeRect(0, j, 740, 64);
        }
      })
      .catch(() => {});
    return plate;
  });
  const mask = document.createElement("canvas");
  mask.width = 1320;
  mask.height = 340;
  const mc = mask.getContext("2d")!;
  function block(x: number, y: number, w: number, h: number, col = K) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  function rule(x: number, y: number, u: number, v: number, w = 1.4, col = K) {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function dot(x: number, y: number, r: number, col = K) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, pi * 2);
    c.fill();
  }
  function place(x: number, y: number, s: number, r: number, fn: () => void) {
    c.save();
    c.translate(x, y);
    c.rotate(r);
    c.scale(s, s);
    fn();
    c.restore();
  }
  function font(size: number, style: string) {
    return style === "i"
      ? "italic " + size + 'px "Times New Roman",serif'
      : style === "m"
        ? "bold " + size + "px Consolas,monospace"
        : "1000 " + size + 'px Arial,"Microsoft YaHei",sans-serif';
  }
  function text(
    word: string,
    x: number,
    y: number,
    size: number,
    color = K,
    style = "b",
    width = 0,
    outline = false,
  ) {
    c.save();
    c.translate(x, y);
    c.font = font(size, style);
    if (width) c.scale(width / Math.max(1, c.measureText(word).width), 1);
    c.lineWidth = Math.max(1.5, size / 64);
    c.strokeStyle = c.fillStyle = color;
    if (outline) c.strokeText(word, 0, 0);
    else {
      c.fillText(word, 0, 0);
      if (style === "b" && size > 95) c.strokeText(word, 0, 0);
    }
    c.restore();
  }
  function grid(x: number, y: number, w: number, h: number) {
    for (let j = 0; j <= w; j += 24) rule(x + j, y, x + j, y + h, 1, "#1618244f");
    for (let j = 0; j <= h; j += 24) rule(x, y + j, x + w, y + j, 1, "#1618244f");
  }
  function fragment(i: number, x: number, y: number, w: number, h: number, t: number) {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    const size = Math.max(w, h) * 1.38;
    c.drawImage(
      plates[i],
      x - (size - w) * (0.5 + 0.46 * Math.sin(t)),
      y - (size - h) * (0.5 + 0.4 * Math.cos(t * 1.13)),
      size,
      size,
    );
    c.restore();
  }
  function cutout(i: number, x: number, y: number, s: number, t: number) {
    if (imgs[i].naturalWidth) place(x, y, 1, t, () => c.drawImage(imgs[i], -s / 2, -s / 2, s, s));
  }
  function flare(x: number, y: number, r: number, t: number, col = Y) {
    place(x, y, r, t, () => {
      c.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i * pi) / 12,
          f = i % 2 ? 0.39 : 1;
        c.lineTo(Math.cos(a) * f, Math.sin(a) * f);
      }
      c.closePath();
      c.fillStyle = col;
      c.fill();
      c.strokeStyle = K;
      c.lineWidth = 2.6 / r;
      c.stroke();
    });
  }
  function arrow(x: number, y: number, d: number, r: number) {
    place(x, y, 1, r, () => {
      rule(0, 0, d, 0, 5);
      rule(d - 22, -18, d, 0, 5);
      rule(d - 22, 18, d, 0, 5);
    });
  }
  function trace(x: number, y: number, rx: number, ry: number, r: number, t: number, col: string) {
    c.save();
    c.lineCap = "round";
    c.beginPath();
    c.ellipse(x, y, rx, ry, r, -2.3, -2.3 + clamp(t) * pi * 2);
    c.lineWidth = 21;
    c.strokeStyle = col;
    c.stroke();
    c.restore();
  }
  // A roll of film wearing a single camera lens. The perforations are also its feet.
  function spool(x: number, y: number, t: number, size: number, variant = 0) {
    if (size <= 0) return;
    place(x, y - 16 * Math.abs(Math.sin(t * 6)) * size, size, Math.sin(6 * t) * 0.13, () => {
      for (const sign of [-1, 1]) {
        rule(19 * sign, 21, sign * 31, 57 + sign * 9 * Math.sin(t * 6), 6);
        block(sign * 31 - 12, 55 + sign * 9 * Math.sin(t * 6), 26, 10);
        rule(34 * sign, -5, 61 * sign, 24 * Math.sin(t * 6 + sign), 5);
        dot(sign * 61, 24 * Math.sin(t * 6 + sign), 7);
      }
      block(-37, -51, 74, 96);
      block(-16, -64, 32, 15);
      block(-33, -41, 66, 74, [Y, G, "#fdf7d8", R][variant % 4]);
      block(-33, 19, 66, 9, K);
      for (let j = 0; j < 5; j++) block(-27 + j * 12, 21, 6, 4, bg);
      dot(0, -11, 26);
      dot(0, -11, 21, "#f8f8f1");
      dot(0, -11, 18, B);
      dot(6 * Math.sin(t * 3), -10, 11);
      dot(-5, -18, 5, bg);
      if (variant === 2) {
        block(-45, -49, 91, 5);
        block(-30, -60, 60, 13);
      }
    });
  }
  function spell(
    word: string,
    x: number,
    y: number,
    w: number,
    h: number,
    t: number,
    color: string,
    stroke = false,
  ) {
    const cell = w / word.length;
    Array.from(word).forEach((letter, i) => {
      const p = t - i * 0.045;
      if (p <= 0) return;
      const s = spring(p / 0.36);
      c.save();
      c.globalAlpha = clamp(p * 9);
      c.translate(x + i * cell, y + (i % 2 ? 1 : -1) * h * 0.85 * (1 - s));
      c.scale(1, s);
      const glyph = letter === "I" ? 0.42 : 0.946;
      text(letter, ((0.946 - glyph) * cell) / 2, 0, h, color, "b", cell * glyph, stroke);
      c.restore();
    });
  }
  function masked(word: string, x: number, y: number, w: number, h: number, t: number) {
    mc.clearRect(0, 0, 1320, 340);
    mc.save();
    mc.font = font(340, "b");
    mc.scale(1300 / mc.measureText(word).width, 1);
    mc.fillText(word, 0, 294);
    mc.restore();
    mc.globalCompositeOperation = "source-in";
    mc.drawImage(plates[0], 0, -443 + 165 * Math.sin(t * 2.1), 1320, 1200);
    mc.globalCompositeOperation = "source-over";
    c.drawImage(mask, x, y, w, h);
  }
  function ruler(x: number, y: number) {
    for (let i = 0; i <= 22; i++) rule(x + i * 7, y, x + i * 7, y + (i % 5 === 0 ? 13 : 6));
    rule(x, y, x + 154, y);
  }
  function badge(x: number, y: number) {
    for (let i = 0; i < 12; i++) block(x + i * 6, y, 1 + ((i * 3) % 4), 21);
    [K, G, B, Y, R].forEach((color, i) => block(x + i * 15, y + 23, 15, 5, color));
  }
  function shot(k: number, t: number) {
    if (k === 0) {
      grid(398, 47, 192, 144);
      grid(78, 292, 144, 192);
      grid(920, 287, 192, 168);
      text("on", 67, 119, 73, K, "i");
      text("Campus", 144, 151, 107, K, "i", 330);
      text("after", 737, 483, 72, K, "i");
      text("class.", 907, 523, 96, K, "i");
      for (let i = 0; i < 6; i++) {
        const top = 187 + (i % 2) * 48 + (1 - ease((t - i * 0.047) / 0.48)) * (i % 2 ? -342 : 397);
        fragment(i, 63 + i * 180, top, 174, 173, t + i * 0.9);
        block(63 + i * 180, top + (i % 2 ? 0 : 167), 174, 6, i % 2 ? Y : B);
      }
      for (let i = 0; i < 5; i++)
        spool(140 + i * 221, 296, t - 0.17 * i, 1.1 * spring((t - 0.27 - i * 0.102) / 0.38), i);
      flare(1003, 122, 38, t * 2);
      arrow(550, 473, 100, -0.61);
    } else if (k === 1) {
      grid(468, 308, 312, 192);
      for (let i = 0; i < 4; i++) {
        const x = 68 + i * 86,
          y = 106 + (i % 2) * 58 + (1 - ease((t - i * 0.06) / 0.48)) * (i % 2 ? 460 : -460);
        if (i === 0) block(x, y, 136, 331);
        else fragment(i - 1, x, y, 84, 344, t * 0.8 + i);
        if (i === 1) block(x, y, 84, 49, G);
      }
      spool(125, 306, t, 1.09);
      block(432, 251, 435 * ease(t / 0.53), 50, G);
      spell("FIND", 427, 285, 436, 189, t - 0.025, K);
      text("a", 436, 380, 79, K, "i");
      spell("GEM", 521, 447, 308, 148, t - 0.3, K, true);
      place(1005, 302, 1, pi / 4 + pi * (1 - ease(t / 0.64)), () => {
        block(-117, -117, 234, 234, Y);
        fragment(2, -111, -111, 222, 222, t);
      });
      flare(880, 109, 36, t * 3, G);
      arrow(834, 456, 102, 0.64);
      cutout(1, 1005, 304, 281, 0.18 * Math.sin(t * 5));
    } else if (k === 2) {
      grid(128, 313, 264, 168);
      grid(772, 94, 288, 168);
      text("THE", 99, 143, 64, K, "b", 165, true);
      spell("L", 79, 417, 217, 315, t - 0.02, K);
      spell("P", 874, 417, 244, 315, t - 0.18, K);
      const extent = 2 * pi * ease((t - 0.05) / 0.57);
      // The two O's share a film path. Draw the overpass last, including its perforations.
      const point = (a: number) => [578 + 240 * Math.sin(a), 303 + 98 * Math.sin(2 * a)];
      const path = (from: number, to: number, width: number, color: string) => {
        c.beginPath();
        for (let i = 0; i <= 180; i++) {
          const [x, y] = point(from + ((to - from) * i) / 180);
          if (!i) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
      };
      const perforate = (start: number, stop: number) => {
        const step = pi / 62;
        for (let a = start + ((t * 2.8) % step); a < stop; a += step) {
          const [x, y] = point(a);
          const r = Math.atan2(196 * Math.cos(2 * a), 240 * Math.cos(a));
          place(x, y, 1, r, () => {
            for (const side of [-1, 1]) block(-3, side * 15 - 2, 6, 4, bg);
          });
        }
      };
      path(0, extent, 46, B);
      perforate(0, extent);
      if (extent > pi + 0.38) {
        path(pi - 0.27, pi + 0.27, 56, bg);
        path(pi - 0.3, pi + 0.3, 46, B);
        perforate(pi - (6 * pi) / 62, pi + (6 * pi) / 62);
      }
      const a = extent < 2 * pi ? extent : 2 * pi * (t - 0.62);
      const [x, y] = point(a);
      const r = Math.atan2(196 * Math.cos(2 * a), 240 * Math.cos(a));
      place(x, y, spring((t - 0.07) / 0.32), r, () => {
        block(-31, -21, 62, 42, bg);
        block(-28, -18, 56, 36, R);
        rule(-17, 0, 15, 0, 4, bg);
        rule(4, -10, 16, 0, 4, bg);
        rule(4, 10, 16, 0, 4, bg);
      });
      flare(317, 483, 41, t * 3, R);
      arrow(783, 163, 100, -0.77);
      text("goes on.", 666, 523, 102, K, "i");
      text("35 MM    /    CONTINUOUS", 386, 143, 16, B, "m");
    } else if (k === 3) {
      const pan = smooth((t - 0.62) / 0.54) * 409;
      c.save();
      c.translate(-pan, 0);
      text("Pass", 75, 206, 127, K, "i");
      grid(188, 342, 312, 176);
      block(0, 302, 1360 * ease(t / 0.5), 46, Y);
      spell("IT", 94, 408, 347, 276, t, K);
      for (let i = 0; i < 3; i++)
        fragment(i, 451 + 545 * (1 - ease((t - 0.047 * i) / 0.4)), 140 + i * 119, 248, 85, 1.63 * t);
      spell("ON", 740, 441, 378, 310, t - 0.34, B);
      arrow(740, 92, 115, 0.51);
      flare(1094, 163, 44, t * 4);
      spool(554, 314, t, 0.91, 1);
      fragment(5, 1167, 146, 275, 301, t);
      cutout(4, 1297, 273, 357, 0.31 - 0.4 * t);
      text("TO SOMEONE", 1005, 530, 74, K, "b", 511, true);
      c.restore();
    } else if (k === 4) {
      grid(87, 87, 264, 192);
      grid(841, 332, 264, 168);
      c.save();
      c.translate(0, (1 - ease(t / 0.45)) * 480);
      masked("REPLAY", 59, 131, 1090, 328, t);
      block(368, 409, 372 * ease(t), 19, Y);
      text("your day.", 493, 535, 118, K, "i");
      spool(645, 345, t, 0.82, 2);
      flare(1057, 107, 47, t * 2, G);
      arrow(86, 470, 149, -0.4);
      c.restore();
    } else {
      c.save();
      c.globalAlpha = 0.19;
      cutout(0, 338, 287, 1050, 0.05 - 0.18 * t);
      c.restore();
      grid(329, 282, 312, 216);
      fragment(5, 1019, 73, 92, 174, 1.2 * t);
      trace(650, 318, 440, 142, 0.129, t * 1.02, B);
      spell("TAKE", 86, 392, 530, 212, t, K);
      spell("TWO", 647, 392, 479, 218, t - 0.16, R);
      spool(814, 136, t, 1.02);
      flare(178, 467, 42, t * 3, Y);
      text("下一幕，由你接手。", 553, 531, 43);
      arrow(975, 420, 115, 0.8);
      const f = smooth((t - 1.57) / 0.58);
      if (f > 0) {
        dot(605, 300, f * 850, R);
        cutout(0, 600, 301, f * 1260, 1.14 * (1 - f));
      }
    }
  }
  return (time: number) => {
    const w = el.width,
      h = el.height;
    if (!w || !h) return;
    const s = Math.min(w / 1200, h / 605);
    c.setTransform(1, 0, 0, 1, 0, 0);
    block(0, 0, w, h, bg);
    c.translate(w / 2, h / 2);
    c.scale(s, s);
    c.translate(-600, -300);
    const top = 300 - h / (2 * s),
      bottom = 600 - top,
      phone = top < -180;
    const timeline = [0, 1.84, 3.39, 4.98, 6.74, 8.22, duration + 0.1];
    const k = timeline.findIndex((stamp) => stamp > time) - 1;
    if (k < 0) return;
    const t = time - timeline[k],
      u = smooth(t / 0.34),
      vertical = k === 3 || k === 5;
    if (phone) {
      const high = (-top - 150) * 0.81;
      fragment(5, 0, top + 154, 1200, high, t * 0.61 + k);
      fragment(k % 2 ? 0 : 1, 0, bottom - 112 - high, 1200, high, t * 0.68);
      text(
        ["图书馆", "寻找", "循环", "接力", "回放", "转场"][k],
        59,
        top + 92 + high * 0.79,
        Math.min(200, high * 0.79),
        bg,
      );
      text("CAMPUS  /  0" + (k + 1), 60, bottom - 144, Math.min(118, high * 0.58), Y, "b", 1050);
      flare(1013, top + 101 + high * 0.5, 81, time * 2, k === 2 ? R : G);
    }
    if (k > 0 && u < 1) {
      c.save();
      c.translate(vertical ? 0 : -1280 * u, vertical ? -740 * u : 0);
      shot(k - 1, time - timeline[k - 1]);
      c.restore();
      c.save();
      c.translate(vertical ? 0 : 1280 * (1 - u), vertical ? 740 * (1 - u) : 0);
      shot(k, t);
      c.restore();
    } else shot(k, t);
    const edge = phone ? 2 : 1;
    text("#0" + (k + 1) + ".", 45, top + 61 * edge, 38 * edge);
    text("TT    /    MOTION STUDIES", 45 + 114 * edge, top + 56 * edge, 14 * edge, K, "m");
    ruler(53, bottom - 47);
    badge(1065, bottom - 65);
    badge(643, top + 32);
    text("转场    /    校园二手市集", 456, bottom - 29, 14 * edge, K, "m");
    for (const x of [26, 1174])
      for (const y of [top + 22, bottom - 22]) {
        rule(x, y, x + (x === 26 ? 24 : -24), y, 2.5);
        rule(x, y, x, y + (y < 300 ? 24 : -24), 2.5);
      }
  };
}
