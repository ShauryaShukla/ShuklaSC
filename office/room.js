/* The room itself and the furniture: walls, window, lights, desk, computer case,
   card holder, workbench, shelf and cake. Sizes are in meters. */

import * as THREE from "three";
import { M, mat, drawn, seeded, speckTex, put, box, rbox, cyl, ball, pill, rod, turned, group } from "./kit.js";
import { SUN_DIR } from "./outside.js";

export const ROOM = { x: 6, z: 5, h: 3.2 };
export const WINDOW = { w: 2.9, b: 0.95, t: 2.75 };   // the window in the back wall: half its width, its bottom and top

// Places you can't walk through: [min x, max x, min z, max z, height]
export const solids = [
  [-1.45, 1.45, -2.85, -1.6, 1.25],   // desk and computer
  [-6, -4.95, -3.3, 0.5, 1.0],        // workbench
  [-6, -4.2, -5, -4.35, 2.3],         // shelf
  [-2.2, 2.2, 4.08, 5, 1.2],          // kitchen counter
  [-4.5, -3.35, 2.75, 3.75, 1.7],     // easel
  [2.75, 5.25, -4.1, 4.1, 0.2],       // putting green (you step around it)
  [-5.95, -5.05, 4.3, 5, 1.0],        // drink machine (main.js stands it here)
  [-4.0, -3.1, -4.9, -4.0, 2.1],      // claw machine (games.js)
  [-2.8, -2.0, 0.5, 1.3, 0.8],        // chess table (games.js)
];

export function buildRoom(scene) {
  const room = group(scene);

  // ---------- Shell ----------
  const { x: X, z: Z, h: H } = ROOM;
  box(room, X * 2, 0.1, Z * 2, M.floor, 0, -0.05, 0, { cast: false });
  box(room, X * 2 + 1, 0.2, Z * 2 + 1, M.ceiling, 0, H + 0.1, 0);
  box(room, 0.2, H, Z * 2, M.wall, -X - 0.1, H / 2, 0);
  box(room, 0.2, H, Z * 2, M.wall, X + 0.1, H / 2, 0);
  box(room, X * 2, H, 0.2, M.wall, 0, H / 2, Z + 0.1);

  // Back wall, around the window (x -2.9..2.9, y 0.95..2.75)
  const { w: W, b: B, t: T } = WINDOW;
  box(room, X - W, H, 0.2, M.wall, -(X + W) / 2, H / 2, -Z - 0.1);
  box(room, X - W, H, 0.2, M.wall, (X + W) / 2, H / 2, -Z - 0.1);
  box(room, W * 2, B, 0.2, M.wall, 0, B / 2, -Z - 0.1);
  box(room, W * 2, H - T, 0.2, M.wall, 0, (H + T) / 2, -Z - 0.1);

  // Window frame and sill
  for (const x of [-W, -W / 3, W / 3, W]) box(room, 0.07, T - B, 0.14, M.walnut, x, (B + T) / 2, -Z);
  for (const y of [B, T]) box(room, W * 2 + 0.07, 0.07, 0.14, M.walnut, 0, y, -Z);
  box(room, W * 2 + 0.3, 0.05, 0.32, M.walnut, 0, B - 0.03, -Z + 0.1);

  // Skirting
  for (const s of [-1, 1]) box(room, 0.03, 0.14, Z * 2, M.walnut, s * (X - 0.015), 0.07, 0);
  for (const s of [-1, 1]) box(room, X * 2, 0.14, 0.03, M.walnut, 0, 0.07, s * (Z - 0.015));

  // Ceiling beams
  for (const z of [-3.3, -0.4, 2.5]) box(room, X * 2, 0.2, 0.2, M.walnut, 0, H - 0.1, z);

  buildPrints(room);

  // Glass. The middle pane slides aside for the drone.
  const pane = new THREE.MeshStandardMaterial({ color: "#e8f0e6", transparent: true, opacity: 0.09, roughness: 0.05, metalness: 0.2, depthWrite: false });
  for (const x of [-1, 1]) put(room, new THREE.PlaneGeometry((W * 2) / 3, T - B), pane, (x * W * 2) / 3, (B + T) / 2, -Z, { cast: false, receive: false });
  const sash = group(room, 0, (B + T) / 2, -Z - 0.09);
  put(sash, new THREE.PlaneGeometry((W * 2) / 3 - 0.06, T - B - 0.06), pane, 0, 0, 0, { cast: false, receive: false });
  for (const y of [-1, 1]) box(sash, (W * 2) / 3 - 0.07, 0.05, 0.03, M.oak, 0, (y * (T - B - 0.1)) / 2, 0);
  for (const x of [-1, 1]) box(sash, 0.05, T - B - 0.1, 0.03, M.oak, x * (W / 3 - 0.06), 0, 0);

  // ---------- Light ----------
  // main.js sets these for sunset or night (see lightTime there)
  const hemi = new THREE.HemisphereLight("#f2a27a", "#5a3a48", 0.85);
  scene.add(hemi);

  // The low sun (or the moon) through the window. It comes in almost level, so its light
  // lands on the front of the room and the counter, the way a real sunset does.
  const sun = new THREE.DirectionalLight("#ff9550", 4.6);
  sun.target.position.set(0, 0.6, 0.4);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7.5, right: 7.5, top: 6, bottom: -6, near: 1, far: 34 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const key = new THREE.SpotLight("#ffe0b0", 52, 12, 1.15, 0.8, 1.8);
  key.position.set(0.6, H - 0.1, 1.2);
  key.target.position.set(0, 0, 0.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target);

  // A soft fill so the corners don't go black
  const fill = new THREE.PointLight("#f0d2a0", 11, 12, 1.5);
  fill.position.set(0, 1.9, 1.6);
  scene.add(fill);

  // Ceiling lamps over the green, the bench and the easel. Two real lights stand in for
  // the five shades (fewer lights draws faster); they come on at night.
  const lamps = [[-4.1, 2.3, 0.4], [4.0, 2.3, 0.2]].map(([x, y, z]) => {
    const l = new THREE.PointLight("#ffd29a", 0, 9, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  });
  for (const [x, z] of [[4, -1.6], [4, 2], [-4.6, -1.4], [-3.2, 2.6], [0, 3.6]]) {
    rod(room, [x, H, z], [x, H - 0.5, z], 0.008, M.ink);
    const shade = turned(room, [[0.04, 0.2], [0.07, 0.19], [0.25, 0.02], [0.26, 0]], mat("#4b5636", { side: THREE.DoubleSide, roughness: 0.5 }), x, H - 0.7, z);
    shade.castShadow = false;
    ball(room, 0.07, M.glow, x, H - 0.63, z, { cast: false });
  }

  // Rug under the desk
  const rugTex = drawn(512, 384, (g, w, h) => {
    g.fillStyle = "#8d7a52";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#efe0ba";
    g.lineWidth = 8;
    g.strokeRect(24, 24, w - 48, h - 48);
    g.fillStyle = "#4b5636";
    g.fillRect(44, 44, w - 88, h - 88);
    const rnd = seeded(4);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = rnd() > 0.5 ? "rgba(255,240,200,.07)" : "rgba(20,12,4,.09)";
      g.fillRect(rnd() * w, rnd() * h, 2, 3);
    }
  });
  box(room, 4.2, 0.02, 3.1, [M.moss, M.moss, mat("#fff", { map: rugTex, roughness: 1 }), M.moss, M.moss, M.moss], 0, 0.011, -1.6, { cast: false });

  return { group: room, desk: buildDesk(room), bench: buildBench(room), shelf: buildShelf(room), counter: buildCounter(room), sash, sun, key, lights: { hemi, sun, key, fill, lamps } };
}

// ---------- Framed drawings on the side walls ----------

function buildPrints(room) {
  const sheet = (paint) => drawn(768, 1024, (g, w, h) => {
    g.fillStyle = "#35505a";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(240,230,200,.12)";
    for (let i = 0; i < w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i * 1.34); g.lineTo(w, i * 1.34); g.stroke(); }
    g.strokeStyle = "#efe6cf";
    g.lineWidth = 4;
    g.lineJoin = "round";
    g.strokeRect(36, 36, w - 72, h - 72);
    g.translate(w / 2, h / 2);
    paint(g);
  });
  const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.stroke(); };
  const both = (g, pts) => { poly(g, pts); poly(g, pts.map(([x, y]) => [-x, y])); };
  const mech = sheet((g) => {
    poly(g, [[-120, -230], [120, -230], [150, -110], [80, -50], [-80, -50], [-150, -110]]);
    poly(g, [[-50, -230], [-44, -310], [44, -310], [50, -230]]);
    g.strokeRect(-30, -285, 60, 20);
    both(g, [[150, -240], [250, -215], [255, -120], [165, -110]]);
    both(g, [[190, -105], [240, -105], [255, 40], [215, 120], [185, 40]]);
    both(g, [[20, -45], [85, -45], [110, 90], [50, 100]]);
    both(g, [[50, 110], [115, 100], [130, 270], [70, 270]]);
    both(g, [[55, 280], [175, 280], [190, 330], [45, 330]]);
    g.beginPath(); g.arc(0, -140, 34, 0, 7); g.stroke();
  });
  const drone = sheet((g) => {
    poly(g, [[-70, -110], [70, -110], [85, 0], [60, 120], [-60, 120], [-85, 0]]);
    for (const [x, y] of [[-190, -190], [190, -190], [190, 190], [-190, 190]]) {
      g.beginPath(); g.arc(x, y, 118, 0, 7); g.stroke();
      g.beginPath(); g.arc(x, y, 26, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(x * 0.38, y * 0.46); g.lineTo(x * 0.88, y * 0.88); g.stroke();
    }
    g.beginPath(); g.arc(0, 0, 42, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(-308, 360); g.lineTo(308, 360); g.moveTo(-308, 345); g.lineTo(-308, 375); g.moveTo(308, 345); g.lineTo(308, 375); g.stroke();
  });
  [[mech, 5.98, -2.1], [drone, 5.98, -0.5]].forEach(([tex, x, z]) => {
    rbox(room, 0.04, 1.38, 1.06, M.walnut, x, 1.75, z, 0.01);
    const p = put(room, new THREE.PlaneGeometry(0.96, 1.28), mat("#fff", { map: tex, roughness: 0.9 }), x - 0.022, 1.75, z, { cast: false });
    p.rotation.y = -Math.PI / 2;
  });

  // Shaurya's own photos in frames along the same wall: [file, z, width, height]
  const loader = new THREE.TextureLoader();
  [["hand-holding.jpg", 1.0, 0.84, 0.63], ["usv-holding.jpg", 2.0, 0.54, 0.72], ["travel-prague.jpg", 2.85, 0.54, 0.72], ["baking-tarts.jpg", 3.7, 0.54, 0.72]].forEach(([file, z, w, h]) => {
    rbox(room, 0.035, h + 0.1, w + 0.1, M.walnut, 5.98, 1.72, z, 0.008);
    box(room, 0.01, h + 0.04, w + 0.04, M.cream, 5.955, 1.72, z, { cast: false });
    const tex = loader.load("images/" + file, () => dispatchEvent(new Event("office-redraw")));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const p = put(room, new THREE.PlaneGeometry(w, h), mat("#fff", { map: tex, roughness: 0.6 }), 5.948, 1.72, z, { cast: false });
    p.rotation.y = -Math.PI / 2;
  });
}

// ---------- Desk, computer and card holder ----------

function buildDesk(room) {
  const desk = group(room, 0, 0, -2.2);
  rbox(desk, 2.8, 0.06, 1.15, M.walnut, 0, 0.74, 0, 0.015);
  for (const s of [-1, 1]) {
    rbox(desk, 0.5, 0.66, 0.95, M.walnut, s * 1.05, 0.37, -0.02, 0.01);
    for (let i = 0; i < 3; i++) {
      rbox(desk, 0.44, 0.18, 0.02, M.oak, s * 1.05, 0.17 + i * 0.205, 0.465, 0.006);
      rbox(desk, 0.12, 0.016, 0.02, M.brass, s * 1.05, 0.17 + i * 0.205, 0.485, 0.006);
    }
  }
  box(desk, 1.6, 0.5, 0.03, M.walnut, 0, 0.45, -0.42);

  // Keyboard, mouse, notebook, mug
  const kb = group(desk, -0.02, 0.775, 0.27);
  rbox(kb, 0.62, 0.035, 0.22, M.paper, 0, 0.012, 0, 0.012);
  const keys = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) keys.push([c, r]);
  const keyGeo = new THREE.BoxGeometry(0.036, 0.016, 0.036);
  const keyMesh = new THREE.InstancedMesh(keyGeo, M.paperDark, keys.length);
  keys.forEach(([c, r], i) => keyMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-0.264 + c * 0.044, 0.036, -0.066 + r * 0.044)));
  kb.add(keyMesh);
  rbox(desk, 0.075, 0.035, 0.12, M.paper, 0.45, 0.787, 0.27, 0.017);
  const notebook = rbox(desk, 0.24, 0.022, 0.32, M.moss, -0.72, 0.782, 0.22, 0.006);
  notebook.rotation.y = 0.2;
  rod(desk, [-0.66, 0.8, 0.1], [-0.6, 0.8, 0.28], 0.006, M.brass);
  turned(desk, [[0, 0], [0.042, 0], [0.047, 0.01], [0.047, 0.1], [0.042, 0.1], [0.04, 0.02], [0, 0.015]], M.cream, -1.1, 0.77, 0.28);
  const handle = put(desk, new THREE.TorusGeometry(0.028, 0.007, 10, 20), M.cream, -1.155, 0.825, 0.28);
  handle.castShadow = true;

  // Desk lamp
  cyl(desk, 0.09, 0.1, 0.02, M.ink, -1.08, 0.78, -0.3);
  rod(desk, [-1.08, 0.78, -0.3], [-1.2, 1.12, -0.36], 0.009, M.brass);
  rod(desk, [-1.2, 1.12, -0.36], [-0.95, 1.32, -0.2], 0.009, M.brass);
  const head = turned(desk, [[0.03, 0.09], [0.05, 0.08], [0.1, 0], [0.104, 0]], mat("#4b5636", { side: THREE.DoubleSide, roughness: 0.4 }), -0.92, 1.26, -0.18);
  head.rotation.z = 0.25;
  const bulb = ball(desk, 0.035, M.glow, -0.915, 1.28, -0.18, { cast: false });
  const lamp = new THREE.PointLight("#ffc67a", 1.6, 2.4, 1.8);
  lamp.position.copy(bulb.position).y -= 0.06;
  desk.add(lamp);

  // Card holder
  const holder = group(desk, 0.98, 0.77, 0.2, -0.3);
  rbox(holder, 0.2, 0.02, 0.1, M.walnut, 0, 0.01, 0, 0.005);
  const back = rbox(holder, 0.2, 0.075, 0.012, M.walnut, 0, 0.045, -0.04, 0.004);
  back.rotation.x = -0.25;
  rbox(holder, 0.2, 0.03, 0.012, M.walnut, 0, 0.03, 0.038, 0.004);
  const cardTex = drawn(512, 288, (g, w, h) => {
    g.fillStyle = "#f1e9d6";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2a2018";
    g.font = "600 54px 'Familjen Grotesk', sans-serif";
    g.fillText("Shaurya Shukla", 36, 84);
    g.font = "400 30px 'Familjen Grotesk', sans-serif";
    g.fillText("Robotics and automation", 36, 130);
  });
  const cards = [];
  for (let i = 0; i < 6; i++) {
    const face = mat("#fff", { map: cardTex, roughness: 0.8 });
    const c = box(holder, 0.17, 0.096, 0.0022, [M.cream, M.cream, M.cream, M.cream, face, M.cream], 0, 0.074 + i * 0.0008, -0.022 + i * 0.0075, {});
    c.rotation.x = -0.25;
    cards.push(c);
  }

  // Chair, turned aside so you can get to the desk
  const chair = group(room, 1.5, 0, -0.85, -0.75);
  const seat = group(chair);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rod(chair, [0, 0.1, 0], [Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3], 0.018, M.ink);
    ball(chair, 0.03, M.ink, Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3);
  }
  cyl(chair, 0.03, 0.03, 0.34, M.steel, 0, 0.27, 0);
  rbox(seat, 0.52, 0.09, 0.5, M.moss, 0, 0.48, 0, 0.04);
  rod(seat, [0, 0.46, 0.22], [0, 0.72, 0.29], 0.02, M.ink);
  const rest = rbox(seat, 0.48, 0.55, 0.08, M.moss, 0, 0.9, 0.29, 0.04);
  rest.rotation.x = 0.12;

  return { group: desk, holder, cards, chair, seat };
}

// The computer. Built to fit the screen size main.js asks for (wide, or tall on a phone).
export function buildComputer(deskGroup, w, h) {
  const pc = group(deskGroup, -0.02, 0.77, -0.16);
  const cy = 0.24 + h / 2;                // height of the middle of the screen above the desk
  const shell = mat("#1d1e21", { roughness: 0.32, metalness: 0.75, envMapIntensity: 0.9 });
  const back = mat("#2c2e32", { roughness: 0.45, metalness: 0.6 });

  // A thin monitor with an even, narrow edge
  rbox(pc, w + 0.026, h + 0.026, 0.022, shell, 0, cy, 0, 0.008);
  rbox(pc, w * 0.62, h * 0.55, 0.035, back, 0, cy, -0.026, 0.02);
  box(pc, 0.1, 0.1, 0.012, M.steel, 0, cy, -0.048);                      // mounting plate
  ball(pc, 0.004, new THREE.MeshBasicMaterial({ color: "#f2b866" }), w / 2 - 0.02, cy - h / 2 - 0.007, 0.0115, { cast: false });

  // A small UR3-style arm holds it up from behind: base, shoulder, elbow, three wrist joints.
  // Grey links, aluminum tubes and the light blue caps on every joint.
  const alu = mat("#c3c7cc", { roughness: 0.3, metalness: 0.7, envMapIntensity: 1 });
  const grey = mat("#dadcdf", { roughness: 0.45, metalness: 0.1 });
  const blue = mat("#8fb6dc", { roughness: 0.4, metalness: 0.1 });
  const dark = mat("#2a2c30", { roughness: 0.5, metalness: 0.4 });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // A joint: a short drum turning about its axis, with a blue cap on its outer end
  const joint = (at, axis, r, len) => {
    const g = new THREE.Group();
    g.position.copy(at);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), axis.clone().normalize());
    pc.add(g);
    cyl(g, r, r, len, grey, 0, 0, 0, 24);
    cyl(g, r * 1.02, r * 1.02, len * 0.18, blue, 0, len * 0.5, 0, 24);
    cyl(g, r * 0.55, r * 0.55, 0.004, dark, 0, len * 0.6, 0, 16);
  };
  const tube = (a, b, r) => rod(pc, a.toArray(), b.toArray(), r, alu);
  // It stands off to the right and reaches across to the back of the screen
  const P0 = V(0.46, 0, -0.38), P5 = V(0, cy, -0.075);
  const u = V(P5.x - P0.x, 0, P5.z - P0.z).normalize(), ax = V(-u.z, 0, u.x);   // toward the screen, and the elbow axis
  const reach = Math.hypot(P5.x - P0.x, P5.z - P0.z);
  const at = (along, y, side) => P0.clone().addScaledVector(u, along).addScaledVector(ax, side).setY(y);
  const P1 = at(0, 0.16, 0.075), P2 = at(-0.07, 0.48, 0.075), P3 = at(reach - 0.2, cy - 0.06, 0.075), P4 = at(reach - 0.09, cy - 0.06, 0);
  cyl(pc, 0.075, 0.08, 0.02, dark, P0.x, 0.01, P0.z, 32);                 // bolted to the desk
  joint(V(P0.x, 0.075, P0.z), V(0, 1, 0), 0.052, 0.11);                  // base
  rod(pc, [P0.x, 0.13, P0.z], at(0, 0.16, 0.02).toArray(), 0.04, grey);
  joint(P1, ax, 0.05, 0.12);                                              // shoulder
  tube(P1, P2, 0.032);
  joint(P2, ax, 0.044, 0.11);                                             // elbow
  tube(P2, P3, 0.027);
  joint(P3, ax, 0.036, 0.09);                                             // wrist 1
  rod(pc, at(reach - 0.2, cy - 0.06, 0.03).toArray(), P4.toArray(), 0.03, grey);
  joint(P4, V(0, 1, 0), 0.034, 0.08);                                     // wrist 2
  rod(pc, P4.toArray(), P5.toArray(), 0.026, grey);
  joint(P5, V(0, 0, 1), 0.034, 0.06);                                     // wrist 3, the tool flange
  // A cable running down the arm
  const cable = new THREE.CatmullRomCurve3([P3.clone().add(V(0, 0.04, -0.03)), P2.clone().add(V(0.02, 0.05, -0.05)), P1.clone().add(V(0.03, 0, -0.06)), V(P0.x + 0.05, 0.01, P0.z - 0.12)]);
  put(pc, new THREE.TubeGeometry(cable, 30, 0.006, 6), dark, 0, 0, 0);

  // A window cut in the 3D picture: the web page behind it shows through
  const glass = put(pc, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, blending: THREE.NoBlending }), 0, cy, 0.0115, { cast: false, receive: false });
  return { group: pc, glass };
}

// ---------- Workbench ----------

function buildBench(room) {
  const bench = group(room, -5.45, 0, -1.4);
  rbox(bench, 0.95, 0.08, 3.6, M.oak, 0, 0.9, 0, 0.012);
  for (const z of [-1.65, 1.65]) for (const x of [-0.38, 0.38]) box(bench, 0.09, 0.86, 0.09, M.oak, x, 0.43, z);
  box(bench, 0.8, 0.04, 3.3, M.oak, 0, 0.22, 0);
  for (const [z, w, m] of [[-1.2, 0.6, M.moss], [-0.35, 0.5, M.ink], [0.5, 0.7, M.red]]) rbox(bench, 0.5, 0.3, w, m, 0, 0.4, z, 0.02);

  // Pegboard with tools
  const pegTex = drawn(256, 256, (g, w, h) => {
    g.fillStyle = "#c3a878";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#4a3621";
    for (let x = 16; x < w; x += 32) for (let y = 16; y < h; y += 32) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  }, { repeat: [8, 3] });
  const peg = put(bench, new THREE.PlaneGeometry(3.4, 1.2), mat("#fff", { map: pegTex, roughness: 0.9 }), -0.53, 1.72, 0, { cast: false });
  peg.rotation.y = Math.PI / 2;
  const tools = group(bench, -0.48, 1.72, 0);
  // Flat parts are drawn as 2D outlines and given thickness, then turned to face the room
  const plate = (shape, depth, m, y, z, tilt = 0) => {
    const mesh = put(tools, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 1, curveSegments: 16 }), m, 0.012, y, z);
    mesh.rotation.set(0, -Math.PI / 2, tilt);
    return mesh;
  };
  const chrome = mat("#cfd2d6", { metalness: 0.65, roughness: 0.3, envMapIntensity: 1.1 });
  const hook = (y, z) => rod(tools, [-0.02, y, z], [0.03, y + 0.01, z], 0.003, M.steel);
  const rubber = (c) => mat(c, { roughness: 0.75 });
  // Screwdrivers: turned handles with grip ridges, a steel shaft and a tip
  const grip = [[0, 0], [0.012, 0.004], [0.016, 0.02], [0.015, 0.03], [0.017, 0.04], [0.015, 0.05], [0.017, 0.06], [0.015, 0.07], [0.017, 0.08], [0.014, 0.1], [0.01, 0.106], [0, 0.108]];
  [["#a63a2a", 0.18, "flat"], ["#55663a", 0.16, "cross"], ["#2a2420", 0.13, "flat"], ["#b8914a", 0.1, "cross"]].forEach(([c, len, tip], i) => {
    const z = -1.42 + i * 0.12, h = turned(tools, grip, mat(c, { roughness: 0.35, metalness: 0.05 }), 0.02, 0.22, z);
    h.scale.set(0.9, 1, 0.9);
    cyl(tools, 0.0035, 0.0035, len, chrome, 0.02, 0.22 - len / 2, z, 12);
    if (tip === "flat") box(tools, 0.002, 0.012, 0.009, chrome, 0.02, 0.22 - len, z);
    else turned(tools, [[0, 0], [0.0045, 0.012], [0, 0.013]], chrome, 0.02, 0.21 - len, z).rotation.x = Math.PI;
    hook(0.335, z);
  });
  // Combination wrenches: a ring at one end, an open jaw at the other, from big to small
  for (let i = 0; i < 4; i++) {
    const s = 1 - i * 0.15, L = 0.3 * s, w = 0.012 * s, R = 0.024 * s, z = -0.62 + i * 0.13;
    const shape = new THREE.Shape();
    shape.moveTo(-w, -L / 2); shape.lineTo(w, -L / 2); shape.lineTo(w * 0.8, L / 2); shape.lineTo(-w * 0.8, L / 2); shape.lineTo(-w, -L / 2);
    const ring = new THREE.Shape(); ring.absarc(0, L / 2 + R * 0.6, R, 0, Math.PI * 2);
    const hole = new THREE.Path(); hole.absarc(0, L / 2 + R * 0.6, R * 0.55, 0, Math.PI * 2, true); ring.holes.push(hole);
    const jaw = new THREE.Shape(), cy = -L / 2 - R * 0.45;          // a C that opens downward
    jaw.absarc(0, cy, R, -Math.PI / 2 + 0.55, Math.PI * 1.5 - 0.55, false);
    jaw.absarc(0, cy, R * 0.5, Math.PI * 1.5 - 0.95, -Math.PI / 2 + 0.95, true);
    jaw.closePath();
    for (const sh of [shape, ring, jaw]) plate(sh, 0.004, chrome, 0.16, z, 0.0);
    hook(0.16 + L / 2 + R * 0.6, z);
  }
  // Claw hammer
  turned(tools, [[0, 0], [0.011, 0.005], [0.012, 0.12], [0.009, 0.25], [0.007, 0.28], [0, 0.28]], M.oak, 0.02, 0.0, 0.42);
  rbox(tools, 0.026, 0.026, 0.11, chrome, 0.02, 0.29, 0.44, 0.008);
  cyl(tools, 0.016, 0.016, 0.018, chrome, 0.02, 0.29, 0.495, 16).rotation.x = Math.PI / 2;
  for (const dz of [-0.004, 0.004]) { const c = box(tools, 0.006 + Math.abs(dz) * 0, 0.012, 0.05, chrome, 0.02 + dz, 0.296, 0.375); c.rotation.x = -0.45; }
  hook(0.27, 0.42);
  // Pliers: two crossed steel halves with red dipped grips
  for (const sd of [-1, 1]) {
    const half = new THREE.Shape();
    half.moveTo(0, 0); half.quadraticCurveTo(sd * 0.018, 0.06, sd * 0.012, 0.13); half.lineTo(sd * 0.004, 0.13); half.quadraticCurveTo(sd * 0.008, 0.06, -sd * 0.006, 0.0);
    half.lineTo(-sd * 0.009, -0.04); half.lineTo(-sd * 0.003, -0.045); half.lineTo(sd * 0.002, -0.005);
    plate(half, 0.004, chrome, 0.06, 0.7 + sd * 0.001);
    const g2 = put(tools, new THREE.CapsuleGeometry(0.007, 0.08, 4, 10), rubber("#a63a2a"), 0.024, 0.12, 0.7 + sd * 0.015);
    g2.rotation.x = sd * -0.12;
  }
  cyl(tools, 0.006, 0.006, 0.014, chrome, 0.024, 0.06, 0.7, 12).rotation.z = Math.PI / 2;
  hook(0.21, 0.7);
  // Tape measure, and rolls of tape on a peg
  rbox(tools, 0.032, 0.065, 0.07, mat("#e0b040", { roughness: 0.45 }), 0.02, 0.19, 0.93, 0.012);
  rbox(tools, 0.034, 0.03, 0.03, M.ink, 0.02, 0.19, 0.93, 0.008);
  box(tools, 0.012, 0.004, 0.02, mat("#efe1a0", { roughness: 0.5 }), 0.02, 0.158, 0.97);
  hook(0.24, 0.93);
  rod(tools, [-0.02, 0.24, 1.25], [0.07, 0.25, 1.25], 0.008, chrome);
  for (const [k, m] of [[0, M.cream], [1, mat("#6c8fa8", { roughness: 0.6 })], [2, M.moss]]) {
    const t = turned(tools, [[0.022, 0], [0.042, 0], [0.042, 0.026], [0.022, 0.026], [0.022, 0]], m, 0.004 + k * 0.028, 0.218, 1.25);
    t.rotation.z = -Math.PI / 2;
  }
  // Shelf of parts bins
  box(tools, 0.2, 0.02, 3.3, M.oak, 0.08, -0.26, 0);
  for (let i = 0; i < 11; i++) rbox(tools, 0.16, 0.12, 0.22, [M.moss, M.paper, M.red][i % 3], 0.09, -0.18, -1.5 + i * 0.3, 0.015);

  // Cutting mat, where the drone stands
  const matTex = drawn(512, 512, (g, w, h) => {
    g.fillStyle = "#3f5341";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(235,225,190,.35)";
    for (let i = 0; i <= 16; i++) { g.lineWidth = i % 4 ? 1 : 2; g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); }
  });
  box(bench, 0.74, 0.006, 1.0, [M.moss, M.moss, mat("#fff", { map: matTex }), M.moss, M.moss, M.moss], 0.06, 0.944, 0.2);

  // Soldering iron in its stand
  rbox(bench, 0.12, 0.03, 0.12, M.ink, 0.1, 0.955, -0.75, 0.01);
  const coil = put(bench, new THREE.TorusKnotGeometry(0.035, 0.005, 90, 6, 1, 7), M.steel, 0.1, 1.04, -0.75);
  coil.scale.set(0.8, 1.4, 0.8);
  rod(bench, [0.1, 1.0, -0.75], [0.2, 1.22, -0.66], 0.012, M.red);

  // Where the real hand stands (main.js puts it here once it has loaded)
  const hand = group(bench, 0.1, 0.97, -1.3, -Math.PI / 2 + 0.45);

  return { group: bench, hand };
}

// ---------- Shelf: books, trophy and a small mech ----------

function buildShelf(room) {
  const shelf = group(room, -5.1, 0, -4.68);
  for (const s of [-1, 1]) box(shelf, 0.04, 2.2, 0.6, M.walnut, s * 0.86, 1.1, 0);
  for (const y of [0.06, 0.62, 1.18, 1.72, 2.2]) box(shelf, 1.72, 0.04, 0.6, M.walnut, 0, y, 0);
  box(shelf, 1.72, 2.2, 0.02, M.oak, 0, 1.1, -0.29);
  const rnd = seeded(8);
  const spines = [M.moss, M.red, M.paper, M.ink, M.brass, M.cream, M.paperDark];
  const books = (y, from, to) => {
    let x = from;
    while (x < to) {
      const w = 0.03 + rnd() * 0.04, h = 0.28 + rnd() * 0.16;
      rbox(shelf, w, h, 0.32 + rnd() * 0.08, spines[Math.floor(rnd() * spines.length)], x + w / 2, y + 0.02 + h / 2, 0.02, 0.005);
      x += w + 0.003;
    }
  };
  books(0.06, -0.8, 0.75);
  books(0.62, -0.8, 0.1);
  books(1.72, 0.2, 0.8);

  // Judges' Choice trophy
  const trophy = group(shelf, 0.45, 0.64, 0.08);
  rbox(trophy, 0.2, 0.07, 0.16, M.walnut, 0, 0.035, 0, 0.008);
  turned(trophy, [[0, 0.07], [0.06, 0.07], [0.05, 0.09], [0.018, 0.11], [0.018, 0.18], [0.06, 0.21], [0.085, 0.3], [0.09, 0.38], [0.084, 0.38], [0.06, 0.23], [0, 0.22]], M.brass, 0, 0, 0);
  for (const s of [-1, 1]) put(trophy, new THREE.TorusGeometry(0.045, 0.008, 8, 20), M.brass, s * 0.11, 0.31, 0);

  // A desk-toy mech
  const mech = group(shelf, -0.1, 1.2, 0.08, 0.25);
  const mechArms = [];
  for (const s of [-1, 1]) {
    rbox(mech, 0.09, 0.035, 0.15, M.ink, s * 0.085, 0.02, 0.015, 0.012);
    const shin = rbox(mech, 0.065, 0.13, 0.075, M.moss, s * 0.085, 0.1, -0.01, 0.015); shin.rotation.x = 0.15;
    ball(mech, 0.034, M.brass, s * 0.085, 0.165, 0);
    const thigh = rbox(mech, 0.055, 0.1, 0.06, M.paper, s * 0.075, 0.215, 0.005, 0.015); thigh.rotation.x = -0.2;
    rbox(mech, 0.1, 0.08, 0.12, M.moss, s * 0.155, 0.405, 0, 0.03);
    pill(mech, 0.02, 0.07, M.ink, s * 0.165, 0.33, 0.01);
    const arm = group(mech, s * 0.17, 0.3, 0.02);
    rbox(arm, 0.06, 0.12, 0.07, M.paper, 0, -0.05, 0.02, 0.015);
    rod(arm, [0, -0.1, 0.03], [0, -0.11, 0.12], 0.014, M.steel);
    arm.rotation.x = -0.5;
    mechArms.push(arm);
  }
  rbox(mech, 0.13, 0.06, 0.1, M.ink, 0, 0.265, 0, 0.015);
  rbox(mech, 0.19, 0.16, 0.15, M.paper, 0, 0.37, 0, 0.03);
  rbox(mech, 0.1, 0.05, 0.02, M.red, 0, 0.39, 0.075, 0.008);
  const mechHead = group(mech, 0, 0.485, 0.005);
  rbox(mechHead, 0.09, 0.07, 0.09, M.moss, 0, 0, 0, 0.02);
  box(mechHead, 0.06, 0.016, 0.012, M.glow, 0, 0.005, 0.043, { cast: false });
  rod(mech, [0.035, 0.51, 0], [0.06, 0.58, -0.02], 0.004, M.steel);

  // A plant
  turned(shelf, [[0, 0], [0.07, 0], [0.095, 0.15], [0.085, 0.15], [0.07, 0.03], [0, 0.03]], M.cream, -0.5, 1.74, 0.05);
  const leaf = mat("#4f6a38", { side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, l = put(shelf, new THREE.SphereGeometry(0.1, 10, 8), leaf, -0.5 + Math.cos(a) * 0.07, 1.96 + (i % 4) * 0.035, 0.05 + Math.sin(a) * 0.07);
    l.scale.set(0.32, 1, 0.1);
    l.rotation.set(Math.sin(a) * 0.7, -a, -Math.cos(a) * 0.7);
  }
  return { group: shelf, mech, trophy, mechHead, mechArms };
}

// ---------- Kitchen counter (cake.js and wok.js put things on it) ----------

function buildCounter(room) {
  const c = group(room, 0, 0, 4.58);
  rbox(c, 4.3, 0.84, 0.74, M.walnut, 0, 0.46, 0.02, 0.015);
  for (let i = 0; i < 5; i++) {
    rbox(c, 0.79, 0.68, 0.02, M.oak, -1.68 + i * 0.84, 0.47, -0.36, 0.006);
    const knob = cyl(c, 0.018, 0.018, 0.03, M.brass, -1.68 + i * 0.84 + (i % 2 ? -0.3 : 0.3), 0.6, -0.38);
    knob.rotation.x = Math.PI / 2;
  }
  rbox(c, 4.4, 0.04, 0.82, mat("#8e8269", { roughness: 0.45 }), 0, 0.905, 0, 0.01);
  // Tiles behind
  const tiles = drawn(256, 128, (g, w, h) => {
    g.fillStyle = "#8f9a78";
    g.fillRect(0, 0, w, h);
    const rnd = seeded(14);
    for (let y = 0; y < 2; y++) for (let x = -1; x < 3; x++) {
      const t = 205 + rnd() * 30;
      g.fillStyle = `rgb(${t}, ${t - 12}, ${t - 46})`;
      g.fillRect(x * 85.4 + (y ? 42.7 : 0) + 2, y * 64 + 2, 81, 60);
    }
  }, { repeat: [7, 3] });
  put(c, new THREE.PlaneGeometry(4.4, 0.85), mat("#fff", { map: tiles, roughness: 0.35 }), 0, 1.35, 0.415, { cast: false }).rotation.y = Math.PI;
  // Shelf with jars
  box(c, 2.9, 0.035, 0.24, M.walnut, -0.6, 1.92, 0.28);
  [[-1.85, 0.2, M.cream], [-1.65, 0.16, M.paperDark], [-1.47, 0.13, M.moss], [-0.9, 0.18, M.red], [-0.72, 0.14, M.cream], [0.35, 0.15, M.paperDark], [0.55, 0.2, M.moss]].forEach(([x, h, m]) => {
    cyl(c, 0.07, 0.07, h, m, x, 1.94 + h / 2, 0.27);
    cyl(c, 0.06, 0.06, 0.03, M.oak, x, 1.955 + h, 0.27);
  });
  for (let i = 0; i < 4; i++) turned(c, [[0, 0], [0.05, 0], [0.09, 0.05], [0.085, 0.05], [0.05, 0.008], [0, 0.008]], [M.cream, M.paper][i % 2], -0.3, 1.94 + i * 0.022, 0.27);
  // Hood over the stove
  rbox(c, 0.8, 0.14, 0.5, M.steel, 1.35, 2.02, 0.14, 0.02);
  rbox(c, 0.36, 1.0, 0.32, M.steel, 1.35, 2.58, 0.22, 0.02);
  // Stand mixer
  const mixer = group(c, -1.78, 0.925, 0.04, Math.PI + 0.35);
  rbox(mixer, 0.2, 0.05, 0.34, M.moss, 0, 0.025, 0, 0.025);
  rbox(mixer, 0.1, 0.28, 0.1, M.moss, 0, 0.17, -0.11, 0.04);
  rbox(mixer, 0.13, 0.13, 0.36, M.moss, 0, 0.34, 0.01, 0.06);
  turned(mixer, [[0, 0], [0.06, 0], [0.1, 0.06], [0.115, 0.14], [0.11, 0.14], [0.09, 0.06], [0, 0.015]], M.steel, 0, 0.06, 0.08);
  cyl(mixer, 0.012, 0.012, 0.12, M.steel, 0, 0.24, 0.1);
  return { group: c };
}

export const turf = () => mat("#ffffff", { map: speckTex("#4f7a3f", ["#2f5527", "#78a35a", "#5d8c49"], 5200, [8, 26]), roughness: 1 });
