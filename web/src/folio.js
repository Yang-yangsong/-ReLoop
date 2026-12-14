import * as T from "three";

// The print is drawn on both sides of real paper geometry. All distances are local to the spine.
function print(index) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 700;
  const c = canvas.getContext("2d");
  const ink = "#162f34",
    vermilion = "#df4c23",
    blue = "#254fbc",
    cream = "#fff1ce";
  function rect(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function type(text, x, y, size, color = ink) {
    c.fillStyle = color;
    c.font = "900 " + size + "px Arial";
    c.fillText(text, x, y, 455);
  }
  function dot(color, x, y, r) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  rect(index === 0 ? cream : index === 1 ? ink : index === 2 ? blue : "#fff8e6", 0, 0, 512, 700);
  const light = index === 1 || index === 2;
  type("TAKE TWO    /    PAPER SERIES", 34, 53, 21, light ? cream : ink);
  rect(light ? cream : ink, 34, 77, 444, 3);
  if (index === 0) {
    type("TYPE", 20, 275, 180);
    for (let i = 0; i < 7; i++) rect(i % 2 ? ink : vermilion, 40 + i * 63, 332, 48, 270 - i * 19);
    type("THE ART OF TYPE    —    03", 34, 661, 26);
  } else if (index === 1 || index === 2) {
    for (let i = 0; i < 6; i++) dot(i % 2 ? (index === 1 ? ink : blue) : cream, 243, 344, 224 - i * 32);
    type("FORM", 32, 661, 86, cream);
  } else if (index === 3) {
    type("Aa", 16, 392, 330, vermilion);
    type("01.   LETTERS", 36, 483, 45);
    for (let i = 0; i < 4; i++) rect(ink, 39, 526 + i * 26, 418 - (i % 3) * 68, 8);
  } else {
    type("02 /", 28, 195, 105);
    for (let i = 0; i < 5; i++) rect(i % 2 ? blue : vermilion, 36 + i * 89, 230 + i * 26, 81, 286 - i * 26);
    type("COLOUR", 28, 651, 94);
  }
  const shade = c.createLinearGradient(0, 0, 512, 0);
  shade.addColorStop(0, "#39231844");
  shade.addColorStop(0.08, "#39231800");
  shade.addColorStop(0.94, "#39231800");
  shade.addColorStop(1, "#3923181c");
  c.fillStyle = shade;
  c.fillRect(0, 0, 512, 700);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map });
}
export function folio(group, stack, box, label) {
  const book = new T.Group();
  group.add(book);
  const pose = new T.Matrix4().makeBasis(
    new T.Vector3(0, 0, -1),
    new T.Vector3(-1, 0, 0),
    new T.Vector3(0, 1, 0),
  );
  const flat = new T.Quaternion().setFromRotationMatrix(pose);
  const upright = new T.Quaternion().setFromEuler(new T.Euler(0.13, -0.08, 0.03));
  const cover = new T.Group();
  book.add(cover);
  cover.position.set(-1.12, 0, 0.218);
  book.add(box(0xf4cf8d, 0, 0, -0.224, 2.3, 3.08, 0.055, 0.016));
  book.add(box(0xfff8e5, 0, 0, -0.026, 2.218, 3, 0.354, 0.026));
  book.add(box(0xf5dba0, -1.09, 0, 0, 0.128, 3.09, 0.493, 0.045));
  const spine = label("THE ART OF TYPE", "#26291f", -1.158, 0, 0, 2.42, 0.27);
  spine.rotation.set(0, -Math.PI / 2, -Math.PI / 2);
  book.add(spine);
  cover.add(box(0xffe0a1, 1.12, 0, 0, 2.29, 3.079, 0.05, 0.016));
  function page(parent, index, x, z, back = false, curve = false) {
    const plane = new T.Mesh(new T.PlaneGeometry(2.193, 2.994, curve ? 32 : 1, 1), print(index));
    plane.position.set(x, 0, z);
    if (back) plane.rotation.y = Math.PI;
    parent.add(plane);
    return plane;
  }
  page(cover, 0, 1.12, 0.027);
  page(cover, 1, 1.12, -0.027, true);
  page(book, 4, 0.012, 0.154);
  const leaf = new T.Group();
  book.add(leaf);
  leaf.position.set(-1.085, 0, 0.177);
  const pages = [page(leaf, 3, 1.097, 0, false, true), page(leaf, 2, 1.097, 0, true, true)];
  const ease = (v) => {
    v = Math.max(0, Math.min(1, v));
    return v * v * (3 - 2 * v);
  };
  group.userData.focus = (t) => {
    const lift = ease(t / 0.5),
      unfold = ease((t - 0.19) / 0.54),
      turn = ease((t - 0.52) / 0.48);
    stack.position.y = -1.96 * lift;
    stack.scale.setScalar(1 - 0.999 * lift);
    stack.visible = lift < 0.999;
    book.quaternion.copy(flat).slerp(upright, lift);
    book.position.set(1.065 * unfold, 0.52 - 0.39 * lift, 0.42 * lift);
    cover.rotation.y = -unfold * (Math.PI - 0.12);
    leaf.position.z = 0.177 + 0.115 * turn;
    leaf.rotation.y = -turn * (Math.PI - 0.19);
    // Bend the leaf around a moving arc. The bound edge stays pinned.
    const bend = Math.sin(Math.PI * turn) * 0.92;
    for (const [side, m] of pages.entries()) {
      const a = m.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const u = side ? 1 - (i % 33) / 32 : (i % 33) / 32;
        const x = bend > 0.001 ? Math.sin(u * bend) / bend : u;
        const z = bend > 0.001 ? (1 - Math.cos(u * bend)) / bend : 0;
        a.setX(i, (side ? -1 : 1) * (x - 0.5) * 2.194);
        a.setZ(i, (side ? -1 : 1) * (-z * 2.194) + 0.002);
      }
      a.needsUpdate = true;
    }
  };
  group.userData.focus(0);
}
