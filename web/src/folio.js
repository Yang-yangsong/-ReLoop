import * as T from "three";

// Leave the full-resolution plates for the reader. The desk only needs the closed set.
export async function bookArt(interactive = true) {
  const keys = ["spine-software", "spine-os", "spine-spring", "model-cover"];
  if (interactive) keys.push("model-contents-1", "model-contents-2", "model-contents-3");
  const entries = await Promise.all(
    keys.map(async (key) => {
      const image = new Image();
      image.src = import.meta.env.BASE_URL + "textbook/" + key + ".webp";
      await image.decode();
      return [key, image];
    }),
  );
  return Object.fromEntries(entries);
}

function paper(image, spine = false, left = false) {
  const map = new T.Texture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;
  const material = new T.MeshBasicMaterial({ map, vertexColors: true });
  return (w, h, curve = false) => {
    const g = new T.PlaneGeometry(w, h, spine ? 1 : 32, spine ? 12 : 1);
    const uv = g.attributes.uv;
    const colors = [];
    for (let i = 0; i < uv.count; i++) {
      const u = left ? 1 - uv.getX(i) : uv.getX(i);
      const v = uv.getY(i);
      const shade = spine
        ? 0.83 + 0.16 * Math.sin(v * Math.PI) - 0.23 * Math.pow(1 - v, 6)
        : 0.98 - (curve ? 0.34 : 0.16) * Math.exp(-u * 32) - 0.055 * Math.exp(-(1 - u) * 25);
      colors.push(shade, shade * 0.986, shade * 0.95);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    return new T.Mesh(g, material);
  };
}
export function folio(group, box, art) {
  const stack = new T.Group();
  group.add(stack);
  const flat = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0), new T.Vector3(0, 1, 0)),
  );
  function volume(key, w, h, depth, color) {
    const body = new T.Group();
    body.quaternion.copy(flat);
    const edge = depth / 2;
    body.add(box(color, 0, 0, -edge + 0.012, w, h, 0.024, 0.011));
    body.add(box(0xefe6d4, 0, 0, 0, w - 0.05, h - 0.045, depth - 0.052, 0.013));
    // Fine lines along the three exposed paper edges.
    for (let i = 1; i < 9; i++) {
      const z = (depth - 0.06) * (i / 9 - 0.5);
      body.add(box(i % 3 ? 0xe2d7c1 : 0xcfc5af, 0, 0, z, w - 0.048, h - 0.043, 0.003, 0.001));
    }
    body.add(box(color, -w / 2 + 0.028, 0, 0, 0.072, h, depth, 0.018));
    const spine = paper(art["spine-" + key], true)(h - 0.006, depth - 0.007);
    spine.position.x = -w / 2 - 0.009;
    spine.rotation.set(0, -Math.PI / 2, -Math.PI / 2);
    body.add(spine);
    if (key !== "spring") body.add(box(color, 0, 0, edge - 0.012, w, h, 0.024, 0.01));
    return body;
  }
  const software = volume("software", 2.06, 2.95, 0.352, 0x75112b);
  const os = volume("os", 2.31, 3.28, 0.283, 0xeae8de);
  stack.add(software, os);
  software.position.set(-0.025, -0.275, 0.025);
  software.rotateZ(0.073);
  os.position.set(0.025, 0.049, -0.014);
  os.rotateZ(-0.081);
  const book = volume("spring", 2.28, 3.2, 0.226, 0xf7f5ea);
  group.add(book);
  const upright = new T.Quaternion().setFromEuler(new T.Euler(0.055, -0.015, 0.01));
  const cover = new T.Group();
  book.add(cover);
  cover.position.set(-1.13, 0, 0.101);
  cover.add(box(0xfbf9f1, 1.13, 0, 0, 2.28, 3.2, 0.024, 0.01));
  const face = paper(art["model-cover"])(2.274, 3.194);
  face.position.set(1.13, 0, 0.013);
  cover.add(face);
  book.position.y = 0.31;
  if (!art["model-contents-1"]) return;
  const fixed = paper(art["model-contents-3"])(2.222, 3.148, true);
  fixed.position.set(0, 0, 0.089);
  book.add(fixed);
  const leaf = new T.Group();
  book.add(leaf);
  leaf.position.set(-1.111, 0, 0.091);
  const pages = [
    paper(art["model-contents-1"])(2.222, 3.148, true),
    paper(art["model-contents-2"], false, true)(2.222, 3.148, true),
  ];
  pages[1].rotation.y = Math.PI;
  for (const plane of pages) {
    plane.position.x = 1.111;
    leaf.add(plane);
  }
  const ease = (v) => {
    v = Math.max(0, Math.min(1, v));
    return v * v * (3 - 2 * v);
  };
  group.userData.focus = (t) => {
    const lift = ease(t / 0.245),
      unfold = ease((t - 0.425) / 0.255),
      turn = ease((t - 0.745) / 0.255);
    stack.position.y = -1.96 * lift;
    stack.scale.setScalar(1 - 0.999 * lift);
    stack.visible = lift < 0.999;
    book.quaternion.copy(flat).slerp(upright, lift);
    book.scale.setScalar(1 + 0.19 * lift * (1 - unfold));
    book.position.set(1.113 * unfold, 0.31 - 0.28 * lift, 0.42 * lift);
    cover.rotation.y = -unfold * (Math.PI - 0.12);
    leaf.position.z = 0.092 + 0.053 * turn;
    leaf.rotation.y = -turn * (Math.PI - 0.19);
    // Bend the leaf around a moving arc. The bound edge stays pinned.
    const bend = Math.sin(Math.PI * turn) * 0.92;
    pages[0].material.color.setScalar(1 - bend * 0.15);
    fixed.material.color.setScalar(0.98 - bend * 0.16);
    for (const [side, m] of pages.entries()) {
      const a = m.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const u = side ? 1 - (i % 33) / 32 : (i % 33) / 32;
        const x = bend > 0.001 ? Math.sin(u * bend) / bend : u;
        const z = bend > 0.001 ? (1 - Math.cos(u * bend)) / bend : 0;
        a.setX(i, (side ? -1 : 1) * (x - 0.5) * 2.222);
        a.setZ(i, (side ? -1 : 1) * (-z * 2.222) + 0.001);
      }
      a.needsUpdate = true;
    }
  };
  group.userData.focus(0);
}
