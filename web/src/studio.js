import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const pi = Math.PI;
const black = 0x212320,
  silver = 0xbdbeb9,
  white = 0xfff6dc,
  orange = 0xf45c20,
  green = 0x556947;
export function model(kind) {
  const group = new T.Group();
  const mat = (color, metalness = 0, roughness = 0.48) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const steel = mat(silver, 0.84, 0.23),
    dark = mat(0x191b1b, 0.54, 0.35),
    rubber = mat(0x171818, 0, 0.8);
  function put(geometry, c, x, y, z) {
    const m = new T.Mesh(geometry, c.isMaterial ? c : mat(c));
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  function box(c, x, y, z, w, h, d, r = 0.05) {
    return put(new RoundedBoxGeometry(w, h, d, 4, r), c, x, y, z);
  }
  function cylinder(c, x, y, z, r, d, vertical = false, r2 = r) {
    const m = put(new T.CylinderGeometry(r, r2, d, 80), c, x, y, z);
    if (!vertical) m.rotation.x = pi / 2;
    return m;
  }
  function ring(c, x, y, z, r, t) {
    return put(new T.TorusGeometry(r, t, 16, 96), c, x, y, z);
  }
  function tube(c, pts, t) {
    return put(
      new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 64, t, 12, false),
      c,
      0,
      0,
      0,
    );
  }
  function label(txt, c, x, y, z, w, h, font = "bold 82px Arial") {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = c;
    ctx.fillText(txt, 320, 67, 636);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const m = put(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      x,
      y,
      z,
    );
    return m;
  }
  if (kind === "camera") {
    const leather = mat(0x222423, 0, 0.7);
    const skin = new Uint8Array(256 * 256);
    for (let i = 0; i < skin.length; i++) skin[i] = (i * i * 233 + i * 143) % 251;
    const map = new T.DataTexture(skin, 256, 256, T.RedFormat);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(2, 1);
    map.needsUpdate = true;
    leather.bumpMap = map;
    leather.bumpScale = 0.14;
    box(steel, 0, 0, 0, 3.6, 2.04, 1.05, 0.2);
    box(leather, 0, -0.16, 0, 3.625, 1.4, 1.075, 0.15);
    box(steel, 0, 0.8, 0, 3.61, 0.55, 1.06, 0.145);
    box(dark, 0, 0.545, 0, 3.56, 0.04, 1.05, 0.015);
    box(steel, 0, -0.934, 0, 3.59, 0.22, 1.055, 0.09);
    for (const [x, r, h] of [
      [-1.19, 0.36, 0.18],
      [1.17, 0.32, 0.18],
      [-0.5, 0.18, 0.1],
    ]) {
      cylinder(dark, x, 1.08, 0, r, 0.13, true);
      cylinder(steel, x, 1.16, 0, r, h, true);
      cylinder(x === -0.5 ? orange : dark, x, 1.18 + h / 2, 0, r * 0.71, 0.04, true);
      for (let i = 0; i < 38; i++)
        cylinder(
          steel,
          x + Math.sin((i * pi) / 19) * r,
          1.16,
          Math.cos((i * pi) / 19) * r,
          0.012,
          h * 0.82,
          true,
        );
    }
    box(dark, 0.88, 0.81, 0.53, 0.76, 0.36, 0.052, 0.06);
    box(mat(0x273944, 0.5, 0.09), 0.88, 0.81, 0.566, 0.6, 0.26, 0.03, 0.035);
    box(0x8ba398, 0.73, 0.87, 0.585, 0.25, 0.026, 0.01);
    box(dark, 1.445, 0.81, 0.528, 0.22, 0.24, 0.04, 0.03);
    box(0x383b37, -0.25, 1.098, -0.1, 0.55, 0.11, 0.51, 0.04);
    label("TAKE TWO", "#161b17", -1, 0.811, 0.539, 1.28, 0.265, "italic 900 103px Arial");
    label("T–35", "#f2eee6", 1.31, -0.55, 0.542, 0.56, 0.116);
    cylinder(steel, -1.33, 0.17, 0.54, 0.127, 0.054);
    cylinder(orange, -1.33, 0.17, 0.58, 0.095, 0.04);
    for (const s of [-1, 1]) {
      box(steel, s * 1.82, 0.48, 0, 0.2, 0.15, 0.2);
      ring(steel, s * 1.93, 0.45, 0, 0.108, 0.032);
    }
    // 背面也保留可交互视角下可见的取景窗、过片杆、机背和底部螺丝。
    box(rubber, 0, -0.13, -0.55, 3.18, 1.34, 0.1, 0.09);
    box(dark, 0, -0.1, -0.62, 2.05, 1.16, 0.08, 0.04);
    box(leather, 0, -0.1, -0.67, 1.86, 0.99, 0.03, 0.025);
    box(dark, -0.86, 0.81, -0.55, 0.75, 0.41, 0.18, 0.07);
    box(mat(0x172c37, 0.55, 0.11), -0.86, 0.81, -0.65, 0.54, 0.29, 0.05);
    for (const s of [-1, 1]) {
      cylinder(steel, s * 1.41, 0.83, -0.54, 0.062, 0.016);
      box(black, s * 1.41, 0.83, -0.557, 0.088, 0.016, 0.01);
      cylinder(dark, s * 1.29, -1.047, 0, 0.078, 0.025, true);
    }
    cylinder(dark, 0, -1.04, 0, 0.17, 0.036, true);
    cylinder(steel, 0, -1.064, 0, 0.114, 0.038, true);
    const back = label("TAKE TWO   /   35 MM", "#ddded3", 0, -0.12, -0.69, 1.53, 0.22);
    back.rotation.y = pi;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 22; i++) {
        const t = (pi * i) / 11;
        box(
          white,
          s * 1.18 + 0.21 * Math.sin(t),
          1.28,
          0.21 * Math.cos(t),
          0.009,
          0.006,
          i % 2 ? 0.03 : 0.06,
          0.001,
        ).rotation.y = t;
      }
    }
    const startLens = group.children.length;
    const x = 0.1,
      y = -0.115;
    for (const [c, r, z, d] of [
      [dark, 0.98, 0.54, 0.13],
      [steel, 0.935, 0.64, 0.11],
      [dark, 0.9, 0.75, 0.14],
      [black, 0.87, 0.92, 0.22],
      [steel, 0.854, 1.04, 0.05],
      [dark, 0.86, 1.17, 0.24],
      [black, 0.825, 1.32, 0.12],
      [dark, 0.79, 1.41, 0.1],
    ]) {
      cylinder(c, x, y, z, r, d);
    }
    for (let i = 0; i < 112; i++) {
      const a = (pi * i) / 56;
      box(
        dark,
        x + Math.cos(a) * 0.856,
        y + Math.sin(a) * 0.856,
        1.17,
        0.03,
        0.023,
        0.194,
        0.009,
      ).rotation.z = a;
    }
    for (const [r, z, c] of [
      [0.82, 1.38, black],
      [0.771, 1.456, steel],
      [0.743, 1.46, black],
      [0.576, 1.46, dark],
      [0.535, 1.47, black],
      [0.493, 1.485, dark],
      [0.434, 1.49, black],
    ])
      ring(c, x, y, z, r, 0.018);
    cylinder(mat(0x121d2b, 0.74, 0.11), x, y, 1.47, 0.46, 0.03);
    const lens = put(new T.SphereGeometry(0.395, 64, 32), mat(0x142534, 0.72, 0.075), x, y, 1.481);
    lens.scale.z = 0.25;
    ring(0x232e35, x, y, 1.56, 0.257, 0.015);
    const glass = put(new T.SphereGeometry(0.239, 48, 24), mat(0x080a14, 0.56, 0.13), x, y, 1.55);
    glass.scale.z = 0.26;
    const shine = put(
      new T.SphereGeometry(0.078, 24, 12),
      new T.MeshBasicMaterial({ color: 0xb0d2ea }),
      x - 0.14,
      y + 0.145,
      1.6,
    );
    shine.scale.set(1.2, 0.5, 0.14);
    shine.rotation.z = 0.6;
    for (const [txt, start] of [
      ["S C I T P O   O W T   T T", 1.29],
      ["1 : 2 . 8    f = 3 5 m m", 4.38],
    ]) {
      Array.from(txt).forEach((ch, i) => {
        const a = start - i * 0.112;
        label(
          ch,
          "#ebebd7",
          x + Math.sin(a) * 0.657,
          y + Math.cos(a) * 0.657,
          1.473,
          0.48,
          0.119,
          "bold 99px Arial",
        ).rotation.z = -a + Number(start > 3) * pi;
      });
    }
    for (let i = 0; i < 18; i++)
      box(
        i === 9 ? orange : white,
        x + 0.878 * Math.cos(i * 0.15),
        y + 0.878 * Math.sin(i * 0.15),
        0.91,
        0.016,
        0.025,
        0.065,
        0.005,
      ).rotation.z = i * 0.15;
    const optics = group.children.slice(startLens).map((part) => {
      const z = part.position.z;
      const layer = z < 0.7 ? 0 : z < 0.81 ? 1 : z < 1.09 ? 2 : z < 1.3 ? 3 : z < 1.476 ? 4 : 5;
      return { part, z, layer };
    });
    // 镜组分离时露出光圈叶片与镀膜玻璃，各自沿镜头局部光轴移动。
    const blades = [];
    for (let i = 0; i < 9; i++) {
      const a = (i * 2 * pi) / 9;
      const m = box(dark, x + Math.cos(a) * 0.39, y + Math.sin(a) * 0.39, 0.836, 0.53, 0.33, 0.022, 0.01);
      blades.push({ m, a });
    }
    const glassParts = [];
    for (const [z, r, layer] of [
      [0.8, 0.73, 1.52],
      [1.07, 0.69, 2.46],
      [1.28, 0.64, 3.55],
    ]) {
      const g = put(new T.SphereGeometry(r, 48, 24), mat(0x29424a, 0.64, 0.08), x, y, z);
      g.material.transparent = true;
      g.material.opacity = 0.78;
      g.scale.z = 0.105;
      const rim = ring(steel, x, y, z, r, 0.017);
      glassParts.push({ g, rim, z, layer });
    }
    group.userData.focus = (v) => {
      for (const { part, z, layer } of optics) part.position.z = z + v * layer * 0.675;
      for (const { m, a } of blades) {
        m.position.z = 0.84 + v * 0.68;
        m.rotation.z = a + 0.38 + 0.56 * v;
        m.visible = v > 0.02;
      }
      for (const { g, rim, z, layer } of glassParts) {
        g.position.z = rim.position.z = z + v * layer * 0.675;
        g.visible = rim.visible = v > 0.02;
      }
    };
    group.userData.focus(0);
    group.rotation.set(0.285, -0.49, 0.205);
  } else if (kind === "film") {
    const print = document.createElement("canvas");
    print.width = 1536;
    print.height = 768;
    const ctx = print.getContext("2d");
    ctx.fillStyle = "#ffc631";
    ctx.fillRect(0, 0, 1536, 768);
    ctx.fillStyle = "#e84920";
    ctx.fillRect(0, 0, 1536, 169);
    ctx.fillRect(0, 720, 1536, 48);
    ctx.textAlign = "center";
    ctx.fillStyle = "#201f19";
    ctx.font = "900 100px Arial";
    ctx.fillText("TAKE TWO", 768, 300);
    ctx.font = "900 275px Arial";
    ctx.fillText("400", 768, 550);
    ctx.font = "bold 41px monospace";
    ctx.fillText("COLOR   /   36 EXP", 768, 646);
    ctx.fillStyle = "#ffebcf";
    ctx.font = "italic 900 74px Arial";
    ctx.fillText("DAYLIGHT", 768, 114);
    ctx.fillStyle = "#262624";
    for (let i = 0; i < 42; i++) ctx.fillRect(144 + i * 7, 244, 2 + (i % 4), 405);
    const tex = new T.CanvasTexture(print);
    tex.colorSpace = T.SRGBColorSpace;
    const wrap = put(
      new T.CylinderGeometry(0.91, 0.91, 2.32, 96, 1, true),
      new T.MeshStandardMaterial({ map: tex, roughness: 0.46 }),
      0,
      -0.14,
      0,
    );
    wrap.rotation.y = pi;
    cylinder(black, 0, -0.14, 0, 0.894, 2.44, true);
    for (const y of [-1.36, 1.08]) {
      cylinder(dark, 0, y, 0, 0.96, 0.16, true);
      cylinder(rubber, 0, y + 0.087, 0, 0.88, 0.033, true);
      ring(black, 0, y + 0.11, 0, 0.84, 0.028).rotation.x = pi / 2;
    }
    cylinder(dark, 0, 1.26, 0, 0.45, 0.26, true);
    cylinder(rubber, 0, 1.42, 0, 0.324, 0.18, true);
    cylinder(steel, 0, 1.508, 0, 0.221, 0.018, true);
    cylinder(black, 0, 1.52, 0, 0.172, 0.025, true);
    box(black, -0.86, -0.16, -0.04, 0.36, 2.28, 0.25);
    box(0x623a24, -1.14, -0.15, -0.036, 0.33, 2.1, 0.023);
    group.rotation.set(0.32, 0.19, -0.225);
  } else if (kind === "lens") {
    for (const [r, y, h, c] of [
      [1.22, -1, 0.35, steel],
      [1.32, -0.73, 0.23, dark],
      [1.34, -0.42, 0.36, black],
      [1.28, -0.13, 0.2, steel],
      [1.29, 0.08, 0.25, dark],
      [1.35, 0.48, 0.62, rubber],
      [1.34, 0.92, 0.28, dark],
    ]) {
      cylinder(c, 0, y, 0, r, h, true);
    }
    for (let i = 0; i < 100; i++) {
      const a = (pi * i) / 50;
      box(dark, 1.35 * Math.sin(a), 0.48, 1.35 * Math.cos(a), 0.048, 0.62, 0.04, 0.01).rotation.y = a;
      if (i % 2 === 0)
        box(
          i === 0 ? orange : white,
          1.295 * Math.sin(a),
          0.07,
          1.295 * Math.cos(a),
          0.02,
          i % 4 ? 0.09 : 0.18,
          0.015,
        ).rotation.y = a;
    }
    for (const r of [1.31, 1.23, 0.93, 0.88, 0.83, 0.72])
      ring(r === 1.23 ? steel : black, 0, 1.07, 0, r, 0.024).rotation.x = pi / 2;
    put(new T.SphereGeometry(0.8, 64, 48), mat(0x243749, 0.68, 0.09), 0, 1.036, 0).scale.y = 0.21;
    cylinder(mat(0x081723, 0.7, 0.15), 0, 1.188, 0, 0.36, 0.027, true);
    label("50 / 1.8", "#f2ecdd", 0, -0.44, 1.352, 1.3, 0.24);
    group.rotation.set(0.65, -0.19, -0.295);
  } else if (kind === "phones") {
    for (let i = 0; i < 2; i++) {
      const a = Array.from({ length: 17 }, (_, j) => [
        1.33 * Math.cos((j * pi) / 16),
        0.03 + 1.64 * Math.sin((j * pi) / 16),
        i ? 0.11 : -0.11,
      ]);
      tube(i ? orange : 0xd94b18, a, 0.155);
    }
    for (const s of [-1, 1]) {
      const cup = new T.Group();
      group.add(cup);
      for (const [c, x, w] of [
        [0xac3810, 0, 0.48],
        [orange, 0.12, 0.46],
        [0xfc783c, 0.31, 0.34],
        [0xed5a20, -0.26, 0.18],
      ]) {
        const m = box(c, x * s, 0, 0, w, 1.51, 1.16, 0.25);
        cup.add(m);
      }
      const pad = ring(0x8d3015, -s * 0.4, 0, 0, 0.49, 0.158);
      pad.rotation.y = pi / 2;
      pad.scale.y = 1.25;
      cup.add(pad);
      cup.rotation.z = -s * 0.28;
      cup.position.set(s * 1.04, -0.66, 0);
      box(steel, s * 1.32, 0.045, 0, 0.16, 0.74, 0.3, 0.055);
    }
    group.rotation.set(0.1, -0.61, -0.23);
  } else if (kind === "books") {
    for (let i = 0; i < 3; i++) {
      const b = new T.Group();
      group.add(b);
      const c = [0x224546, 0xf48540, 0xffe9ba][i];
      b.add(box(0xfff7e9, 0, 0, 0, 3, 0.4, 2.16, 0.035));
      for (const s of [-1, 1]) b.add(box(c, 0, s * 0.225, 0, 3.08, 0.054, 2.3, 0.022));
      b.add(box(c, 0, 0, 1.09, 3.09, 0.49, 0.15, 0.06));
      b.add(
        label(
          ["FORM  &  SPACE", "Colour Studies", "THE ART OF TYPE"][i],
          i === 2 ? "#27281d" : "#fff7de",
          0,
          0,
          1.17,
          2.35,
          0.265,
        ),
      );
      b.position.y = (i - 1) * 0.52;
      b.rotation.y = [0.12, -0.18, 0.05][i];
      if (i === 2) {
        const title = label("TYPE", "#27291e", 0, 0.256, 0.01, 2.95, 1.18, "900 132px Arial");
        title.rotation.x = -pi / 2;
        b.add(title);
      }
    }
    group.rotation.set(0.42, -0.32, 0.02);
  } else if (kind === "bag") {
    for (const s of [-1, 1])
      tube(
        0x404b34,
        [
          [s * 0.52, 1, -0.39],
          [s * 0.95, 0.6, -1.04],
          [s * 1.07, -0.74, -1],
          [s * 0.79, -1.1, -0.45],
        ],
        0.155,
      );
    tube(
      0x514434,
      [
        [-0.31, 1.32, 0],
        [0, 1.85, 0],
        [0.31, 1.32, 0],
      ],
      0.08,
    );
    box(green, 0, 0, 0, 2.45, 3.05, 1.27, 0.46);
    box(0x414e33, 0, 0.74, 0.36, 2.46, 1.45, 0.71, 0.3);
    box(0x81915c, 0, 0.82, 0.43, 2.46, 1.39, 0.66, 0.29);
    box(0x718353, 0, -0.77, 0.63, 1.86, 1.1, 0.5, 0.18);
    box(0x343b28, 0, -0.45, 0.885, 1.62, 0.044, 0.02);
    box(0xb66938, 0.53, -0.59, 0.916, 0.095, 0.32, 0.046);
    for (const s of [-1, 1]) {
      box(0x6c472d, s * 0.79, 0.7, 0.79, 0.155, 1.32, 0.073);
      box(0xd1a16b, s * 0.79, 0.32, 0.832, 0.22, 0.18, 0.061);
    }
    box(white, 0, 0.74, 0.79, 0.72, 0.4, 0.03);
    label("FIELD", "#24382b", 0, 0.74, 0.811, 0.64, 0.138);
    group.rotation.set(0.12, -0.48, -0.075);
  } else if (kind === "lamp") {
    cylinder(white, 0, -1.34, 0, 0.84, 0.14, true, 0.97);
    cylinder(0xe0c698, 0, -0.51, 0, 0.24, 1.59, true, 0.63);
    put(new T.SphereGeometry(1.53, 80, 48, 0, 2 * pi, 0, pi / 2), mat(0xffe9b9, 0.18, 0.26), 0, 0.08, 0);
    ring(white, 0, 0.08, 0, 1.51, 0.042).rotation.x = pi / 2;
    cylinder(white, 0, 0.08, 0, 1.49, 0.045, true);
    tube(
      steel,
      [
        [0.84, 0.075, 0],
        [0.84, -0.55, 0],
      ],
      0.013,
    );
    put(new T.SphereGeometry(0.077), orange, 0.84, -0.55, 0);
    group.rotation.set(0.13, 0.1, 0);
  } else if (kind === "ball") {
    put(new T.SphereGeometry(1.46, 64, 48), 0xcb5922, 0, 0, 0);
    for (let i = 0; i < 2; i++)
      ring(black, 0, 0, 0, 1.452, 0.026).rotation.set((i * pi) / 2, ((1 - i) * pi) / 2, 0);
    for (const s of [-1, 1])
      tube(
        black,
        Array.from({ length: 65 }, (_, j) => {
          const a = (j * pi) / 32,
            t = s * (0.52 + 0.33 * Math.cos(2 * a));
          return [1.455 * Math.sin(t), 1.455 * Math.cos(t) * Math.cos(a), 1.455 * Math.cos(t) * Math.sin(a)];
        }),
        0.025,
      );
    group.rotation.set(0.25, 0.45, -0.4);
  } else if (kind === "cup") {
    cylinder(0x7eafc4, 0, -0.25, 0, 0.87, 2.48, true, 0.81);
    cylinder(steel, 0, 0.96, 0, 0.872, 0.15, true);
    cylinder(0x25465a, 0, 1.24, 0, 0.905, 0.47, true);
    cylinder(0x608da7, 0, 1.5, 0, 0.82, 0.11, true);
    label("WAVE", "#fcf9ec", 0, 0.04, 0.877, 1.05, 0.25);
    tube(
      0x354e59,
      [
        [0.72, 1.19, 0],
        [1.38, 1.29, 0],
        [1.43, 0.65, 0],
        [0.85, 0.44, 0],
      ],
      0.096,
    );
    group.rotation.set(0.23, -0.12, 0.19);
  } else {
    box(0xe5d7b4, -0.55, 0, -0.13, 2.88, 2.88, 0.08);
    cylinder(black, 0.43, 0, 0, 1.47, 0.105);
    for (let i = 0; i < 38; i++) ring(dark, 0.43, 0, 0.053, 0.51 + i * 0.024, 0.009);
    cylinder(orange, 0.43, 0, 0.056, 0.485, 0.012);
    cylinder(white, 0.43, 0, 0.066, 0.055, 0.01);
    label("SIDE A", "#fcf9ec", 0.43, 0.18, 0.068, 0.67, 0.14);
    group.rotation.set(0.18, -0.28, -0.09);
  }
  return group;
}

export function studio(canvas, kind, size) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size, false);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-2.55, 2.55, 2.55, -2.55, 0.1, 30);
  camera.position.z = 10;
  const pm = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  const env = pm.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.62;
  room.dispose();
  pm.dispose();
  const key = new T.DirectionalLight(0xfff5e8, 2.04);
  key.position.set(-4, 6, 4);
  const rim = new T.DirectionalLight(0xfffaef, 1.35);
  rim.position.set(5, 2, -3);
  scene.add(key, rim, new T.HemisphereLight(0xf1f8ff, 0xf6d7bc, 0.65));
  const object = model(kind);
  scene.add(object);
  const rot = object.rotation.clone();
  function draw(x = 0, y = 0, open = 0, snap = 0) {
    const t = kind === "camera" ? open : 0;
    object.userData.focus?.(t);
    object.rotation.set(rot.x + y - 0.105 * t, rot.y + x - 0.77 * t, rot.z * (1 - t) - 0.09 * t);
    object.scale.setScalar(1 - 0.325 * t + 0.075 * snap);
    // 重心跟随光轴，拆解后从任意方向观察都能让镜组留在画面内。
    const center = new T.Vector3(0, 0, 1.94 * t).applyEuler(object.rotation);
    object.position.set(-center.x * object.scale.x, -center.y * object.scale.y * 0.55, 0);
    key.intensity = 2.04 + snap * 1.6;
    renderer.render(scene, camera);
  }
  function dispose() {
    object.traverse((m) => {
      if (m.isMesh) {
        m.geometry.dispose();
        m.material.map?.dispose();
        m.material.bumpMap?.dispose();
        m.material.dispose();
      }
    });
    env.dispose();
    renderer.dispose();
  }
  function target(u, v) {
    if (kind !== "camera") return "";
    // 机顶按钮很薄。其投影周围保留触屏命中区，避免相机随指针偏转后点空。
    const release = new T.Vector3(-0.5, 1.25, 0).applyMatrix4(object.matrixWorld).project(camera);
    const up = new T.Vector3(0, 1, 0).transformDirection(object.matrixWorld);
    if (up.z > 0 && Math.hypot(u * 2 - 1 - release.x, 1 - v * 2 - release.y) < 0.122) return "shutter";
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), camera);
    const hit = ray.intersectObject(object, true).find((h) => h.object.visible);
    if (!hit) return "";
    const p = object.worldToLocal(hit.point.clone());
    if (p.y > 1.09 && Math.abs(p.x + 0.5) < 0.23) return "shutter";
    if (p.z > 0.54 && Math.hypot(p.x - 0.1, p.y + 0.115) < 1.01) return "lens";
    return "";
  }
  return { draw, dispose, target };
}
