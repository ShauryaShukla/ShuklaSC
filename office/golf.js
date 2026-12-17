/* The putting green: five holes, each its own piece of ground with hills, ramps and drops.
   Hit the ball off the green and it is out: one extra stroke, and you play again from where you were.
   Pull back (drag down) to set the power, sideways to aim, and let go.
   Keyboard: left and right aim, hold the space bar and let go to putt. */

import * as THREE from "three";
import { M, mat, put, box, rbox, cyl, ball, rod, group, drawn } from "./kit.js";
import { turf } from "./room.js";

const GREEN = { x: 4, z: 0 };
const HW = 1.2, HL = 4;       // half the width and length a hole may use
const R = 0.036;              // ball
const CUP = 0.08;             // cup
const GRAVITY = 9.8;
const DRAG = 0.62;            // how fast the turf slows the ball
const MAX_SPEED = 5.2;
const RAIL = 0.07;            // how far a rail stands above the turf
const GIVE_UP = 9;            // the most strokes a hole can cost
const DOWN = -1.45;           // how far a green sinks into the floor

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x, z, cx, cz, r, h) => { const d = Math.hypot(x - cx, z - cz) / r; return d < 1 ? h * (0.5 + 0.5 * Math.cos(Math.PI * d)) : 0; };

/* A hole:
     height(x, z)  how high the ground is, or null where there is none
     rails         [x1, z1, x2, z2] low walls the ball bounces off
   x runs across (-1.2 to 1.2), z along (4 near the door, -4 at the window). */
const box4 = [[-HW, HL, -HW, -HL], [HW, HL, HW, -HL], [-HW, HL, HW, HL], [-HW, -HL, HW, -HL]];
const HOLES = [
  {
    name: "Two swells", par: 2, tee: [0, 2.9], cup: [0.2, -2.6],
    height: (x, z) => 0.1 + bump(x, z, -0.2, 0.8, 1.3, 0.13) + bump(x, z, 0.6, -1.1, 1.0, 0.1),
    rails: box4,
  },
  {
    name: "The shelf", par: 3, tee: [-0.5, 2.9], cup: [0.5, -2.9],
    // up a ramp to a high shelf with open sides
    height: (x, z) => 0.1 + smooth(1.7, 0.3, z) * 0.3,
    rails: [[-HW, HL, -HW, 1.2], [HW, HL, HW, 1.2], [-HW, HL, HW, HL], [-HW, -HL, HW, -HL]],
  },
  {
    name: "The bank", par: 3, tee: [0.7, 2.9], cup: [-0.55, -3.1],
    // the ground leans to the left, where there is no rail in the middle
    height: (x, z) => 0.12 + smooth(2.4, 0.6, z) * smooth(-3.2, -1.6, z) * (x + HW) * 0.13 + bump(x, z, 0.3, -1.0, 0.7, 0.07),
    rails: [[HW, HL, HW, -HL], [-HW, HL, -HW, 1.4], [-HW, -2, -HW, -HL], [-HW, HL, HW, HL], [-HW, -HL, HW, -HL]],
  },
  {
    name: "The jump", par: 3, tee: [0, 2.9], cup: [0.45, -2.9],
    // a ramp, then a gap to clear
    height: (x, z) => {
      if (z < -0.05 && z > -0.6) return null;
      if (z >= -0.05) return 0.1 + smooth(1.7, -0.5, z) * 0.34;
      return 0.1 + smooth(-2.2, -0.6, z) * 0.05;
    },
    rails: [[-HW, HL, -HW, -0.05], [HW, HL, HW, -0.05], [-HW, -0.6, -HW, -HL], [HW, -0.6, HW, -HL], [-HW, HL, HW, HL], [-HW, -HL, HW, -HL]],
  },
  {
    name: "The hilltop", par: 4, tee: [0, 2.9], cup: [0, -2.2],
    // the cup sits in a dip on top of a hill
    height: (x, z) => 0.1 + bump(x, z, 0, -2.2, 1.35, 0.34) - bump(x, z, 0, -2.2, 0.34, 0.06) + bump(x, z, -0.7, 1.2, 0.8, 0.11) + bump(x, z, 0.75, 0.7, 0.7, 0.1),
    rails: [[-HW, HL, -HW, -0.4], [HW, HL, HW, -0.4], [-HW, HL, HW, HL]],
  },
];

const NX = 36, NZ = 120;

// Turns a hole's height function into a solid piece of ground.
function buildGround(hole, turfMat, sideMat) {
  const xs = (i) => -HW + (i / NX) * HW * 2, zs = (j) => -HL + (j / NZ) * HL * 2;
  const cell = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && hole.height((xs(i) + xs(i + 1)) / 2, (zs(j) + zs(j + 1)) / 2) !== null;
  // A corner takes its height from just inside the cell, so edges of a gap stay sharp.
  const corner = (i, j, ci, cj) => {
    const on = hole.height(xs(i), zs(j)), inside = hole.height(xs(i) + (ci - i + 0.5) * 1e-3, zs(j) + (cj - j + 0.5) * 1e-3);
    return inside !== null && (on === null || Math.abs(on - inside) > 0.02) ? inside : on ?? 0;
  };
  const top = [], uv = [], side = [];
  const quad = (list, a, b, c, d) => list.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    if (!cell(i, j)) continue;
    const p = (a, b) => [xs(a), corner(a, b, i, j), zs(b)];
    const A = p(i, j), B = p(i, j + 1), C = p(i + 1, j + 1), D = p(i + 1, j);
    quad(top, A, B, C, D);
    [A, B, C, A, C, D].forEach((q) => uv.push(q[0] / 0.3, q[2] / 0.3));
    const low = (q) => [q[0], -0.02, q[2]];
    if (!cell(i - 1, j)) quad(side, A, low(A), low(B), B);
    if (!cell(i + 1, j)) quad(side, C, low(C), low(D), D);
    if (!cell(i, j - 1)) quad(side, D, low(D), low(A), A);
    if (!cell(i, j + 1)) quad(side, B, low(B), low(C), C);
  }
  const g = new THREE.Group();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(top, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  // Smooth shading from the true slope
  const nrm = [];
  for (let k = 0; k < top.length; k += 3) nrm.push(...normalAt(hole, top[k], top[k + 2]).toArray());
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  put(g, geo, turfMat, 0, 0, 0);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(side, 3));
  sg.computeVertexNormals();
  put(g, sg, sideMat, 0, 0, 0);
  // Rails follow the ground
  for (const [x1, z1, x2, z2] of hole.rails) {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 0.12));
    const pos = [], w = 0.05;
    const nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
    const inX = Math.max(-HW + 0.01, Math.min(HW - 0.01, 0)), ring = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      const h = groundNear(hole, x, z, inX) + RAIL;
      ring.push([[x + nx * w, h, z + nz * w], [x - nx * w, h, z - nz * w], [x - nx * w, -0.02, z - nz * w], [x + nx * w, -0.02, z + nz * w]]);
    }
    for (let k = 0; k < n; k++) for (let s = 0; s < 4; s++) quad(pos, ring[k][s], ring[k][(s + 1) % 4], ring[k + 1][(s + 1) % 4], ring[k + 1][s]);
    quad(pos, ...ring[0]);
    quad(pos, ...[...ring[n]].reverse());
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    rg.computeVertexNormals();
    const m = put(g, rg, M.railWood, 0, 0, 0);
    m.receiveShadow = true;
  }
  return g;
}

// The ground beside a rail (a rail stands on the very edge, where there may be none).
function groundNear(hole, x, z) {
  for (const k of [0.02, 0.06, 0.12]) {
    const h = hole.height(x - Math.sign(x) * (Math.abs(x) > HW - 0.1 ? k : 0), z - Math.sign(z) * (Math.abs(z) > HL - 0.1 ? k : 0));
    if (h !== null) return h;
  }
  return hole.height(x, z + 0.1) ?? hole.height(x, z - 0.1) ?? 0.1;
}

function normalAt(hole, x, z) {
  const e = 0.012, c = hole.height(x, z) ?? 0;
  const s = (dx, dz) => hole.height(x + dx, z + dz) ?? c;
  return new THREE.Vector3((s(-e, 0) - s(e, 0)) / (2 * e), 1, (s(0, -e) - s(0, e)) / (2 * e)).normalize();
}

export function buildGolf(scene, { onChange }) {
  const g = group(scene, GREEN.x, 0, GREEN.z);
  const turfMat = turf();
  turfMat.map.repeat.set(1, 1);
  turfMat.side = THREE.DoubleSide;
  const soil = mat("#5b422b", { roughness: 1, side: THREE.DoubleSide });
  M.railWood = mat("#b58a57", { roughness: 0.6, side: THREE.DoubleSide });

  // The slot in the floor the greens rise out of
  const pit = put(g, new THREE.PlaneGeometry(HW * 2 + 0.16, HL * 2 + 0.16), new THREE.MeshBasicMaterial({ color: "#0c0906" }), 0, 0.003, 0, { cast: false, receive: false });
  pit.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) {
    box(g, 0.06, 0.024, HL * 2 + 0.28, M.brass, s * (HW + 0.11), 0.012, 0);
    box(g, HW * 2 + 0.28, 0.024, 0.06, M.brass, 0, 0.012, s * (HL + 0.11));
  }
  // A putter leaning by the green
  rod(g, [-1.42, 0.02, 2.6], [-1.6, 0.95, 2.35], 0.011, M.steel);
  rod(g, [-1.56, 0.7, 2.42], [-1.6, 0.96, 2.35], 0.018, M.ink);
  rbox(g, 0.04, 0.05, 0.16, M.steel, -1.41, 0.03, 2.66, 0.015);

  const ballTex = drawn(256, 128, (c, w, h) => {
    c.fillStyle = "#fbf8f0";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(90,80,60,.13)";
    for (let y = 6; y < h; y += 11) for (let x = (y % 22) / 2; x < w; x += 11) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
    c.fillStyle = "#a63a2a";
    c.fillRect(0, h / 2 - 5, w, 10);
  });
  const theBall = ball(g, R, mat("#ffffff", { map: ballTex, roughness: 0.3 }), 0, 0, 0);

  const levels = HOLES.map((h) => {
    const lv = group(g);
    lv.add(buildGround(h, turfMat, soil));
    const [cx, cz] = h.cup, cy = h.height(cx, cz);
    const n = normalAt(h, cx, cz);
    const tilt = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const hole = put(lv, new THREE.CircleGeometry(CUP, 36), new THREE.MeshBasicMaterial({ color: "#100e0a" }), cx, cy + 0.004, cz, { cast: false, receive: false });
    hole.quaternion.copy(tilt);
    const lip = put(lv, new THREE.RingGeometry(CUP, CUP + 0.008, 36), mat("#f1e9d6"), cx, cy + 0.0045, cz, { cast: false });
    lip.quaternion.copy(tilt);
    const flag = group(lv, cx, cy, cz);
    cyl(flag, 0.008, 0.008, 0.85, M.cream, 0, 0.425, 0, 10);
    const cloth = put(flag, new THREE.PlaneGeometry(0.26, 0.17, 12, 1), mat("#b23b2a", { side: THREE.DoubleSide }), 0.138, 0.75, 0);
    const tee = put(lv, new THREE.RingGeometry(0.07, 0.085, 32), mat("#efe6d2"), h.tee[0], h.height(...h.tee) + 0.004, h.tee[1], { cast: false });
    tee.rotation.x = -Math.PI / 2;
    lv.position.y = DOWN;
    lv.visible = false;
    return { group: lv, flag, cloth };
  });

  // The aiming dots
  const dotMat = new THREE.MeshBasicMaterial({ color: "#f2b866" });
  const dots = Array.from({ length: 16 }, (_, i) => put(g, new THREE.SphereGeometry(0.017 - i * 0.0005, 10, 8), dotMat, 0, 0, 0, { cast: false, receive: false }));
  const ringMat = new THREE.MeshBasicMaterial({ color: "#fff3d6", transparent: true, opacity: 0 });
  const ripple = put(g, new THREE.RingGeometry(0.9, 1, 40), ringMat, 0, 0, 0, { cast: false, receive: false });
  ripple.rotation.x = -Math.PI / 2;

  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), last = new THREE.Vector3();
  const scores = HOLES.map(() => 0);
  let index = 0, angle = 0, power = 0, aiming = null, charging = false, time = 0;
  let state = "ready";            // ready, rolling, out, sink, done, change
  let timer = 0, heading = 0, grounded = true, change = null, rippleT = 1;

  const hole = () => HOLES[index];
  const ground = (x, z) => (Math.abs(x) <= HW && Math.abs(z) <= HL ? hole().height(x, z) : null);
  const faceCup = () => { angle = heading = Math.atan2(hole().cup[0] - pos.x, pos.z - hole().cup[1]); };

  function setBall(x, z) {
    pos.set(x, (ground(x, z) ?? 0) + R, z);
    vel.set(0, 0, 0);
    last.copy(pos);
    theBall.visible = true;
    theBall.scale.setScalar(1);
  }

  function load(i, animate) {
    const from = index;
    index = i;
    scores[i] = 0;
    if (i === 0) scores.fill(0);
    setBall(...hole().tee);
    faceCup();
    if (animate) {
      change = { from, t: 0 };
      state = "change";
      levels[i].group.visible = true;
    } else {
      levels.forEach((l, k) => { l.group.visible = k === i; l.group.position.y = k === i ? 0 : DOWN; });
      state = "ready";
    }
    report();
  }

  function report(message) {
    const total = scores.reduce((a, b) => a + b, 0), par = HOLES.reduce((a, h) => a + h.par, 0);
    const end = state === "done" && index === HOLES.length - 1;
    onChange({
      hole: `Hole ${index + 1} of ${HOLES.length}: ${hole().name}, par ${hole().par}`,
      score: `Strokes ${scores[index]}` + (index ? `, round ${total}` : ""),
      next: index === HOLES.length - 1 ? "Play again" : "Next hole",
      message: message || (state === "ready" ? "Pull down for power, sideways to aim, then let go." : ""),
      finished: end ? `Round finished in ${total} strokes. Par is ${par}.` : "",
    });
  }

  function hit() {
    if (power < 0.04 || state !== "ready") return;
    const n = normalAt(hole(), pos.x, pos.z);
    const dir = new THREE.Vector3(Math.sin(angle), 0, -Math.cos(angle)).projectOnPlane(n).normalize();
    vel.copy(dir).multiplyScalar(power * MAX_SPEED);
    last.copy(pos);
    heading = angle;
    scores[index]++;
    state = "rolling";
    report(" ");
  }

  function out() {
    scores[index]++;
    state = "out";
    timer = 1.1;
    report("Out. One extra stroke.");
  }

  function limit() {
    if (scores[index] < GIVE_UP) return false;
    scores[index] = GIVE_UP;
    state = "done";
    report(`${GIVE_UP} strokes is the limit on a hole.`);
    return true;
  }

  function called() {
    const s = scores[index], d = s - hole().par;
    if (s === 1) return "Hole in one.";
    return d < 0 ? `${-d} under par.` : d === 0 ? "Par." : `${d} over par.`;
  }

  function hitRails() {
    for (const [x1, z1, x2, z2] of hole().rails) {
      const dx = x2 - x1, dz = z2 - z1;
      const t = Math.max(0, Math.min(1, ((pos.x - x1) * dx + (pos.z - z1) * dz) / (dx * dx + dz * dz)));
      const cx = x1 + dx * t, cz = z1 + dz * t;
      let nx = pos.x - cx, nz = pos.z - cz;
      const d = Math.hypot(nx, nz), reach = R + 0.05;
      if (d >= reach || d < 1e-6) continue;
      const top = groundNear(hole(), cx, cz) + RAIL;
      if (pos.y - R * 0.6 > top) continue;            // high enough to clear it
      nx /= d; nz /= d;
      pos.x = cx + nx * reach;
      pos.z = cz + nz * reach;
      const into = vel.x * nx + vel.z * nz;
      if (into < 0) { vel.x -= 1.68 * into * nx; vel.z -= 1.68 * into * nz; }
    }
  }

  const n = new THREE.Vector3(), tan = new THREE.Vector3();
  function step(dt) {
    vel.y -= GRAVITY * dt;
    const px = pos.x, pz = pos.z;
    pos.addScaledVector(vel, dt);
    hitRails();
    const h = ground(pos.x, pos.z);
    grounded = false;
    if (h !== null) {
      const floor = h + R;
      if (pos.y < floor) {
        if (floor - pos.y > 0.06) {                   // ran into the side of a step
          pos.x = px; pos.z = pz;
          vel.x *= -0.4; vel.z *= -0.4;
        } else {
          pos.y = floor;
          n.copy(normalAt(hole(), pos.x, pos.z));
          const vn = vel.dot(n);
          if (vn < 0) vel.addScaledVector(n, -(1 + (vn < -0.7 ? 0.32 : 0)) * vn);
          grounded = true;
        }
      } else if (pos.y - floor < 0.002) grounded = true;
      if (grounded) {
        const v = vel.length();
        vel.multiplyScalar(v > 0 ? Math.max(0, v - DRAG * dt) / v : 0);
      }
      const [cx, cz] = hole().cup, d = Math.hypot(pos.x - cx, pos.z - cz), v = vel.length();
      if (d < CUP && pos.y - floor < 0.03) {
        if (v < 1.75) {
          state = "sink";
          timer = 0;
          report(called());
          return;
        }
        // Too fast: the edge of the cup knocks it off line.
        tan.set(cx - pos.x, 0, cz - pos.z).normalize();
        vel.addScaledVector(tan, dt * 6);
        vel.multiplyScalar(1 - dt * 3);
      }
    } else if (pos.y < R) {                           // off the green and onto the office floor
      pos.y = R;
      if (vel.y < 0) vel.y *= -0.45;
      vel.x *= 1 - dt * 2;
      vel.z *= 1 - dt * 2;
      out();
    }
  }

  // Dropping through the gap also counts, before it reaches the floor.
  const fell = () => state === "rolling" && ground(pos.x, pos.z) === null && pos.y < 0.06;

  const axis = new THREE.Vector3(), q = new THREE.Quaternion();
  function spin(dt) {
    axis.set(vel.z, 0, -vel.x);
    const v = axis.length();
    if (v > 0.01) theBall.quaternion.premultiply(q.setFromAxisAngle(axis.normalize(), (v * dt) / R));
  }

  load(0);

  return {
    group: g,
    start: () => report(),
    next: () => {
      if (state === "change" || state === "sink") return;
      if (state !== "done") scores[index] = GIVE_UP;      // leaving a hole early costs the limit
      load((index + 1) % HOLES.length, true);
    },

    update(dt, active) {
      if (!active && state !== "rolling" && state !== "change") { dots.forEach((d) => (d.visible = false)); return false; }
      time += dt;
      let busy = false;

      if (state === "change") {
        change.t += dt;
        const old = levels[change.from].group, now = levels[index].group;
        const a = Math.min(1, change.t / 0.9), b = Math.max(0, Math.min(1, (change.t - 0.75) / 1.1));
        if (change.from !== index) old.position.y = DOWN * a * a * a;
        // The new green comes up, goes a touch too far and settles.
        const back = 1 + 2.2 * Math.pow(b - 1, 3) + 1.2 * Math.pow(b - 1, 2);
        now.position.y = change.from === index ? DOWN * Math.sin(Math.PI * Math.min(1, change.t / 1.85)) : DOWN * (1 - back);
        theBall.visible = change.from === index || b > 0;
        theBall.position.set(pos.x, pos.y + now.position.y, pos.z);
        dots.forEach((d) => (d.visible = false));
        if (change.t > 1.9) {
          if (change.from !== index) old.visible = false;
          now.position.y = 0;
          state = "ready";
          report();
        }
        return true;
      }

      if (charging) power = Math.min(1, power + dt * 0.7);

      if (state === "rolling" || state === "out") {
        busy = true;
        const steps = Math.max(1, Math.ceil(dt / 0.004));
        for (let i = 0; i < steps && (state === "rolling" || state === "out"); i++) {
          if (state === "rolling") step(dt / steps);
          else {                                       // rolling about on the office floor
            vel.y -= GRAVITY * (dt / steps);
            pos.addScaledVector(vel, dt / steps);
            if (pos.y < R) { pos.y = R; vel.y *= -0.4; vel.x *= 0.99; vel.z *= 0.99; }
            pos.x = Math.max(-4, Math.min(1.9, pos.x));
            pos.z = Math.max(-4.9, Math.min(4.9, pos.z));
          }
          if (fell()) out();
        }
        spin(dt);
        const flat = Math.hypot(vel.x, vel.z);
        if (flat > 0.25) {
          const want = Math.atan2(vel.x, -vel.z);
          heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 2);
        }
        if (state === "rolling" && grounded && vel.length() < 0.035) {
          const nn = normalAt(hole(), pos.x, pos.z);
          if (GRAVITY * Math.hypot(nn.x, nn.z) < DRAG * 1.15) {
            vel.set(0, 0, 0);
            state = "ready";
            faceCup();
            if (!limit()) report();
          }
        }
        if (state === "out") {
          timer -= dt;
          theBall.scale.setScalar(Math.max(0.01, Math.min(1, timer * 2.5)));
          if (timer <= 0) {
            const x = last.x, z = last.z;
            setBall(x, z);
            faceCup();
            state = "ready";
            rippleT = 0;
            if (!limit()) report();
          }
        }
      }
      theBall.position.copy(pos);

      if (state === "sink") {
        timer += dt;
        busy = true;
        const [cx, cz] = hole().cup;
        const k = Math.min(1, timer / 0.16);
        pos.x += (cx - pos.x) * k;
        pos.z += (cz - pos.z) * k;
        theBall.position.set(pos.x, pos.y - Math.max(0, timer - 0.08) * 0.6, pos.z);
        // The flag jumps
        levels[index].flag.position.y = hole().height(cx, cz) + Math.max(0, Math.sin(Math.min(1, timer / 0.5) * Math.PI)) * 0.12;
        if (timer > 0.55) {
          theBall.visible = false;
          rippleT = 0;
          state = "done";
          pos.set(cx, hole().height(cx, cz) + R, cz);
          report(called());
        }
      }

      // Flag cloth, and the ring that marks a drop or a holed ball
      const cloth = levels[index].cloth.geometry.attributes.position;
      for (let i = 0; i < cloth.count; i++) {
        const u = cloth.getX(i) + 0.13;
        cloth.setZ(i, Math.sin(time * 5 - u * 22) * u * 0.11);
      }
      cloth.needsUpdate = true;
      rippleT = Math.min(1, rippleT + dt * 1.6);
      ringMat.opacity = (1 - rippleT) * 0.9;
      ripple.position.set(pos.x, pos.y - R + 0.012, pos.z);
      ripple.scale.setScalar(0.05 + rippleT * 0.3);

      const show = active && state === "ready";
      dotMat.color.setHSL(0.11 - power * 0.1, 0.8, 0.62);
      const reach = 0.5 + power * 2.2;
      dots.forEach((d, i) => {
        const t = (0.09 + ((i + (time * 1.6) % 1) / dots.length) * reach);
        const x = pos.x + Math.sin(angle) * t, z = pos.z - Math.cos(angle) * t, h = ground(x, z);
        d.visible = show && h !== null;
        if (d.visible) d.position.set(x, h + 0.02, z);
      });
      return busy;
    },

    // Where the camera stands: behind the ball, looking along the shot.
    view(tall) {
      const a = state === "ready" ? angle : heading;
      const back = tall ? 2.4 : 1.75, up = (tall ? 1.75 : 1.2) + Math.max(0, pos.y - 0.14);
      if (state === "change") {
        return { at: new THREE.Vector3(0.9, 2.0, 3.2), look: new THREE.Vector3(GREEN.x, 0.1, -0.2) };
      }
      const look = new THREE.Vector3(GREEN.x + pos.x + Math.sin(a) * 2.1, Math.max(0, pos.y - 0.1), GREEN.z + pos.z - Math.cos(a) * 2.1);
      const at = new THREE.Vector3(GREEN.x + pos.x - Math.sin(a) * back, up, GREEN.z + pos.z + Math.cos(a) * back);
      at.z = Math.max(-4.7, Math.min(at.z, 4.72));
      at.x = Math.max(2.45, Math.min(5.8, at.x));
      return { at, look };
    },

    down(x, y) { if (state === "ready") aiming = { x, y, from: angle }; },
    move(x, y) {
      if (!aiming) return;
      power = Math.max(0, Math.min(1, (y - aiming.y) / (innerHeight * 0.34)));
      angle = aiming.from - ((x - aiming.x) / innerWidth) * 1.6;
    },
    up() { if (aiming) { hit(); aiming = null; power = 0; } },
    cancel() { aiming = null; charging = false; power = 0; },
    key(code, down) {
      if (code === "Space") {
        if (down && state === "ready") charging = true;
        if (!down && charging) { hit(); charging = false; power = 0; }
        return true;
      }
      if (down && (code === "ArrowLeft" || code === "ArrowRight") && state === "ready") {
        angle += code === "ArrowLeft" ? -0.03 : 0.03;
        return true;
      }
      return false;
    },
    // For checking by hand in the console
    state: () => ({ index, state, x: +pos.x.toFixed(2), y: +pos.y.toFixed(3), z: +pos.z.toFixed(2), strokes: scores[index], angle, v: +vel.length().toFixed(2) }),
    shoot(a, p) { angle = a; power = p; hit(); power = 0; },
    load,
  };
}
