/* The giant mechs around the office. Each is my own design, in the spirit of the lean,
   angular frames of Titanfall and the tall, heavy-shouldered frames of Armored Core 6
   (not copies of either). They stand on the city floor far below and rise up out of the
   clouds, with cloud banks wrapped around their waists.
   Built in "units" and scaled up. To stay light, each mech is only a few meshes: every
   part's color is baked into its vertices, so one material draws the whole armor. */

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { drawn, seeded, slabGeo } from "./kit.js";

// Armor panels: seams, bolts, a little grime. Tinted by each part's color.
let panelTex = null;
export function panels() {
  if (panelTex) return panelTex;
  panelTex = drawn(512, 512, (g, w, h) => {
    const rnd = seeded(77);
    g.fillStyle = "#cfcfcf";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.06)";
      g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 30, 6 + rnd() * 30);
    }
    g.strokeStyle = "rgba(20,20,20,.55)";
    g.lineWidth = 2;
    const cut = (x, y, cw, ch) => {
      g.strokeRect(x, y, cw, ch);
      g.fillStyle = "rgba(20,20,20,.5)";
      for (const [bx, by] of [[x + 6, y + 6], [x + cw - 6, y + 6], [x + 6, y + ch - 6], [x + cw - 6, y + ch - 6]]) g.fillRect(bx - 1.5, by - 1.5, 3, 3);
    };
    for (let y = 0; y < h; y += 128) for (let x = 0; x < w; x += 128) {
      if (rnd() > 0.5) { cut(x + 4, y + 4, 120, 56); cut(x + 4, y + 68, 120, 56); } else cut(x + 4, y + 4, 120, 120);
    }
    for (let i = 0; i < 50; i++) {               // grime and scorch under the seams
      const x = rnd() * w, y = rnd() * h;
      const grd = g.createLinearGradient(0, y, 0, y + 70);
      grd.addColorStop(0, "rgba(40,30,20,.3)");
      grd.addColorStop(1, "rgba(40,30,20,0)");
      g.fillStyle = grd;
      g.fillRect(x, y, 3 + rnd() * 6, 70);
    }
    for (let i = 0; i < 260; i++) {              // chipped paint along the edges
      g.fillStyle = "rgba(235,230,215,.35)";
      const e = rnd() < 0.5 ? [rnd() * w, rnd() < 0.5 ? rnd() * 6 : h - rnd() * 6] : [rnd() < 0.5 ? rnd() * 6 : w - rnd() * 6, rnd() * h];
      g.fillRect(e[0], e[1], 1 + rnd() * 4, 1 + rnd() * 3);
    }
  }, { repeat: [1, 1] });
  return panelTex;
}

let soft = null;
function softTex() {
  soft ??= drawn(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,255,255,.55)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  return soft;
}
let puff = null;
function puffTex() {
  puff ??= drawn(256, 256, (g) => {
    const rnd = seeded(5);
    for (let i = 0; i < 60; i++) {
      const a = rnd() * 6.283, d = Math.pow(rnd(), 0.7) * 80, x = 128 + Math.cos(a) * d, y = 140 + Math.sin(a) * d * 0.55, r = 22 + rnd() * 40;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, "rgba(255,255,255,.32)");
      grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  return puff;
}
const sprite = (tex, color, size, additive = true) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, toneMapped: !additive, fog: !additive, transparent: true }));
  s.scale.setScalar(size);
  s.raycast = () => {};
  return s;
};

// A builder that collects colored parts, then joins them into one armor mesh and one glow mesh
function builder() {
  const armor = [], glow = [], c = new THREE.Color();
  const put = (list, geo, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    c.set(color);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) g.deleteAttribute(k);
    list.push(g);
  };
  const B = {
    slab: (w, h, d, top, lean, color, x, y, z, rx, ry, rz) => put(armor, slabGeo(w, h, d, top, lean), color, x, y, z, rx, ry, rz),
    box: (w, h, d, color, x, y, z, rx, ry, rz) => put(armor, new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz),
    cyl: (r, h, color, x, y, z, rx, ry, rz, r2 = r) => put(armor, new THREE.CylinderGeometry(r2, r, h, 12), color, x, y, z, rx, ry, rz),
    ball: (r, color, x, y, z) => put(armor, new THREE.SphereGeometry(r, 12, 8), color, x, y, z),
    light: (w, h, d, color, x, y, z, rx, ry, rz) => put(glow, new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz),
    // Join everything into a group's meshes
    into(group, mats) {
      if (armor.length) group.add(new THREE.Mesh(mergeGeometries(armor), mats.armor));
      if (glow.length) group.add(new THREE.Mesh(mergeGeometries(glow), mats.glow));
    },
  };
  return B;
}
// A rod of armor from one point to another (thighs, shins, pistons)
function strut(B, a, b, w, d, color, top = [0.85, 0.85]) {
  const A = new THREE.Vector3(...a), C = new THREE.Vector3(...b), len = A.distanceTo(C);
  const mid = A.clone().add(C).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), A.clone().sub(C).normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  B.slab(w, len, d, top, [0, 0], color, mid.x, mid.y, mid.z, e.x, e.y, e.z);
}

// Legs reaching down to the city floor, len units below the hips
function legs(B, len, kind, c) {
  for (const s of [-1, 1]) {
    const hip = [s * 1.15, 0, 0];
    B.ball(0.62, c.frame, ...hip);
    if (kind === "reverse") {            // bird-like: knee behind, long shin forward
      const knee = [s * 1.25, -len * 0.42, -1.6], ankle = [s * 1.2, -len * 0.9, 0.6];
      strut(B, hip, knee, 1.1, 1.3, c.armor);
      B.ball(0.55, c.frame, ...knee);
      strut(B, knee, ankle, 0.8, 1.0, c.plate);
      B.cyl(0.18, len * 0.4, c.frame, s * 1.55, -len * 0.62, -0.4, -0.45);     // piston
      B.slab(1.4, 0.5, 2.6, [0.7, 0.8], [0, 0.3], c.armor, ankle[0], -len + 0.25, 1.0);
    } else {
      const knee = [s * 1.3, -len * 0.5, 0.55], ankle = [s * 1.3, -len * 0.92, -0.1];
      strut(B, hip, knee, 1.25, 1.4, c.armor);
      B.ball(0.6, c.frame, ...knee);
      B.slab(1.2, 1.4, 0.5, [0.7, 1], [0, 0.2], c.plate, knee[0], knee[1] + 0.1, knee[2] + 0.65, -0.2);   // knee guard
      strut(B, knee, ankle, 1.05, 1.25, c.plate, [0.95, 0.9]);
      B.box(0.9, len * 0.18, 0.3, c.armor, s * 1.3, -len * 0.72, 0.55, 0.1);
      B.slab(1.5, 0.6, 2.8, [0.75, 0.75], [0, 0.35], c.armor, ankle[0], -len + 0.3, 0.4);
    }
  }
}

// ---------- Styles ----------

// Lean, angular biped with a cockpit hatch in its chest and a long rifle
function lancer(c, len) {
  const root = new THREE.Group(), torso = new THREE.Group(), B = builder(), T = builder();
  torso.position.y = 0.6;
  root.add(torso);
  legs(B, len, "biped", c);
  B.slab(3.2, 1.2, 2.0, [1.05, 0.9], [0, 0], c.frame, 0, 0.2, 0);
  for (const s of [-1, 1]) B.slab(1.2, 1.6, 0.4, [0.7, 1], [s * 0.2, 0.2], c.armor, s * 1.3, -0.4, 1.0, -0.15);   // hip skirts
  T.box(1.9, 1.4, 1.5, c.frame, 0, 0.6, 0);
  for (let i = 0; i < 3; i++) T.box(2.1 - i * 0.1, 0.22, 1.6, c.armor, 0, 0.15 + i * 0.4, 0.1);      // abdomen bands
  T.slab(4.2, 3.0, 2.7, [1.2, 0.85], [0, -0.2], c.armor, 0, 2.7, 0);
  T.slab(2.3, 2.0, 0.6, [0.8, 1], [0, -0.25], c.plate, 0, 2.8, 1.45, 0.15);   // cockpit hatch
  T.box(0.12, 1.6, 0.1, c.frame, 0, 2.8, 1.78, 0.15);
  T.box(2.8, 0.18, 0.2, c.accent, 0, 3.95, 1.25);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) T.box(0.7, 0.08, 0.3, c.frame, s * 1.6, 2.0 + i * 0.22, 1.2);   // vents
  T.light(0.9, 0.12, 0.1, c.eye, 0, 2.2, 1.78);
  // Head: low and wide, a visor slit and a fin
  T.slab(1.2, 0.75, 1.4, [0.85, 0.8], [0, 0.1], c.plate, 0, 4.55, 0.2);
  T.slab(0.12, 0.7, 0.9, [0.4, 0.5], [0, -0.3], c.accent, 0, 5.1, -0.1);
  T.light(0.95, 0.16, 0.1, c.eye, 0, 4.6, 0.92);
  T.cyl(0.03, 1.2, c.frame, 0.45, 5.35, -0.1, 0, 0, 0.15);
  for (const s of [-1, 1]) {
    T.slab(1.8, 1.5, 2.0, [0.8, 0.9], [s * 0.15, 0], c.armor, s * 2.9, 3.6, 0);          // shoulder
    T.slab(1.9, 0.6, 2.1, [0.9, 0.9], [s * 0.2, 0], c.plate, s * 3.0, 4.4, 0);
    T.box(1.85, 0.16, 2.05, c.accent, s * 2.9, 3.0, 0);
    T.box(0.8, 2.2, 0.85, c.frame, s * 3.0, 1.9, 0);                                      // upper arm
    T.cyl(0.12, 1.6, c.plate, s * 3.45, 1.9, 0.2);                                        // piston
    T.slab(1.0, 2.3, 1.1, [0.9, 0.9], [0, 0.3], c.armor, s * 3.05, 0.3, 0.45, -0.35);     // forearm
    T.box(0.7, 0.6, 0.8, c.frame, s * 3.05, -0.85, 1.0);
    T.box(0.6, 1.3, 0.6, c.frame, s * 0.9, 3.2, -1.6, 0.4);                               // back booster
    T.cyl(0.32, 0.6, c.frame, s * 0.9, 2.45, -1.95, 0.4, 0, 0, 0.42);
  }
  T.box(0.35, 0.55, 5.6, c.frame, 3.05, -0.75, 2.8, 0.25);                                // rifle
  T.box(0.5, 0.75, 1.6, c.armor, 3.05, -0.6, 1.7, 0.25);
  T.box(0.25, 0.3, 1.2, c.frame, 3.05, -0.15, 1.9, 0.25);
  T.box(0.3, 0.9, 0.5, c.frame, 3.05, -1.3, 1.9, 0.25);
  B.into(root, c.mats);
  T.into(torso, c.mats);
  const boost = [-1, 1].map((s) => { const g = sprite(softTex(), c.boost, 1.8); g.position.set(s * 0.9, 2.2, -2.2); torso.add(g); return g; });
  const strobe = [sprite(softTex(), "#ff4a3a", 0.9)]; strobe[0].position.set(0.45, 6.0, -0.1); torso.add(strobe[0]);
  return { group: root, torso, lights: { boost, strobe }, sway: 0.08 };
}

// Tall and thin, a long sensor head, missile pods over the shoulders, reverse-jointed legs
function heron(c, len) {
  const root = new THREE.Group(), torso = new THREE.Group(), B = builder(), T = builder();
  torso.position.y = 0.9;
  root.add(torso);
  legs(B, len, "reverse", c);
  B.box(2.4, 0.9, 1.6, c.frame, 0, 0.4, 0);
  T.cyl(0.55, 1.6, c.frame, 0, 0.7, 0);
  T.cyl(0.75, 0.25, c.accent, 0, 1.2, 0);
  T.slab(3.0, 3.6, 2.0, [0.65, 0.7], [0, 0.2], c.armor, 0, 3.2, 0);
  T.slab(1.0, 2.6, 0.4, [0.5, 1], [0, 0], c.plate, 0, 3.0, 1.05);
  for (const s of [-1, 1]) T.slab(0.8, 2.2, 1.6, [0.6, 0.8], [s * -0.2, 0], c.plate, s * 1.5, 2.6, 0, 0, 0, s * 0.15);
  // Head: a long narrow sensor, one eye slit, two swept fins
  T.slab(0.7, 0.45, 2.2, [0.7, 0.75], [0, 0.15], c.plate, 0, 5.35, 0.5);
  T.light(0.5, 0.08, 0.06, c.eye, 0, 5.37, 1.62);
  for (const s of [-1, 1]) T.slab(0.08, 0.9, 1.2, [0.3, 0.4], [s * 0.3, -0.6], c.armor, s * 0.3, 5.8, 0.1, -0.4);
  for (const s of [-1, 1]) {
    T.slab(1.2, 0.9, 1.4, [0.7, 0.9], [0, 0], c.armor, s * 1.95, 4.5, 0);
    T.box(0.45, 3.4, 0.5, c.frame, s * 2.15, 2.4, 0.2, 0.1);
    T.slab(0.7, 2.6, 0.8, [0.6, 0.9], [0, 0], c.armor, s * 2.2, 0.0, 0.55, -0.15);
    // Missile pods: a box of tubes, the tips lit
    T.box(1.1, 2.6, 1.0, c.plate, s * 1.2, 6.2, -1.3, -0.45, 0, s * -0.15);
    for (let i = 0; i < 6; i++) T.light(0.2, 0.1, 0.2, c.eye, s * 1.2 + (-0.3 + (i % 2) * 0.6), 7.35 - Math.floor(i / 2) * 0.13, -0.75 + Math.floor(i / 2) * 0.28, -0.45);
    T.slab(0.2, 2.6, 1.6, [0.3, 0.4], [s * 0.8, -1.2], c.armor, s * 0.8, 3.8, -1.5, -0.3);   // back wings
  }
  T.box(0.35, 0.35, 3.2, c.frame, -2.2, -1.2, 1.6);
  T.light(0.08, 0.08, 2.6, c.eye, 2.25, -1.3, 1.5);                                      // a lit blade
  B.into(root, c.mats);
  T.into(torso, c.mats);
  const boost = [-1, 1].map((s) => { const g = sprite(softTex(), c.boost, 2.0); g.position.set(s * 0.9, 3.0, -1.6); torso.add(g); return g; });
  const strobe = [sprite(softTex(), "#ff4a3a", 1.1)]; strobe[0].position.set(0, 5.9, -0.2); torso.add(strobe[0]);
  return { group: root, torso, lights: { boost, strobe }, sway: 0.05 };
}

// Heavy tank frame: a tall armored hull from the ground, twin cannons on its shoulders
function bastion(c, len) {
  const root = new THREE.Group(), torso = new THREE.Group(), B = builder(), T = builder();
  torso.position.y = 1.4;
  root.add(torso);
  B.slab(7, len, 6, [0.7, 0.7], [0, 0], c.armor, 0, -len / 2, 0);                         // lower hull down to the treads
  B.box(9, 1.6, 8, c.frame, 0, -len + 0.8, 0);
  B.box(9.4, 0.3, 7.8, c.plate, 0, 1.2, 0);
  for (const s of [-1, 1]) B.slab(1, len * 0.6, 5.5, [0.6, 0.9], [s * -0.6, 0], c.plate, s * 3.4, -len * 0.3, 0);
  T.slab(5.2, 3.4, 4.2, [0.8, 0.75], [0, -0.2], c.armor, 0, 1.8, 0);
  T.slab(3.0, 1.2, 1.0, [0.8, 1], [0, 0], c.plate, 0, 2.6, 2.2, 0.3);
  for (let i = 0; i < 4; i++) T.box(0.4, 0.1, 0.6, c.frame, -1.2 + i * 0.8, 1.2, 2.15);
  // Head: a dome with three eyes
  T.ball(0.9, c.plate, 0, 3.9, 0.6);
  for (let i = -1; i <= 1; i++) T.light(0.22, 0.14, 0.1, c.eye, i * 0.35, 4.0, 1.45);
  for (const s of [-1, 1]) {
    T.slab(2.0, 1.8, 3.0, [0.85, 0.85], [0, 0], c.armor, s * 3.3, 2.8, 0);
    T.cyl(0.32, 8.5, c.frame, s * 3.3, 3.4, 3.6, Math.PI / 2 - 0.2);                     // cannons
    T.cyl(0.5, 1.0, c.frame, s * 3.3, 4.2, 7.6, Math.PI / 2 - 0.2);                      // muzzle brakes
    T.cyl(0.45, 1.4, c.frame, s * 3.3, 3.0, 0.2, Math.PI / 2 - 0.2);
    T.cyl(0.8, 1.2, c.plate, s * 3.3, 2.4, -1.6, 0, 0, Math.PI / 2);                     // ammo drums
    T.slab(1.4, 2.8, 1.6, [0.9, 0.9], [0, 0.3], c.armor, s * 3.4, 0.6, 0.6);
    T.cyl(0.25, 2.4, c.frame, s * 1.6, 3.6, -2.0);                                        // exhaust stacks
  }
  B.into(root, c.mats);
  T.into(torso, c.mats);
  const boost = [-1, 1].map((s) => { const g = sprite(softTex(), c.boost, 2.2); g.position.set(s * 1.6, 5.0, -2.0); torso.add(g); return g; });
  const strobe = [-1, 1].map((s) => { const g = sprite(softTex(), "#ff4a3a", 1.2); g.position.set(s * 3.3, 4.0, -1.3); torso.add(g); return g; });
  return { group: root, torso, lights: { boost, strobe }, sway: 0.03 };
}

// Light frame with tall back fins and wide boosters, built for speed
function kestrel(c, len) {
  const root = new THREE.Group(), torso = new THREE.Group(), B = builder(), T = builder();
  torso.position.y = 0.5;
  root.add(torso);
  legs(B, len, "biped", c);
  B.box(2.6, 1.0, 1.8, c.frame, 0, 0.2, 0);
  T.box(1.4, 1.2, 1.2, c.frame, 0, 0.5, 0);
  T.slab(3.2, 2.4, 2.0, [1.25, 0.8], [0, 0.1], c.armor, 0, 2.3, 0);
  T.slab(2.0, 0.9, 0.5, [0.7, 1], [0, 0.1], c.plate, 0, 2.7, 1.1, 0.2);
  T.box(2.2, 0.12, 0.14, c.accent, 0, 3.3, 1.0);
  T.slab(0.9, 0.6, 1.2, [0.6, 0.7], [0, 0.25], c.plate, 0, 3.85, 0.25);
  for (const s of [-1, 1]) {
    T.light(0.22, 0.1, 0.05, c.eye, s * 0.2, 3.9, 0.87);
    T.slab(0.06, 0.8, 0.3, [0.3, 0.5], [s * 0.5, -0.2], c.accent, s * 0.25, 4.4, 0.4);     // V antenna
    T.slab(1.3, 1.0, 1.5, [0.7, 0.8], [s * 0.2, 0], c.plate, s * 2.35, 3.1, 0);
    T.box(0.6, 2.0, 0.6, c.frame, s * 2.45, 1.7, 0);
    T.slab(0.8, 2.0, 0.9, [0.8, 0.9], [0, 0.2], c.armor, s * 2.5, 0.0, 0.25, -0.25);
    T.slab(0.25, 3.6, 1.8, [0.4, 0.5], [s * 0.6, -0.8], c.plate, s * 0.9, 4.2, -1.2, -0.2);   // back fins
    for (const z of [-1.0, -1.7]) T.cyl(0.35, 0.9, c.frame, s * 1.6, 2.2, z - 0.2, Math.PI / 2, 0, 0, 0.45);   // booster nozzles
  }
  B.into(root, c.mats);
  T.into(torso, c.mats);
  const boost = [-1, 1].flatMap((s) => [-1.0, -1.7].map((z) => { const g = sprite(softTex(), c.boost, 1.5); g.position.set(s * 1.6, 2.2, z - 0.75); torso.add(g); return g; }));
  const strobe = [-1, 1].map((s) => { const g = sprite(softTex(), "#ffffff", 0.7); g.position.set(s * 1.8, 6.0, -2.0); torso.add(g); return g; });
  return { group: root, torso, lights: { boost, strobe }, sway: 0.1 };
}

const STYLES = { lancer, heron, bastion, kestrel };

// The mechs around the office: where they stand (x, z), how big, which way they face
export const CROWD = [
  { style: "lancer", x: -230, z: -430, s: 22, face: 0.35, c: { armor: "#5a6772", plate: "#c9b58c", accent: "#c8642f", frame: "#2b2d30", eye: "#7ff0ff", boost: "#ffb066" } },
  { style: "heron", x: 300, z: -650, s: 24, face: -0.5, c: { armor: "#383d42", plate: "#8d332b", accent: "#c9a24a", frame: "#1f2124", eye: "#ff4b3a", boost: "#ff7a4a" } },
  { style: "bastion", x: -80, z: -1000, s: 30, face: 0.1, c: { armor: "#5b6240", plate: "#b6a478", accent: "#d0843a", frame: "#26241f", eye: "#ffc65a", boost: "#ffcf80" } },
  { style: "kestrel", x: 560, z: -300, s: 20, face: -1.1, c: { armor: "#d8d4c8", plate: "#3e8c86", accent: "#e0b040", frame: "#2b2e31", eye: "#6dffd8", boost: "#7fd8ff" } },
  { style: "lancer", x: -600, z: -210, s: 21, face: 1.2, c: { armor: "#8a7a5a", plate: "#3d3a33", accent: "#7c9a52", frame: "#2b2924", eye: "#c6ff7a", boost: "#ffd27a" } },
];

export function buildCrowd(parent, cloudY, groundY) {
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  const puffs = [];
  const crowd = CROWD.map((spec, i) => {
    const mats = { armor: new THREE.MeshStandardMaterial({ vertexColors: true, map: panels(), bumpMap: panels(), bumpScale: 0.6, roughness: 0.55, metalness: 0.4, envMapIntensity: 0.5 }), glow: glowMat };
    const hipY = cloudY - 0.25 * spec.s;                 // the waist just under the cloud tops
    const len = (hipY - groundY) / spec.s;
    const m = STYLES[spec.style]({ ...spec.c, mats }, len);
    m.group.position.set(spec.x, hipY, spec.z);
    m.group.scale.setScalar(spec.s);
    m.group.rotation.y = spec.face;                     // built facing +z, toward the office
    m.group.traverse((o) => { o.raycast = () => {}; });
    parent.add(m.group);
    m.phase = i * 1.7;
    // Cloud banks wrapped around the waist, so it rises out of the cloud
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + i, r = spec.s * (1.6 + (k % 3) * 0.5);
      const p = sprite(puffTex(), "#ffffff", spec.s * (5 + (k % 2) * 2), false);
      p.position.set(spec.x + Math.cos(a) * r, cloudY + spec.s * (0.05 + (k % 3) * 0.12), spec.z + Math.sin(a) * r * 0.7);
      p.userData.base = p.position.clone();
      p.userData.phase = a;
      parent.add(p);
      puffs.push(p);
    }
    return m;
  });
  crowd.puffs = puffs;
  return crowd;
}

const PUFF_SUNSET = new THREE.Color("#ffc29a"), PUFF_NIGHT = new THREE.Color("#4a5078"), pc = new THREE.Color();
// night: 0 at sunset, 1 at night
export function updateCrowd(crowd, t, night) {
  crowd.forEach((m) => {
    m.torso.rotation.y = Math.sin(t * 0.07 + m.phase) * m.sway;
    const breathe = 0.75 + 0.25 * Math.sin(t * 1.6 + m.phase);
    m.lights.boost.forEach((b) => (b.material.opacity = (0.35 + night * 0.65) * breathe));
    const on = night > 0.05 && Math.sin(t * 2.2 + m.phase) > 0.93;
    m.lights.strobe.forEach((s) => (s.material.opacity = on ? night : night * 0.12));
  });
  pc.copy(PUFF_SUNSET).lerp(PUFF_NIGHT, night);
  crowd.puffs.forEach((p) => {
    p.material.color.copy(pc);
    p.position.x = p.userData.base.x + Math.sin(t * 0.05 + p.userData.phase) * 6;
  });
}
