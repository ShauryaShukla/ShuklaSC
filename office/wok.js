/* Cooking: slice the vegetables, then stir-fry them in the wok.
   Even slices and food that is neither raw nor burnt earn the best score. */

import * as THREE from "three";
import { M, mat, put, rbox, box, cyl, turned, group, seeded } from "./kit.js";

const BOARD = new THREE.Vector3(0.3, 0.95, 4.42), WOK = new THREE.Vector3(1.35, 1.0, 4.5), PLATE = new THREE.Vector3(0.82, 0.945, 4.34);
const BOWL_R = 0.25, BOWL_H = 0.11;
const LEN = 0.34;

// cuts: how many slices to make. seconds: how long it takes to cook at full heat.
// shape(u): how thick it is along its length, u from 0 to 1.
export const FOOD = [
  { name: "Carrot", cuts: 5, seconds: 15, skin: "#d9772b", flesh: "#eb9645", shape: (u) => 0.018 + 0.019 * u },
  { name: "Mushroom", cuts: 4, seconds: 11, skin: "#b99a74", flesh: "#e9dcc2", shape: (u) => (u > 0.55 ? 0.052 * Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.62) / 0.4, 2))) : 0.02) },
  { name: "Pepper", cuts: 5, seconds: 8, skin: "#b5372a", flesh: "#d9604a", shape: (u) => 0.048 * Math.pow(Math.sin(Math.PI * Math.min(0.97, Math.max(0.05, u))), 0.35) },
  { name: "Spring onion", cuts: 6, seconds: 5, skin: "#6f9a48", flesh: "#cfe0a8", shape: (u) => 0.013 + 0.004 * Math.sin(u * 9) },
];

export function buildWok(scene, { onChange }) {
  // ---------- Board, knife, bowls, stove and plate ----------
  const g = group(scene);
  rbox(g, 0.52, 0.03, 0.32, M.oak, BOARD.x, BOARD.y - 0.015, BOARD.z, 0.012);
  const knife = group(g, BOARD.x + 0.2, BOARD.y + 0.09, BOARD.z);
  const blade = new THREE.Shape();
  blade.moveTo(0, 0); blade.lineTo(0.21, 0); blade.quadraticCurveTo(0.2, -0.045, 0.14, -0.052); blade.lineTo(0, -0.052); blade.lineTo(0, 0);
  const bladeMesh = put(knife, new THREE.ExtrudeGeometry(blade, { depth: 0.003, bevelEnabled: false }), M.steel, -0.0015, 0, 0.1);
  bladeMesh.rotation.y = Math.PI / 2;
  rbox(knife, 0.02, 0.028, 0.12, M.ink, 0, -0.014, 0.155, 0.008);

  const bowls = FOOD.map((f, i) => {
    const b = group(g, BOARD.x - 0.26 + i * 0.17, BOARD.y - 0.03, BOARD.z + 0.3);
    turned(b, [[0, 0], [0.035, 0], [0.068, 0.045], [0.072, 0.05], [0.066, 0.05], [0.034, 0.008], [0, 0.008]], M.cream, 0, 0, 0);
    return b;
  });

  rbox(g, 0.62, 0.06, 0.56, M.ink, WOK.x, 0.955, WOK.z, 0.015);
  const ringM = M.steel;
  for (const r of [0.1, 0.16]) put(g, new THREE.TorusGeometry(r, 0.006, 8, 36), ringM, WOK.x, 0.99, WOK.z).rotation.x = Math.PI / 2;
  const dial = cyl(g, 0.022, 0.024, 0.02, M.brass, WOK.x + 0.22, 0.965, WOK.z - 0.285, 24);
  dial.rotation.x = Math.PI / 2;
  const flames = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: "#6fb4ff", transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    flames.push(put(g, new THREE.ConeGeometry(0.011, 0.05, 8).translate(0, 0.025, 0), flameMat, WOK.x + Math.cos(a) * 0.11, 0.985, WOK.z + Math.sin(a) * 0.11, { cast: false, receive: false }));
  }
  const wok = group(g, WOK.x, WOK.y, WOK.z);
  const profile = [];
  for (let i = 0; i <= 12; i++) { const r = (i / 12) * BOWL_R; profile.push([r, BOWL_H * (r / BOWL_R) ** 2]); }
  for (let i = 12; i >= 0; i--) { const r = (i / 12) * (BOWL_R + 0.006); profile.push([r, BOWL_H * (r / BOWL_R) ** 2 - 0.008]); }
  turned(wok, profile, mat("#34302c", { metalness: 0.7, roughness: 0.42, envMapIntensity: 0.9, side: THREE.DoubleSide }), 0, 0, 0);
  const handle = cyl(wok, 0.013, 0.017, 0.26, M.oak, 0, BOWL_H + 0.03, -BOWL_R - 0.11, 14);
  handle.rotation.x = -1.3;

  turned(g, [[0, 0], [0.08, 0], [0.14, 0.018], [0.145, 0.022], [0.138, 0.024], [0.08, 0.008], [0, 0.008]], M.cream, PLATE.x, PLATE.y - 0.02, PLATE.z);

  const steam = Array.from({ length: 14 }, (_, i) => {
    const s = put(g, new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: "#f3ead6", transparent: true, opacity: 0, depthWrite: false }), WOK.x, 1.1, WOK.z, { cast: false, receive: false });
    s.userData.o = i / 14;
    return s;
  });

  // ---------- The game ----------
  const rnd = seeded(5);
  const raw = new THREE.Group();
  g.add(raw);
  let stage = "idle", index = 0, cuts = [], slabs = [], knifeX = 0, chop = 0, enter = 0, leave = 0, even = [], t = 0, heat = 0.7, sinceToss = 0, swing = 0, result = "", sinceReport = 0, fire = 0;
  let pieces = [];

  const food = () => FOOD[index];
  const thick = (f, x) => Math.max(0.004, f.shape((x + LEN / 2) / LEN));

  // A piece of food from x0 to x1 along its length
  function slab(f, x0, x1) {
    const gr = new THREE.Group(), n = 10, mid = (x0 + x1) / 2, pts = [];
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; pts.push(new THREE.Vector2(thick(f, x), x - mid)); }
    const skin = new THREE.MeshStandardMaterial({ color: f.skin, roughness: 0.55, envMapIntensity: 0.45, side: THREE.DoubleSide });
    const flesh = new THREE.MeshStandardMaterial({ color: f.flesh, roughness: 0.7, envMapIntensity: 0.45 });
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 22), skin);
    const caps = [[x1, -Math.PI / 2, (x1 - x0) / 2], [x0, Math.PI / 2, -(x1 - x0) / 2]].map(([x, r, y]) => {
      const c = new THREE.Mesh(new THREE.CircleGeometry(thick(f, x), 22), flesh);
      c.rotation.x = r;
      c.position.y = y;
      return c;
    });
    gr.add(body, ...caps);
    gr.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    gr.userData = { f, x0, x1, skin, flesh };
    return gr;
  }

  function lay() {
    raw.clear();
    const edges = [-LEN / 2, ...cuts, LEN / 2];
    slabs = [];
    for (let i = 0; i < edges.length - 1; i++) {
      const s = slab(food(), edges[i], edges[i + 1]);
      s.rotation.z = -Math.PI / 2;
      const mid = (edges[i] + edges[i + 1]) / 2;
      s.position.set(BOARD.x + mid + (i - (edges.length - 2) / 2) * 0.011, BOARD.y + 0.052, BOARD.z);
      s.userData.rest = s.position.x;
      s.userData.low = BOARD.y + Math.max(thick(food(), edges[i]), thick(food(), edges[i + 1]), thick(food(), mid)) + 0.002;
      s.position.y = s.userData.low;
      raw.add(s);
      slabs.push(s);
    }
  }

  function nextFood() {
    cuts = [];
    enter = 0;
    leave = 0;
    lay();
    stage = "slice";
    report();
  }

  function start() {
    pieces.forEach((p) => p.mesh.removeFromParent());
    pieces = [];
    even = [];
    index = 0;
    result = "";
    sinceToss = 0;
    nextFood();
  }

  function cut() {
    if (stage !== "slice" || enter < 1 || chop > 0.35) return;
    chop = 1;
    const x = knifeX;
    if (Math.abs(x) > LEN / 2 - 0.012 || cuts.some((c) => Math.abs(c - x) < 0.012)) return;
    cuts.push(x);
    cuts.sort((a, b) => a - b);
    lay();
    if (cuts.length === food().cuts) {
      const e = [-LEN / 2, ...cuts, LEN / 2], w = e.slice(1).map((v, i) => v - e[i]), mean = LEN / w.length;
      const dev = Math.sqrt(w.reduce((a, b) => a + (b - mean) ** 2, 0) / w.length) / mean;
      even.push(Math.max(0, 1 - dev * 1.6));
      stage = "slide";
      leave = 0;
    }
    report();
  }

  // Slices hop into their bowl
  function toBowl() {
    const b = bowls[index];
    slabs.forEach((s, i) => {
      const n = slabs.length, w = (s.userData.x1 - s.userData.x0);
      const squash = Math.min(1, 0.03 / w);
      pieces.push({ mesh: s, f: index, where: "fly", from: s.position.clone(), to: b.position.clone().add(new THREE.Vector3(Math.cos(i * 2.4) * 0.026, 0.028 + i * 0.006, Math.sin(i * 2.4) * 0.026)), t: -i * 0.07, s: 0.62, squash, vel: new THREE.Vector3(), spin: new THREE.Vector3(), done: 0, r: 0.022 });
      g.add(s);
    });
  }

  function addFood(i) {
    if (stage !== "cook") return;
    pieces.filter((p) => p.f === i && p.where === "bowl").forEach((p, k) => {
      p.where = "fly";
      p.from = p.mesh.position.clone();
      p.to = WOK.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.2, 0.06, (rnd() - 0.5) * 0.2));
      p.t = -k * 0.05;
      p.next = "wok";
    });
    sinceToss = 0;
    report();
  }

  function toss() {
    if (stage !== "cook") return;
    swing = 1;
    sinceToss = 0;
    pieces.forEach((p) => {
      if (p.where !== "wok") return;
      p.vel.set((rnd() - 0.5) * 0.35 - (p.mesh.position.x - WOK.x) * 0.9, 1.5 + rnd() * 0.75, (rnd() - 0.5) * 0.35 - (p.mesh.position.z - WOK.z) * 0.9);
      p.spin.set(rnd() * 14 - 7, rnd() * 14 - 7, rnd() * 14 - 7);
    });
  }

  function plate() {
    const inWok = pieces.filter((p) => p.where === "wok");
    if (stage !== "cook" || !inWok.length) return;
    stage = "plate";
    t = 0;
    inWok.forEach((p, i) => {
      p.where = "fly";
      p.next = "plate";
      p.from = p.mesh.position.clone();
      const a = i * 2.4, r = 0.018 * Math.sqrt(i);
      p.to = PLATE.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.012 + Math.max(0, 0.05 - r * 0.5), Math.sin(a) * r));
      p.t = -i * 0.04;
    });
  }

  const word = (d) => (d < 0.75 ? "raw" : d <= 1.3 ? "just right" : d <= 1.7 ? "well done" : "burnt");
  const level = (i) => { const p = pieces.filter((q) => q.f === i && (q.where === "wok" || q.where === "plate")); return p.length ? p.reduce((a, q) => a + q.done, 0) / p.length : 0; };

  function judge() {
    const used = FOOD.map((_, i) => i).filter((i) => pieces.some((p) => p.f === i && p.where === "plate"));
    const good = used.reduce((a, i) => { const d = level(i); return a + (d < 0.75 ? (d / 0.75) ** 2 * 0.6 : d <= 1.3 ? 1 : Math.max(0, 1 - (d - 1.3) * 1.4)); }, 0) / FOOD.length;
    const slices = even.reduce((a, b) => a + b, 0) / even.length;
    const score = Math.round((good * 0.65 + slices * 0.35) * 100);
    const parts = FOOD.map((f, i) => `${f.name.toLowerCase()} ${used.includes(i) ? word(level(i)) : "left out"}`).join(", ");
    result = `${score} out of 100. Slices ${Math.round(slices * 100)}% even; ${parts}.`;
    stage = "done";
    report();
  }

  function report() {
    onChange({
      stage,
      message: stage === "slice" ? `${food().name}: make ${food().cuts - cuts.length} more even ${food().cuts - cuts.length === 1 ? "slice" : "slices"}. ${matchMedia("(pointer: coarse)").matches ? "Drag the knife, let go to cut." : "Move the knife, click to cut."}`
        : stage === "cook" ? "Add what takes longest first. Keep tossing so nothing burns."
        : stage === "done" ? result : "",
      foods: FOOD.map((f, i) => ({ name: f.name, ready: pieces.some((p) => p.f === i && p.where === "bowl"), cooking: pieces.some((p) => p.f === i && p.where === "wok"), level: level(i) })),
      canPlate: pieces.some((p) => p.where === "wok"),
    });
  }

  const cSkin = new THREE.Color(), tmp = new THREE.Vector3(), qt = new THREE.Quaternion(), eu = new THREE.Euler();
  function tint(p) {
    const { f, skin, flesh } = p.mesh.userData;
    for (const [m, base] of [[skin, f.skin], [flesh, f.flesh]]) {
      cSkin.set(base);
      if (p.done < 1) cSkin.offsetHSL(0, 0.12 * p.done, -0.02 * p.done);
      else cSkin.lerp(new THREE.Color("#4a2a14"), Math.min(1, (p.done - 1) * 0.55)).lerp(new THREE.Color("#15100c"), Math.min(0.95, Math.max(0, p.done - 1.35) * 1.1));
      m.color.copy(cSkin);
    }
  }

  return {
    group: g,
    start() { if (stage === "idle" || stage === "done") start(); else report(); },
    restart: start,
    cut, toss, plate, addFood,
    setHeat: (h) => (heat = h),
    stage: () => stage,
    // Where the pointer is over the board, as a point in the room
    aim(point) { knifeX = Math.max(-LEN / 2, Math.min(LEN / 2, point.x - BOARD.x)); },
    nudge(dx) { knifeX = Math.max(-LEN / 2, Math.min(LEN / 2, knifeX + dx)); },
    plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOARD.y + 0.04)),

    update(dt, active, still) {
      if (!active && fire < 0.01) return false;
      t += dt;
      const cooking = stage === "cook" && active;
      fire += ((cooking ? 0.35 + heat * 0.65 : 0) - fire) * Math.min(1, dt * 4);
      flames.forEach((f, i) => { f.visible = fire > 0.02; f.scale.set(1, Math.max(0.01, fire * (still ? 1 : 0.85 + Math.sin(t * 17 + i * 2.3) * 0.2)), 1); });
      dial.rotation.z = -fire * 2.4;
      if (!active) return fire > 0.02;

      // Knife
      chop = Math.max(0, chop - dt * 5.5);
      const drop = chop > 0 ? Math.sin(Math.min(1, chop) * Math.PI) : 0;
      knife.visible = stage === "slice" || stage === "slide";
      const tx = BOARD.x + knifeX;
      knife.position.x += (tx - knife.position.x) * Math.min(1, dt * 22);
      knife.position.y = BOARD.y + 0.145 - drop * 0.09;
      knife.position.z = BOARD.z - 0.02 + drop * 0.02;
      knife.rotation.x = -0.12 + drop * 0.12;

      if (stage === "slice" && enter < 1) {
        enter = Math.min(1, enter + dt * (still ? 99 : 2.2));
        const e = 1 - Math.pow(1 - enter, 3);
        slabs.forEach((s) => { s.position.x = s.userData.rest - (1 - e) * 0.5; s.position.y = s.userData.low + Math.abs(Math.sin(e * Math.PI * 2)) * 0.05 * (1 - e); });
      }
      if (stage === "slide") {
        leave += dt;
        if (leave > 0.45 && slabs.length) { toBowl(); slabs = []; }
        if (leave > 1.5) {
          if (index < FOOD.length - 1) { index++; nextFood(); } else { stage = "cook"; sinceToss = 0; report(); }
        }
      }

      // Wok
      swing = Math.max(0, swing - dt * 2.6);
      const sw = Math.sin(swing * Math.PI);
      wok.position.set(WOK.x, WOK.y + sw * 0.05, WOK.z + Math.sin(swing * Math.PI * 2) * 0.05);
      wok.rotation.x = sw * 0.28;
      if (cooking) sinceToss += dt;

      const live = pieces.filter((p) => p.where === "wok");
      pieces.forEach((p) => {
        const m = p.mesh;
        if (p.where === "fly") {
          p.t += dt * (still ? 20 : 1.9);
          const k = Math.max(0, Math.min(1, p.t));
          m.position.lerpVectors(p.from, p.to, k);
          m.position.y += Math.sin(k * Math.PI) * 0.2;
          m.rotation.x += dt * 5 * (k > 0 && k < 1 ? 1 : 0);
          const s = 1 + (p.s - 1) * (p.next ? 1 : k);
          m.scale.set(s, s * (1 + (p.squash - 1) * (p.next ? 1 : k)), s);
          if (k === 1) {
            p.where = p.next || "bowl";
            p.next = null;
            if (p.where === "wok") { p.vel.set(0, -0.2, 0); p.spin.set(rnd() * 8 - 4, rnd() * 8 - 4, rnd() * 8 - 4); }
            report();
          }
        } else if (p.where === "wok") {
          p.vel.y -= 5.2 * dt;
          m.position.addScaledVector(p.vel, dt);
          const x = m.position.x - WOK.x, z = m.position.z - WOK.z, r = Math.min(BOWL_R, Math.hypot(x, z));
          if (Math.hypot(x, z) > BOWL_R - 0.03) {                 // keep it in the wok
            const k = (BOWL_R - 0.03) / Math.hypot(x, z);
            m.position.x = WOK.x + x * k;
            m.position.z = WOK.z + z * k;
            p.vel.x *= -0.3;
            p.vel.z *= -0.3;
          }
          const floor = wok.position.y + BOWL_H * (r / BOWL_R) ** 2 + p.r;
          if (m.position.y < floor) {
            m.position.y = floor;
            if (p.vel.y < 0) p.vel.y *= -0.18;
            const slope = (2 * BOWL_H * r) / (BOWL_R * BOWL_R);
            if (r > 0.01) { p.vel.x -= (x / r) * slope * 5 * dt; p.vel.z -= (z / r) * slope * 5 * dt; }
            const f = Math.exp(-dt * 5);
            p.vel.x *= f; p.vel.z *= f;
            p.spin.multiplyScalar(Math.exp(-dt * 7));
            p.done += (dt / p.mesh.userData.f.seconds) * (0.25 + heat * 1.0) * (sinceToss > 3.5 ? 2.1 : 1);
            tint(p);
          }
          m.quaternion.premultiply(qt.setFromEuler(eu.set(p.spin.x * dt, p.spin.y * dt, p.spin.z * dt)));
        }
      });
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        tmp.copy(live[i].mesh.position).sub(live[j].mesh.position);
        const d = tmp.length(), want = 0.04;
        if (d < want && d > 1e-5) {
          tmp.multiplyScalar(((want - d) / d) * 0.5);
          live[i].mesh.position.add(tmp);
          live[j].mesh.position.sub(tmp);
        }
      }

      steam.forEach((s) => {
        const k = (t * 0.45 + s.userData.o) % 1;
        s.position.set(WOK.x + Math.sin(s.userData.o * 40 + t) * 0.08 * (1 + k), WOK.y + 0.06 + k * 0.5, WOK.z + Math.cos(s.userData.o * 31) * 0.08);
        s.scale.setScalar(0.5 + k * 1.6);
        s.material.opacity = live.length && cooking ? Math.sin(k * Math.PI) * 0.1 * (0.4 + heat) * (sinceToss > 3.5 ? 2 : 1) : 0;
        s.material.color.set(sinceToss > 3.5 ? "#8d8378" : "#f3ead6");
      });

      if (stage === "plate" && t > 1.6 && !pieces.some((p) => p.where === "fly")) judge();
      sinceReport += dt;
      if (cooking && sinceReport > 0.25) { sinceReport = 0; report(); }
      return true;
    },
    view(tall) {
      const slicing = stage === "slice" || stage === "slide" || stage === "idle";
      const x = slicing ? BOARD.x : 1.12;
      const zoom = slicing ? (tall ? 0.95 : 0.62) : tall ? 1.15 : 0.8;
      return { at: new THREE.Vector3(x, slicing ? 1.5 : 1.62, 4.42 - zoom), look: new THREE.Vector3(x, 0.98, 4.48) };
    },
    state: () => ({ stage, index, cuts: cuts.length, even: even.map((e) => +e.toFixed(2)), levels: FOOD.map((_, i) => +level(i).toFixed(2)), where: pieces.map((p) => p.where).join(" "), result }),
  };
}
