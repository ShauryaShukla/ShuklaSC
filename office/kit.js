/* Building blocks shared by every object in the office:
   materials, drawn textures, and shape helpers. */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The same "random" numbers every time, so the room never changes between visits.
export function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

// Draw on a 2D canvas and use it as a surface.
export function drawn(w, h, paint, { repeat, color = true } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...repeat);
  }
  return tex;
}

function grain(g, w, h, base, dark, light, seed, lines) {
  const rnd = seeded(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < lines; i++) {
    g.strokeStyle = rnd() > 0.45 ? dark : light;
    g.globalAlpha = 0.05 + rnd() * 0.16;
    g.lineWidth = 0.6 + rnd() * 2.2;
    const y = rnd() * h;
    const sway = (rnd() - 0.5) * 14;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + sway, w * 0.7, y - sway, w, y);
    g.stroke();
  }
  g.globalAlpha = 1;
}

export const woodTex = (base, dark, light, seed = 3, repeat = [1, 1]) =>
  drawn(512, 512, (g, w, h) => grain(g, w, h, base, dark, light, seed, 190), { repeat });

// Floorboards, staggered, each board a slightly different tone.
export const boardsTex = () =>
  drawn(1024, 1024, (g, w, h) => {
    const rnd = seeded(11);
    const rows = 8;
    for (let r = 0; r < rows; r++) {
      const bh = h / rows;
      const shift = rnd() * w;
      for (let b = -1; b < 3; b++) {
        const x = b * (w / 2) + (shift % (w / 2));
        const tone = 0.8 + rnd() * 0.3;
        const c = [124, 84, 52].map((v) => Math.round(v * tone)).join(",");
        g.save();
        g.beginPath();
        g.rect(x, r * bh, w / 2, bh);
        g.clip();
        g.translate(x, r * bh);
        grain(g, w / 2, bh, `rgb(${c})`, "#2e1c0e", "#c69a68", 20 + r * 5 + b, 34);
        g.restore();
        g.fillStyle = "rgba(20,10,4,.55)";
        g.fillRect(x, r * bh, 2, bh);
      }
      g.fillStyle = "rgba(20,10,4,.55)";
      g.fillRect(0, r * bh, w, 2);
    }
  }, { repeat: [3, 2.5] });

export const speckTex = (base, spots, count, repeat, seed = 5) =>
  drawn(256, 256, (g, w, h) => {
    const rnd = seeded(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      g.fillStyle = spots[Math.floor(rnd() * spots.length)];
      g.globalAlpha = 0.12 + rnd() * 0.3;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.6, 1 + rnd() * 3);
    }
    g.globalAlpha = 1;
  }, { repeat });

// Fine grey noise used as a bump map: plaster, paint, fabric, the tooth of paper
export const noiseTex = (seed, count, size, repeat, streak = 0) =>
  drawn(256, 256, (g, w, h) => {
    const rnd = seeded(seed);
    g.fillStyle = "#808080";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      const v = 70 + rnd() * 120;
      g.fillStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.4})`;
      g.fillRect(rnd() * w, rnd() * h, size * (0.5 + rnd()) + streak * rnd() * 30, size * (0.5 + rnd()));
    }
  }, { repeat, color: false });

// Plaster: a soft tone that drifts a little, with a fine grain
export const plasterTex = (base, repeat) =>
  drawn(512, 512, (g, w, h) => {
    const rnd = seeded(41);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const r = 20 + rnd() * 70, x = rnd() * w, y = rnd() * h;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, rnd() > 0.5 ? "rgba(255,250,230,.025)" : "rgba(30,25,10,.03)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 14000; i++) {
      g.fillStyle = rnd() > 0.5 ? "rgba(255,255,240,.05)" : "rgba(0,0,0,.06)";
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
  }, { repeat });

export function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, envMapIntensity: 0.45, ...extra });
}

const floorTex = boardsTex(), walnutTex = woodTex("#6d472b", "#2f1a0c", "#a0703f"), oakTex = woodTex("#b58a57", "#6d4824", "#dcb785", 9);
const paint = noiseTex(3, 2600, 2.2, [3, 3]), cloth = noiseTex(8, 5000, 1.4, [6, 6]), brushed = noiseTex(12, 3000, 1, [2, 2], 1);
export const M = {
  wall: mat("#ffffff", { map: plasterTex("#68724f", [3, 1.2]), bumpMap: noiseTex(5, 9000, 1.6, [6, 3]), bumpScale: 1.2, roughness: 0.95 }),
  ceiling: mat("#8f8668", { map: plasterTex("#8f8668", [3, 3]), roughness: 1, emissive: "#3a3424", emissiveIntensity: 0.55 }),
  floor: mat("#ffffff", { map: floorTex, bumpMap: floorTex, bumpScale: 1.6, roughness: 0.5, metalness: 0.02 }),
  walnut: mat("#ffffff", { map: walnutTex, bumpMap: walnutTex, bumpScale: 1.2, roughness: 0.42 }),
  oak: mat("#ffffff", { map: oakTex, bumpMap: oakTex, bumpScale: 1.0, roughness: 0.55 }),
  paper: mat("#d9ccab", { roughness: 0.55, bumpMap: paint, bumpScale: 0.35 }),
  paperDark: mat("#b9a981", { roughness: 0.6, bumpMap: paint, bumpScale: 0.35 }),
  ink: mat("#2a2420", { roughness: 0.5, bumpMap: paint, bumpScale: 0.3 }),
  steel: mat("#9a9a94", { metalness: 0.85, roughness: 0.32, envMapIntensity: 1, roughnessMap: brushed }),
  brass: mat("#b8914a", { metalness: 0.9, roughness: 0.28, envMapIntensity: 1, roughnessMap: brushed }),
  moss: mat("#55663a", { roughness: 0.85, bumpMap: cloth, bumpScale: 0.8 }),
  cream: mat("#efe6d2", { roughness: 0.55, bumpMap: paint, bumpScale: 0.3 }),
  red: mat("#a63a2a", { roughness: 0.5, bumpMap: paint, bumpScale: 0.3 }),
  glow: new THREE.MeshBasicMaterial({ color: "#ffd9a0" }),
};

// Every helper adds to a parent group and returns the mesh, standing on its position.
export function put(parent, geo, material, x, y, z, { cast = true, receive = true } = {}) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

export const box = (p, w, h, d, m, x, y, z, o) => put(p, new THREE.BoxGeometry(w, h, d), m, x, y, z, o);

export const rbox = (p, w, h, d, m, x, y, z, r = 0.02, o) =>
  put(p, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z, o);

export const cyl = (p, r1, r2, h, m, x, y, z, seg = 20, o) =>
  put(p, new THREE.CylinderGeometry(r1, r2, h, seg), m, x, y, z, o);

export const ball = (p, r, m, x, y, z, o) => put(p, new THREE.SphereGeometry(r, 20, 14), m, x, y, z, o);

export const pill = (p, r, len, m, x, y, z, o) => put(p, new THREE.CapsuleGeometry(r, len, 6, 14), m, x, y, z, o);

// A rod between two points.
export function rod(p, a, b, r, m) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = cyl(p, r, r, from.distanceTo(to), m, 0, 0, 0, 12);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

// A shape turned on a lathe from [radius, height] points.
export const turned = (p, points, m, x, y, z) =>
  put(p, new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), 28), m, x, y, z);

export function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

// A box whose top is narrower or wider than its bottom, and can lean: armor plates, wedges.
// top: [x scale, z scale] of the top face. lean: [x, z] shift of the top face.
export function slabGeo(w, h, d, top = [1, 1], lean = [0, 0]) {
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * top[0] + lean[0], p.getY(i), p.getZ(i) * top[1] + lean[1]);
  g.computeVertexNormals();
  return g;
}

// Joins every mesh under root that never moves into one mesh per material, so the
// graphics card draws a few big things instead of hundreds of small ones.
// skip: groups (or meshes) that move or get swapped, left as they are.
export function mergeStatic(root, skip = []) {
  const keep = new Set(skip);
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const bins = new Map(), gone = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.morphTargetInfluences) return;
    for (let a = o; a && a !== root; a = a.parent) if (keep.has(a)) return;
    const key = [o.material.uuid, o.userData.place || "", o.castShadow, o.receiveShadow, o.renderOrder].join("|");
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const n of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!bins.has(key)) bins.set(key, { list: [], src: o });
    bins.get(key).list.push(g);
    gone.push(o);
  });
  gone.forEach((o) => o.removeFromParent());
  for (const { list, src } of bins.values()) {
    const m = new THREE.Mesh(mergeGeometries(list), src.material);
    m.castShadow = src.castShadow;
    m.receiveShadow = src.receiveShadow;
    m.renderOrder = src.renderOrder;
    if (src.userData.place) m.userData.place = src.userData.place;
    root.add(m);
  }
  return bins.size;
}
