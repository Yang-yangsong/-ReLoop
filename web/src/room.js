import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { model } from "./studio.js";

// Table coordinates are in local units. Each item keeps its true 3D geometry.
export { bookArt } from "./folio.js";
export function createRoom(canvas, art) {
  const engine = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  engine.setSize(1280, 900, false);
  engine.shadowMap.enabled = true;
  engine.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    view = new T.OrthographicCamera(-5.6, 5.6, 3.94, -3.94, 0.1, 50);
  const pmrem = new T.PMREMGenerator(engine),
    studio = new RoomEnvironment();
  const environment = pmrem.fromScene(studio, 0.06);
  scene.environment = environment.texture;
  pmrem.dispose();
  studio.dispose();
  const wall = new T.Group();
  scene.add(wall);
  const mat = (color, metalness = 0, roughness = 0.65) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const flat = (color) => new T.MeshBasicMaterial({ color });
  const brass = mat(0xb59463, 0.62, 0.27),
    black = mat(0x252422),
    walnut = mat(0x8f4f32),
    cream = mat(0xffe7b7),
    ivory = mat(0xe0dbc4),
    pine = mat(0x284137);
  function block(parent, geo, material, x, y, z) {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    parent.add(m);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  const box = (p, c, x, y, z, w, h, d, r = 0.018) =>
    block(p, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), c, x, y, z);
  const disk = (p, c, x, y, z, r, h) => block(p, new T.CylinderGeometry(r, r, h, 72), c, x, y, z);
  const ring = (p, c, x, y, z, r, s) => {
    const m = block(p, new T.TorusGeometry(r, s, 5, 80), c, x, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  function rod(p, c, a, b, r) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      v = end.clone().sub(start),
      pos = start.addScaledVector(v, 0.5);
    const m = disk(p, c, pos.x, pos.y, pos.z, r, v.length());
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    return m;
  }
  const ink = mat(0x203248),
    wallPaint = mat(0x455659);
  box(wall, wallPaint, 0, 2.25, -2.07, 8.2, 4.6, 0.19, 0.04);
  box(wall, ink, -4.02, 2.3, -0.85, 0.19, 4.5, 2.48, 0.04);
  for (let i = 0; i < 6; i++) box(wall, walnut, 0, -0.14, -1.73 + i * 0.7, 8.24, 0.28, 0.7, 0.02);
  box(wall, walnut, 0, -0.42, 0, 8.08, 0.35, 4.02, 0.06);
  for (const x of [-2.65, 0, 2.65]) {
    box(wall, mat(0x71361f), x, -0.47, 2.06, 2.58, 0.44, 0.096);
    box(wall, brass, x, -0.46, 2.17, 0.61, 0.06, 0.12);
  }
  for (const x of [-3.74, 3.74])
    for (const z of [-1.74, 1.74]) box(wall, black, x, -0.87, z, 0.27, 0.6, 0.27);
  const sky = flat(0x272e4a);
  box(wall, sky, -0.42, 2.78, -1.94, 4.16, 2.92, 0.05);
  const sun = block(wall, new T.SphereGeometry(0.32, 32, 20), flat(0xffedb2), 0.7, 3.6, -1.895);
  sun.scale.z = 0.05;
  const windows = [];
  for (let i = 0; i < 10; i++) {
    const height = 0.34 + Math.abs(Math.sin(i * 2.2)) * 0.79;
    box(
      wall,
      flat(i % 2 ? 0x1c2134 : 0x10172b),
      -2.27 + i * 0.41,
      1.35 + height * 0.5,
      -1.86,
      0.405,
      height,
      0.08,
      0,
    );
    for (let j = 0; j < Math.floor(height * 4); j++)
      for (let k = 0; k < 2; k++) {
        if ((i + j + k) % 3 !== 0)
          windows.push(
            box(
              wall,
              flat(0xffc579),
              -2.35 + i * 0.41 + 0.17 * k,
              1.49 + j * 0.24,
              -1.812,
              0.075,
              0.09,
              0.01,
              0,
            ),
          );
      }
  }
  for (const x of [-2.51, -0.42, 1.66]) box(wall, ink, x, 2.8, -1.76, 0.11, 3.04, 0.15);
  for (const y of [1.32, 2.73, 4.26]) box(wall, ink, -0.42, y, -1.76, 4.24, 0.1, 0.15);
  box(wall, walnut, -0.42, 1.24, -1.65, 4.53, 0.12, 0.51);
  // A little hand-printed exhibition poster and a row of postcards.
  const sheet = document.createElement("canvas");
  sheet.width = 320;
  sheet.height = 420;
  const pen = sheet.getContext("2d");
  pen.fillStyle = "#f4e5c3";
  pen.fillRect(0, 0, 320, 420);
  pen.fillStyle = "#f05422";
  pen.beginPath();
  pen.arc(154, 180, 121, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#1e2c22";
  pen.font = "900 63px Arial";
  pen.fillText("TAKE", 21, 80);
  pen.fillText("TWO.", 21, 139);
  pen.font = "900 23px Arial";
  pen.fillText("CAMPUS RADIO", 22, 365);
  pen.fillRect(23, 383, 260, 6);
  const poster = new T.CanvasTexture(sheet);
  poster.colorSpace = T.SRGBColorSpace;
  box(wall, black, 2.77, 3.06, -1.92, 1.65, 2.1, 0.1);
  block(
    wall,
    new T.PlaneGeometry(1.53, 1.97),
    new T.MeshStandardMaterial({ map: poster }),
    2.77,
    3.06,
    -1.85,
  );
  for (let j = 0; j < 3; j++) {
    const x = -3.25,
      y = 1.55 + j * 0.84;
    box(wall, cream, x, y, -1.91, 0.72, 0.73, 0.06).rotation.z = 0.1 * (j - 1);
    box(wall, mat([0xc66643, 0x65765e, 0xc49957][j]), x, y + 0.04, -1.86, 0.57, 0.46, 0.03).rotation.z =
      0.1 * (j - 1);
    box(wall, ivory, x, y + 0.37, -1.81, 0.23, 0.1, 0.035).rotation.z = 0.12;
  }
  // Cables, record player, freestanding speaker and plants stay anchored as the camera moves.
  const turntable = new T.Group();
  wall.add(turntable);
  turntable.position.set(-0.18, 0.04, 0.36);
  box(turntable, mat(0x8f4824), 0, 0.21, 0, 3.43, 0.4, 2.62, 0.12);
  box(turntable, ivory, 0, 0.43, 0, 3.36, 0.09, 2.55, 0.06);
  const record = new T.Group();
  turntable.add(record);
  record.position.set(-0.27, 0.53, 0);
  disk(record, black, 0, 0, 0, 1.17, 0.13);
  disk(record, mat(0x16191c, 0.3, 0.28), 0, 0.082, 0, 1.09, 0.045);
  const groove = mat(0x35343b, 0.45, 0.3);
  for (let j = 0; j < 19; j++) ring(record, groove, 0, 0.109, 0, 0.42 + j * 0.035, 0.007);
  disk(record, mat(0xd4401c), 0, 0.113, 0, 0.365, 0.016);
  box(record, cream, 0.19, 0.125, 0, 0.1, 0.013, 0.33, 0);
  disk(record, brass, 0, 0.149, 0, 0.055, 0.1);
  const arm = new T.Group();
  turntable.add(arm);
  arm.position.set(1.14, 0.67, -0.84);
  disk(arm, black, 0, 0, 0, 0.217, 0.34);
  rod(arm, brass, [0, 0.145, -0.22], [-0.44, 0.135, 1.25], 0.046);
  box(arm, black, -0.47, 0.09, 1.27, 0.18, 0.16, 0.38, 0.02).rotation.y = -0.24;
  const indicator = flat(0xff6325);
  disk(turntable, indicator, 1.44, 0.51, 0.98, 0.085, 0.056);
  for (let i = 0; i < 3; i++) disk(turntable, brass, 1.44, 0.54, -0.13 + i * 0.31, 0.109, 0.12);
  const speaker = new T.Group();
  wall.add(speaker);
  speaker.position.set(-2.99, 0.03, -0.29);
  box(speaker, mat(0x915537), 0, 1.19, 0, 1.34, 2.38, 1.19, 0.085);
  box(speaker, black, 0, 1.19, 0.6, 1.2, 2.19, 0.04);
  for (const [h, r] of [
    [0.82, 0.49],
    [1.84, 0.286],
  ]) {
    disk(speaker, groove, 0, h, 0.65, r, 0.12).rotation.x = Math.PI / 2;
    ring(speaker, brass, 0, h, 0.7, r, 0.021).rotation.x = 0;
    disk(speaker, black, 0, h, 0.737, r * 0.43, 0.08).rotation.x = Math.PI / 2;
  }
  const lamp = model("lamp");
  wall.add(lamp);
  lamp.userData.hideCord();
  lamp.scale.setScalar(0.87);
  lamp.position.set(2.7, 1.25, -0.78);
  lamp.rotation.set(0, 0, 0);
  const shades = lamp.children.filter((m) => m.geometry.type === "SphereGeometry" && m.position.y > 0);
  const glow = new T.PointLight(0xffb045, 21, 7, 1.65);
  glow.position.set(2.64, 1.18, -0.53);
  wall.add(glow);
  function item(key, x, y, z, scale, rotation) {
    const obj = model(key, art);
    wall.add(obj);
    obj.position.set(x, y, z);
    obj.scale.setScalar(scale);
    obj.rotation.set(...rotation);
    obj.traverse((m) => {
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    return obj;
  }
  item("books", 2.68, 0.266, 1.17, 0.55, [0, -0.17, 0]);
  item("cup", -2.95, 0.65, 1.25, 0.42, [0, 0.2, 0]);
  const leaves = mat(0x65813e);
  disk(wall, mat(0xb84c2c), -1.72, 1.53, -1.55, 0.225, 0.44);
  for (let i = 0; i < 11; i++) {
    const leaf = block(
      wall,
      new T.SphereGeometry(0.13, 10, 10),
      i % 2 ? pine : leaves,
      -1.72 + Math.sin(i) * 0.22,
      1.93 + Math.sin(i * 5) * 0.14,
      -1.53 + Math.cos(i) * 0.15,
    );
    leaf.scale.y = 2.5;
    leaf.rotation.z = Math.sin(i) * 0.96;
  }
  const ambient = new T.HemisphereLight(0xfff2da, 0x41324d, 1.2);
  const main = new T.DirectionalLight(0xffecce, 2);
  main.position.set(-4, 7, 5);
  main.castShadow = true;
  main.shadow.mapSize.set(1024, 1024);
  Object.assign(main.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  main.shadow.normalBias = 0.015;
  scene.add(main, ambient);
  const targets = [
    [2.85, 2.29, -0.2],
    [-0.47, 0.74, 0.57],
    [2.56, 0.5, 1.27],
    [-3.06, 1.18, 1.28],
    [3.57, 1.28, -0.105],
  ].map((v) => new T.Vector3(...v));
  function paint(angle, tilt, light, spin, running) {
    view.position.set(14 * Math.sin(angle), 7.2 + tilt, 14 * Math.cos(angle));
    view.lookAt(0, 1.64, 0);
    view.updateMatrixWorld();
    sky.color.set(light ? 0x344675 : 0x9bcae0);
    sun.material.color.set(light ? 0xfff2ba : 0xffd085);
    windows.forEach((w) => (w.visible = light));
    ambient.intensity = light ? 0.72 : 1.19;
    main.intensity = light ? 1.03 : 2.35;
    scene.environmentIntensity = light ? 0.23 : 0.42;
    glow.intensity = light ? 19 : 0;
    shades.forEach((m) => {
      m.material.emissive.set(light ? 0xffa438 : 0x000000);
      m.material.emissiveIntensity = light ? 1.38 : 0;
    });
    record.rotation.y = spin;
    arm.rotation.y = running ? -0.27 : 0.31;
    indicator.color.set(running ? 0xff4c22 : 0x604030);
    engine.render(scene, view);
    return targets.map((v) => {
      const p = v.clone().project(view);
      return [(p.x + 1) * 50, (1 - p.y) * 50];
    });
  }
  function dispose() {
    scene.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    main.shadow.dispose();
    environment.dispose();
    engine.dispose();
  }
  return { paint, dispose };
}
