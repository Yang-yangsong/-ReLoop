// 市集静物使用同一套灯光与材质。只有磁带需要在首屏实时渲染。
import * as T from "three";
export function collection(
  kind,
  { group, put, mat, box, cylinder, ring, tube, label, steel, dark, rubber, white, black, orange },
) {
  const pi = Math.PI,
    teal = 0x296859,
    navy = 0x273844,
    red = 0xc5412a,
    cream = 0xefe2bf,
    blue = 0x427398,
    gold = 0xffb537;
  const sphere = (color, x, y, z, r) => put(new T.SphereGeometry(r, 48, 32), color, x, y, z);
  const mark = (txt, x, y, z, w = 1, h = 0.2, c = "#fff2d4") =>
    label(txt, c, x, y, z, w, h, "900 96px Arial");
  const bolt = (x, y, z) => {
    cylinder(steel, x, y, z, 0.046, 0.016);
    box(dark, x, y, z + 0.012, 0.063, 0.013, 0.007, 0.003).rotation.z = 0.6;
  };
  if (kind === "cassette") {
    const casing = 0x23353a;
    box(casing, 0, 0, -0.17, 3.73, 2.38, 0.22, 0.12);
    box(0x13272d, 0, 0, -0.04, 3.49, 2.17, 0.052, 0.08);
    const hubs = [];
    for (const s of [-1, 1]) {
      const x = s * 0.81;
      cylinder(0x46261d, x, 0.09, 0.026, s < 0 ? 0.75 : 0.56, 0.14);
      for (let i = 0; i < 10; i++) ring(0x724638, x, 0.09, 0.101, 0.46 + i * (s < 0 ? 0.029 : 0.01), 0.004);
      const hub = new T.Group();
      group.add(hub);
      hub.position.set(x, 0.09, 0);
      hub.add(cylinder(cream, 0, 0, 0.128, 0.385, 0.062), cylinder(dark, 0, 0, 0.167, 0.269, 0.02));
      for (let i = 0; i < 6; i++) {
        let a = (i * pi) / 3;
        hub.add(box(white, 0.233 * Math.cos(a), 0.233 * Math.sin(a), 0.19, 0.102, 0.077, 0.067, 0.006));
        hub.children.at(-1).rotation.z = a;
      }
      hubs.push(hub);
      cylinder(steel, 1.48 * s, -0.85, 0.055, 0.102, 0.137);
    }
    tube(
      0x99572f,
      [
        [-1.55, 0.05, 0.06],
        [-1.55, -0.79, 0.06],
        [-1.46, -0.96, 0.06],
        [0, -1, 0.06],
        [1.46, -0.96, 0.06],
        [1.55, -0.79, 0.06],
        [1.36, 0.13, 0.06],
      ],
      0.025,
    );
    const lid = new T.Group();
    group.add(lid);
    const panel = (...args) => {
      const m = box(...args);
      lid.add(m);
      return m;
    };
    // 用分段外壳留出两个真实的轮轴窗口
    panel(casing, 0, 0.91, 0.205, 3.74, 0.58, 0.145, 0.07);
    panel(casing, 0, -0.82, 0.205, 3.74, 0.76, 0.145, 0.07);
    for (const s of [-1, 1]) {
      panel(casing, s * 1.605, 0.09, 0.205, 0.53, 1.14, 0.145, 0.045);
      panel(cream, s * 1.515, 0.09, 0.294, 0.367, 1.18, 0.04, 0.015);
    }
    panel(0x8eada3, 0, 0.09, 0.199, 0.61, 1.09, 0.12);
    panel(cream, 0, 0.802, 0.294, 3.4, 0.39, 0.045, 0.026);
    panel(orange, 0, -0.565, 0.295, 3.4, 0.29, 0.048, 0.02);
    panel(0x35474a, 0, -0.985, 0.305, 2.72, 0.45, 0.092, 0.05);
    for (const x of [-1.02, -0.53, 0.53, 1.02]) lid.add(cylinder(black, x, -1, 0.365, 0.084, 0.026));
    for (const z of [0.02, 0.12, 0.22]) panel(orange, 0, z, 0.275, 0.61, 0.04, 0.02, 0.008);
    lid.add(
      mark("TAKE TWO     /    MIXTAPE", -0.35, 0.8, 0.326, 2.24, 0.215, "#162520"),
      mark("C60", 1.27, 0.8, 0.326, 0.63, 0.266, "#d94116"),
      mark("A     +     NORMAL POSITION     /     TYPE I", 0, -0.562, 0.323, 2.86, 0.18),
    );
    for (const x of [-1.736, 1.736]) for (const y of [-1.059, 1.06]) bolt(x, y, -0.039);
    group.userData.focus = (t) => {
      lid.position.z = t * 2.18;
      for (const hub of hubs) {
        hub.rotation.z = -t * 4.1;
        hub.position.z = t * 0.57;
      }
    };
    group.rotation.set(0.22, -0.33, 0.19);
  } else if (kind === "keyboard") {
    box(cream, 0, 0, 0, 3.98, 1.84, 0.36, 0.16);
    box(0x685343, 0, 0, 0.18, 3.75, 1.64, 0.06, 0.07);
    const rows = ["1234567890-+", "QWERTYUIOP[]", "ASDFGHJKL;'↵", "ZXCVBNM,./↑?"];
    rows.forEach((row, i) =>
      [...row].forEach((ch, j) => {
        const x = (j - 5.5) * 0.303,
          y = 0.611 - i * 0.312;
        box(!i && !j ? orange : j > 9 ? 0xa7917a : white, x, y, 0.31, 0.284, 0.296, 0.215, 0.045);
        mark(ch, x, y, 0.427, 0.45, 0.103, "#433d38");
      }),
    );
    box(orange, 0, -0.636, 0.312, 1.76, 0.275, 0.215);
    for (let s of [-1, 1])
      for (let i = 0; i < 3; i++) box(cream, s * (1.044 + 0.304 * i), -0.636, 0.312, 0.28, 0.275, 0.215);
    group.rotation.set(0.69, -0.25, -0.315);
  } else if (kind === "radio") {
    box(blue, 0, 0, 0, 3.62, 2.31, 1.16, 0.24);
    box(cream, 0, 0, 0.527, 3.46, 2.13, 0.18, 0.14);
    box(navy, 0, 0.558, 0.637, 3.12, 0.541, 0.06);
    for (let i = 0; i < 47; i++)
      box(cream, (i - 23) * 0.061, 0.62, 0.682, 0.012, i % 5 ? 0.087 : 0.166, 0.015);
    mark("88    92    96   100   104   108", -0.04, 0.434, 0.683, 2.9, 0.12);
    box(orange, 0.26, 0.56, 0.695, 0.033, 0.48, 0.045);
    for (let i = 0; i < 17; i++) box(navy, -1.42 + i * 0.118, -0.315, 0.63, 0.066, 0.835, 0.02, 0.014);
    for (const [x, r] of [
      [0.87, 0.269],
      [1.38, 0.14],
    ]) {
      cylinder(blue, x, -0.32, 0.69, r, 0.164);
      cylinder(steel, x, -0.32, 0.78, r * 0.77, 0.052);
    }
    mark("FM   108", 1.1, 0.127, 0.631, 0.96, 0.175, "#223542");
    tube(
      0x142d37,
      [
        [-1.35, 1.08, 0],
        [-1.28, 1.51, 0],
        [-0.99, 1.664, 0],
        [0.98, 1.664, 0],
        [1.25, 1.5, 0],
        [1.31, 1.08, 0],
      ],
      0.085,
    );
    group.rotation.set(0.27, -0.445, 0.03);
  } else if (kind === "racket") {
    ring(teal, 0, 0.95, 0, 0.952, 0.072).scale.x = 0.786;
    for (let i = -8; i <= 8; i++) {
      let v = i * 0.102,
        r = Math.sqrt(0.905 - v * v);
      box(cream, v * 0.786, 0.95, 0, 0.014, 2 * r, 0.015);
      box(cream, 0, 0.95 + v, 0, 1.572 * r, 0.014, 0.015);
    }
    cylinder(black, 0, -0.72, 0, 0.048, 1.474, true);
    cylinder(teal, 0, -1.674, 0, 0.127, 1.04, true, 0.148);
    for (let i = 0; i < 9; i++) ring(0x123a31, 0, -1.23 - i * 0.11, 0, 0.135, 0.01).rotation.x = 1.45;
    cylinder(orange, 0, -1.16, 0, 0.07, 0.192, true, 0.143);
    cylinder(black, 0, -2.19, 0, 0.172, 0.071, true);
    sphere(white, -0.9, -0.36, 0.226, 0.194);
    cylinder(white, -0.9, 0.06, 0.226, 0.36, 0.64, true, 0.182);
    cylinder(navy, -0.9, -0.222, 0.226, 0.2, 0.068, true);
    group.rotation.set(0.22, 0.25, -0.698);
  } else if (kind === "clock") {
    cylinder(red, 0, -0.144, 0, 1.32, 0.91);
    cylinder(white, 0, -0.144, 0.474, 1.19, 0.038);
    ring(steel, 0, -0.144, 0.5, 1.216, 0.048);
    for (let i = 0; i < 60; i++) {
      const a = (i * pi) / 30;
      box(
        i % 5 ? 0xa99882 : navy,
        1.036 * Math.sin(a),
        1.036 * Math.cos(a) - 0.144,
        0.51,
        i % 5 ? 0.017 : 0.06,
        i % 5 ? 0.05 : 0.184,
        0.018,
      ).rotation.z = -a;
    }
    for (const [a, r, c] of [
      [1.064, 0.625, navy],
      [-1.026, 0.89, navy],
      [-2.85, 0.984, red],
    ]) {
      box(
        c,
        -Math.sin(a) * r * 0.5,
        Math.cos(a) * r * 0.5 - 0.144,
        0.55,
        r > 0.9 ? 0.026 : 0.082,
        r,
        0.04,
      ).rotation.z = a;
    }
    cylinder(orange, 0, -0.144, 0.588, 0.09, 0.042);
    for (const s of [-1, 1]) {
      cylinder(steel, s * 0.85, 1.127, 0, 0.052, 0.85, true).rotation.z = -s * 0.601;
      put(new T.SphereGeometry(0.62, 48, 24, 0, pi * 2, 0, pi * 0.5), red, s * 0.956, 1.18, 0).rotation.z =
        -s * 0.601;
      cylinder(steel, s * 0.743, -1.39, 0, 0.073, 0.68, true).rotation.z = s * 0.446;
    }
    ring(steel, 0, 1.264, 0, 0.608, 0.037);
    group.rotation.set(0.125, 0.41, -0.12);
  } else if (kind === "mug") {
    cylinder(red, -0.25, -0.18, 0, 1.194, 2.18, true, 0.99);
    ring(cream, -0.25, 0.91, 0, 1.15, 0.055).rotation.x = pi / 2;
    cylinder(0x6a261e, -0.25, 0.916, 0, 1.101, 0.017, true);
    ring(red, 1.002, -0.136, 0, 0.64, 0.155).scale.x = 0.89;
    mark("slow", -0.25, -0.13, 1.033, 1.18, 0.48);
    group.rotation.set(0.4, -0.23, 0.134);
  } else if (kind === "console") {
    box(gold, 0, 0, 0, 2.41, 3.604, 0.581, 0.23);
    box(navy, 0, 0.611, 0.298, 2.107, 1.747, 0.1, 0.114);
    box(0x8dac8b, 0, 0.653, 0.35, 1.574, 1.234, 0.048);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5; i++)
        if (["01010", "11111", "11111", "01110", "00100"][i][j] === "1")
          box(0x2c523f, (j - 2) * 0.115, 0.66 - (i - 2) * 0.12, 0.39, 0.116, 0.121, 0.029);
    box(black, -0.62, -0.733, 0.323, 0.727, 0.228, 0.178);
    box(black, -0.62, -0.733, 0.323, 0.228, 0.727, 0.182);
    for (const s of [-1, 1]) cylinder(red, 0.638 + 0.205 * s, -0.731 + 0.112 * s, 0.315, 0.174, 0.2);
    for (let i = 0; i < 5; i++) box(0x774e10, 0.499 + i * 0.107, -1.392, 0.293, 0.04, 0.331, 0.014);
    mark("POCKET", -0.65, -1.414, 0.299, 0.842, 0.17, "#613a12");
    group.rotation.set(0.292, -0.41, -0.254);
  } else if (kind === "cap") {
    put(new T.SphereGeometry(1.524, 48, 32, 0, pi * 2, 0, pi / 2), teal, 0, -0.58, 0);
    cylinder(teal, 0, -0.659, 0, 1.354, 0.093, true).scale.z = 1.14;
    const brim = cylinder(teal, 0, -0.653, 1.266, 1.35, 0.124, true);
    brim.rotation.x = 0.089;
    brim.scale.z = 0.848;
    sphere(teal, 0, 0.961, 0, 0.123);
    mark("TT", 0, -0.071, 1.453, 1.625, 0.542).rotation.x = -0.355;
    for (const a of [-0.82, 0.82, 2.3, -2.3])
      tube(
        0x174038,
        Array.from({ length: 18 }, (_, i) => [
          1.523 * Math.sin(a) * Math.cos(i * 0.09),
          1.524 * Math.sin(i * 0.09) - 0.58,
          1.523 * Math.cos(a) * Math.cos(i * 0.09),
        ]),
        0.015,
      );
    group.rotation.set(0.3, -0.621, 0.045);
  } else if (kind === "notebook") {
    box(cream, 0, 0, 0, 2.55, 3.441, 0.344);
    for (const s of [-1, 1]) box(0x314578, 0, 0, 0.208 * s, 2.63, 3.536, 0.09, 0.06);
    box(0x283d63, -1.26, 0, 0, 0.184, 3.54, 0.516);
    box(0x172447, 0.91, 0, 0.27, 0.108, 3.536, 0.054);
    mark("NOTES", -0.21, 0.256, 0.257, 1.86, 0.367, "#f6c285");
    mark("Nº   07", -0.21, -0.114, 0.257, 0.833, 0.181, "#f6c285");
    box(orange, 0.32, -1.836, 0.01, 0.145, 0.424, 0.025);
    group.rotation.set(0.483, -0.443, 0.201);
  } else if (kind === "speaker") {
    box(0x96552f, 0, 0, 0, 2.347, 3.214, 1.733, 0.142);
    box(0x292822, 0, 0, 0.831, 2.086, 3.023, 0.104, 0.124);
    for (let [y, r] of [
      [-0.482, 0.847],
      [0.899, 0.406],
    ]) {
      cylinder(rubber, 0, y, 0.981, r, 0.18);
      ring(steel, 0, y, 1.067, r * 0.968, 0.023);
      ring(dark, 0, y, 1.08, r * 0.811, 0.102);
      cylinder(black, 0, y, 1.077, r * 0.746, 0.061);
      sphere(dark, 0, y, 1.126, r * 0.311).scale.z = 0.46;
    }
    for (const s of [-1, 1]) for (const i of [-1, 1]) bolt(s * 0.9, i * 1.372, 0.894);
    group.rotation.set(0.24, -0.468, 0.021);
  } else if (kind === "skate") {
    box(0x399889, 0, 0, 0, 1.21, 3.137, 0.183, 0.08);
    for (const s of [-1, 1]) {
      cylinder(0x399889, 0, 1.54 * s, 0, 0.608, 0.182);
      box(steel, 0, 1.18 * s, 0.156, 0.631, 0.485, 0.206);
      box(steel, 0, 1.18 * s, 0.324, 1.336, 0.185, 0.157);
      for (const i of [-1, 1])
        cylinder(orange, i * 0.63, s * 1.18, 0.312, 0.26, 0.29, true).rotation.z = pi / 2;
    }
    mark("WAVE", 0, 0, 0.101, 1.644, 0.389).rotation.z = pi / 2;
    group.rotation.set(0.338, -0.53, -0.63);
  } else if (kind === "mouse") {
    sphere(0x82a88e, 0, 0, 0, 1).scale.set(1.208, 1.714, 0.812);
    sphere(navy, 0, 0, -0.334, 1).scale.set(1.171, 1.624, 0.45);
    tube(
      0x456557,
      Array.from({ length: 16 }, (_, i) => [0, 1.715 * Math.sin(i * 0.105), 0.812 * Math.cos(i * 0.105)]),
      0.016,
    );
    box(0x254c3c, 0, 0.737, 0.716, 0.23, 0.661, 0.16);
    cylinder(dark, 0, 0.739, 0.759, 0.275, 0.158, true).rotation.z = pi / 2;
    mark("dot", 0, -0.703, 0.751, 0.91, 0.195).rotation.x = 0.297;
    group.rotation.set(0.421, -0.497, -0.391);
  } else if (kind === "instant") {
    box(0x78c5aa, 0, 0, 0, 3.48, 2.744, 1.106, 0.436);
    box(0x3d846f, -1.206, -0.066, 0.345, 0.969, 2.536, 0.882, 0.322);
    box(cream, 0.71, 0.991, 0.555, 1.112, 0.37, 0.16);
    box(navy, -0.318, 0.991, 0.55, 0.42, 0.321, 0.15);
    for (const [r, z, c] of [
      [1, 0.622, cream],
      [0.831, 0.845, 0x3b7862],
      [0.738, 1.008, cream],
      [0.593, 1.103, dark],
      [0.372, 1.187, 0x183246],
    ])
      cylinder(c, 0.259, -0.251, z, r, 0.228);
    cylinder(orange, -1.184, 0.451, 0.821, 0.243, 0.16);
    sphere(white, 0.142, -0.114, 1.309, 0.066);
    box(navy, 0, 1.375, 0, 2.4, 0.034, 0.21);
    group.rotation.set(0.31, -0.417, 0.166);
  } else if (kind === "tote") {
    box(cream, 0, -0.456, 0, 2.909, 2.72, 0.492, 0.182);
    for (let s of [-1, 1])
      tube(
        0xd4b481,
        [
          [-0.721, 0.512, 0.25 * s],
          [-0.73, 1.388, 0.216 * s],
          [0, 1.964, 0.17 * s],
          [0.73, 1.388, 0.216 * s],
          [0.721, 0.512, 0.25 * s],
        ],
        0.092,
      );
    cylinder(orange, 0, -0.344, 0.262, 0.801, 0.025);
    for (let i = 0; i < 5; i++) box(cream, 0, -0.551 - i * 0.139, 0.288, 1.68, 0.026 + i * 0.018, 0.024);
    mark("SUNDOWN", 0, -1.342, 0.259, 1.923, 0.267, "#60442a");
    group.rotation.set(0.12, -0.332, 0.084);
  } else if (kind === "pencils") {
    [red, orange, gold, teal, blue, 0x463b68].forEach((c, i) => {
      const x = (i - 2.5) * 0.421,
        y = Math.sin(i) * 0.226;
      put(new T.CylinderGeometry(0.199, 0.199, 2.884, 6), c, x, y - 0.211, 0);
      cylinder(0xe4bf84, x, y + 1.449, 0, 0.047, 0.479, true, 0.198);
      cylinder(c, x, y + 1.777, 0, 0, 0.18, true, 0.047);
      cylinder(steel, x, y - 1.535, 0, 0.179, 0.079, true);
    });
    group.rotation.set(0.236, -0.3, -0.297);
  } else if (kind === "binoculars") {
    box(navy, 0, 0, 0, 2.04, 1.59, 0.65);
    for (const s of [-1, 1]) {
      for (const [r, y, h, c] of [
        [0.753, 0.217, 1.897, navy],
        [0.77, 0.99, 0.389, dark],
        [0.681, 1.193, 0.064, steel],
        [0.604, 1.231, 0.039, 0x21465a],
        [0.515, -0.96, 0.738, black],
        [0.562, -1.314, 0.221, navy],
      ])
        cylinder(c, s * 0.961, y, 0, r, h, true);
    }
    cylinder(dark, 0, 0.779, 0, 0.284, 0.609, true);
    group.rotation.set(0.774, 0.195, -0.276);
  } else throw Error("Unknown model " + kind);
}
