/* Decorate the cake in 3D: ice it, pipe on it, scatter sprinkles, add berries and candles. */

import * as THREE from "three";
import { M, mat, put, cyl, ball, turned, group, seeded } from "./kit.js";

export const ICINGS = ["#f6ead2", "#f2b7b0", "#d98a3e", "#8fae6b", "#86aeb2", "#6b4026", "#f0c95f", "#b04a3a"];
export const TOOLS = [["pipe", "Pipe"], ["drip", "Drip"], ["sprinkle", "Sprinkles"], ["berry", "Berries"], ["candle", "Candles"], ["turn", "Turn"]];

const AT = new THREE.Vector3(-1.0, 0.93, 4.5);
const R = [0.2, 0.148, 0.1], H = 0.125;
const up = new THREE.Vector3(0, 1, 0);

export function buildCake(scene) {
  const g = group(scene, AT.x, AT.y, AT.z);
  turned(g, [[0, 0], [0.12, 0], [0.11, 0.015], [0.03, 0.03], [0.03, 0.075], [0, 0.08]], M.walnut, 0, 0, 0);
  const table = group(g, 0, 0.075, 0);
  turned(table, [[0, 0], [0.25, 0], [0.262, 0.008], [0.262, 0.018], [0.25, 0.024], [0, 0.024]], M.cream, 0, 0, 0);

  const tiers = R.map((r, i) => {
    const e = 0.022, pts = [[0, 0], [r, 0], [r, H - e]];
    for (let k = 1; k <= 5; k++) { const a = (k / 5) * (Math.PI / 2); pts.push([r - e + Math.cos(a) * e, H - e + Math.sin(a) * e]); }
    pts.push([0, H]);
    const mesh = turned(table, pts, mat(ICINGS[0], { roughness: 0.55 }), 0, 0.024 + i * H, 0);
    mesh.visible = i < 2;
    return mesh;
  });

  // Everything you add is drawn in batches, one batch per kind of thing.
  const batch = (geo, count, extra = {}) => {
    const m = new THREE.InstancedMesh(geo, mat("#ffffff", { roughness: 0.5, ...extra }), count);
    m.count = 0;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.setColorAt(0, new THREE.Color("#fff"));
    table.add(m);
    return m;
  };
  // A star-shaped swirl of cream
  const swirl = new THREE.CylinderGeometry(0.003, 0.02, 0.034, 40, 10).translate(0, 0.015, 0);
  {
    const p = swirl.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
      const k = r * (1 + 0.2 * Math.cos(a * 6 + y * 150)), belly = 1 + 0.25 * Math.sin(Math.min(1, (y + 0.002) / 0.02) * Math.PI);
      p.setXYZ(i, Math.cos(a) * k * belly, y, Math.sin(a) * k * belly);
    }
    swirl.computeVertexNormals();
  }
  const batches = {
    pipe: batch(swirl, 900),
    drip: batch(new THREE.CapsuleGeometry(0.0115, 0.045, 6, 12).translate(0, -0.03, 0), 160, { roughness: 0.25 }),
    sprinkle: batch(new THREE.CapsuleGeometry(0.0022, 0.009, 3, 6).rotateX(Math.PI / 2), 2400),
    berry: batch(new THREE.SphereGeometry(0.0165, 18, 14).translate(0, 0.012, 0), 160, { roughness: 0.3 }),
    stick: batch(new THREE.CylinderGeometry(0.0055, 0.0055, 0.07, 12).translate(0, 0.035, 0), 40),
  };
  const flames = [];
  const flameGeo = new THREE.SphereGeometry(0.008, 10, 10).scale(0.75, 1.9, 0.75);
  const flameMat = new THREE.MeshBasicMaterial({ color: "#ffcf6a", toneMapped: false });
  const puffs = [];

  const rnd = seeded(77);
  const undo = [];
  const growing = [];
  let color = ICINGS[1], tool = "pipe", lastPoint = null, angle = 0, spin = 0, time = 0, stroke = null;
  const m4 = new THREE.Matrix4(), col = new THREE.Color();

  function add(kind, point, normal, { tint, scale = [1, 1, 1], roll = rnd() * 6.28, aim } = {}) {
    const b = batches[kind];
    if (b.count >= b.instanceMatrix.count) return;
    const i = b.count++;
    const quat = new THREE.Quaternion().setFromUnitVectors(up, aim || normal).multiply(new THREE.Quaternion().setFromAxisAngle(up, roll));
    const item = { b, i, p: point.clone(), quat, s: new THREE.Vector3(...scale), t: 0 };
    growing.push(item);
    place(item, 0.001);
    b.setColorAt(i, col.set(tint || color));
    b.instanceColor.needsUpdate = true;
    stroke.push(() => { b.count = Math.min(b.count, i); });
  }
  function place(it, k) {
    it.b.setMatrixAt(it.i, m4.compose(it.p, it.quat, it.s.clone().multiplyScalar(k)));
    it.b.instanceMatrix.needsUpdate = true;
  }

  function stamp(hit) {
    const p = table.worldToLocal(hit.point.clone());
    const n = hit.face.normal.clone().applyQuaternion(hit.object.quaternion).normalize();
    const gap = lastPoint ? p.distanceTo(lastPoint) : Infinity;
    const need = { pipe: 0.026, sprinkle: 0.02, berry: 0.034, drip: 0.03, candle: 0.05 }[tool];
    if (gap < need) return;
    lastPoint = p;
    if (tool === "pipe") add("pipe", p, n);
    if (tool === "sprinkle") {
      for (let k = 0; k < 9; k++) {
        const off = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).projectOnPlane(n).multiplyScalar(0.055);
        const q = p.clone().add(off);
        if (n.y < 0.5) {                                  // keep to the curve of the side
          const r = Math.hypot(p.x, p.z), k2 = r / Math.hypot(q.x, q.z);
          q.x *= k2; q.z *= k2;
        } else if (Math.hypot(q.x, q.z) > R[tiers.indexOf(hit.object)] - 0.02) continue;
        add("sprinkle", q, n, { tint: ["#b04a3a", "#f0c95f", "#8fae6b", "#86aeb2", "#f6ead2", "#e08aa0"][Math.floor(rnd() * 6)] });
      }
    }
    if (tool === "berry") add("berry", p, n, { tint: rnd() > 0.45 ? "#a3222c" : "#3c3f73", scale: [1, 0.92 + rnd() * 0.2, 1] });
    if (tool === "drip") {
      // From the nearest edge, down the side
      const i = tiers.indexOf(hit.object), a = Math.atan2(p.z, p.x), r = R[i] - 0.002, top = 0.024 + (i + 1) * H - 0.008;
      add("drip", new THREE.Vector3(Math.cos(a) * r, top, Math.sin(a) * r), up, { scale: [1, 0.55 + rnd() * 0.85, 1], roll: 0 });
    }
    if (tool === "candle" && n.y > 0.5) {
      add("stick", p, up, { tint: ["#f2b7b0", "#86aeb2", "#f0c95f", "#8fae6b"][Math.floor(rnd() * 4)] });
      const f = put(table, flameGeo, flameMat, p.x, p.y + 0.083, p.z, { cast: false, receive: false });
      f.userData.t = 0;
      flames.push(f);
      stroke.push(() => { f.removeFromParent(); flames.splice(flames.indexOf(f), 1); });
    }
  }

  return {
    group: g,
    surfaces: tiers,
    setTool: (t) => (tool = t),
    tool: () => tool,
    setColor: (c) => (color = c),
    // Ice the whole cake in the chosen color
    ice() {
      const before = tiers.map((t) => t.material.color.clone());
      const goal = new THREE.Color(color);
      tiers.forEach((t) => (t.userData.goal = goal.clone()));
      undo.push([() => tiers.forEach((t, i) => (t.userData.goal = before[i]))]);
    },
    setTiers(n) {
      const was = tiers.filter((t) => t.visible).length;
      if (n === was) return;
      this.clear();
      tiers.forEach((t, i) => {
        if (i < n && !t.visible) { t.visible = true; t.userData.rise = 0; }
        if (i >= n) t.visible = false;
      });
    },
    clear() {
      while (undo.length) undo.pop().forEach((f) => f());
      Object.values(batches).forEach((b) => (b.count = 0));
      growing.length = 0;
    },
    undo() {
      const last = undo.pop();
      if (last) last.reverse().forEach((f) => f());
      growing.length = 0;
      Object.values(batches).forEach((b) => (b.instanceMatrix.needsUpdate = true));
    },
    blow() {
      flames.forEach((f, i) => {
        f.userData.out = i * 0.07;
        f.userData.t = 0;
      });
    },
    down() { lastPoint = null; stroke = []; spin = 0; },
    // hit is where the pointer meets the cake, or null
    draw(hit) { if (hit && stroke) stamp(hit); },
    turn(dx) { angle += dx; spin = dx * 22; },
    up() {
      if (stroke && stroke.length) undo.push(stroke);
      stroke = null;
      lastPoint = null;
    },
    update(dt, still) {
      time += dt;
      let busy = false;
      if (!stroke && Math.abs(spin) > 0.01) { angle += spin * dt; spin *= Math.exp(-dt * 2.4); busy = true; }
      if (table.rotation.y !== angle) { table.rotation.y = angle; busy = true; }
      for (let i = growing.length - 1; i >= 0; i--) {
        const it = growing[i];
        it.t += dt * (still ? 99 : 4.5);
        const k = Math.min(1, it.t), c = k - 1;
        place(it, Math.max(0.001, 1 + 2.7 * c * c * c + 1.7 * c * c));       // springs a little past full size
        if (k === 1) growing.splice(i, 1);
        busy = true;
      }
      tiers.forEach((t, i) => {
        if (t.userData.goal) {
          t.material.color.lerp(t.userData.goal, 1 - Math.exp(-dt * 6));
          busy = true;
          if (Math.abs(t.material.color.r - t.userData.goal.r) + Math.abs(t.material.color.g - t.userData.goal.g) < 0.004) { t.material.color.copy(t.userData.goal); t.userData.goal = null; }
        }
        if (t.userData.rise !== undefined) {
          t.userData.rise = Math.min(1, t.userData.rise + dt * 2);
          const c = t.userData.rise - 1;
          t.position.y = 0.024 + i * H + 0.25 * c * c;
          t.scale.y = 1 + 0.08 * Math.sin(t.userData.rise * Math.PI * 2) * (1 - t.userData.rise);
          busy = true;
          if (t.userData.rise === 1) { t.position.y = 0.024 + i * H; t.scale.y = 1; delete t.userData.rise; }
        }
      });
      flames.forEach((f, i) => {
        f.userData.t += dt;
        busy = true;
        if (f.userData.out !== undefined) {
          const k = Math.max(0, 1 - Math.max(0, f.userData.t - f.userData.out) * 4);
          f.scale.setScalar(Math.max(0.001, k));
          if (k === 0 && f.visible) {
            f.visible = false;
            const p = ball(table, 0.008, new THREE.MeshBasicMaterial({ color: "#d8d0c0", transparent: true, opacity: 0.5, depthWrite: false }), f.position.x, f.position.y, f.position.z, { cast: false, receive: false });
            p.userData.t = 0;
            puffs.push(p);
          }
        } else f.scale.set(1, (still ? 1 : 1 + Math.sin(time * 14 + i * 2) * 0.14) * Math.min(1, f.userData.t * 4), 1);
      });
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.userData.t += dt;
        p.position.y += dt * 0.09;
        p.scale.setScalar(1 + p.userData.t * 2.2);
        p.material.opacity = Math.max(0, 0.5 - p.userData.t * 0.4);
        busy = true;
        if (p.userData.t > 1.25) { p.removeFromParent(); puffs.splice(i, 1); }
      }
      return busy;
    },
    view(tall) {
      return tall ? { at: new THREE.Vector3(AT.x, 1.62, 3.42), look: new THREE.Vector3(AT.x, 1.04, 4.5) } : { at: new THREE.Vector3(AT.x, 1.5, 3.72), look: new THREE.Vector3(AT.x, 1.1, 4.5) };
    },
    count: () => Object.fromEntries(Object.entries(batches).map(([k, b]) => [k, b.count])),
  };
}
