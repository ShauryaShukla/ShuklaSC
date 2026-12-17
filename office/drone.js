/* The drone on the workbench. Fly it around the office, or out of the window to the course. */

import * as THREE from "three";
import { M, put, rbox, cyl, ball, rod, group } from "./kit.js";
import { ROOM, WINDOW, solids } from "./room.js";
import { GATES, GATE_R, groundAt, trees, blocks } from "./outside.js";

export const HOME = new THREE.Vector3(-5.38, 0.95, -1.2);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

export function buildDrone(scene, { onCourse }) {
  const d = group(scene, HOME.x, HOME.y, HOME.z);
  const body = group(d, 0, 0.1, 0);
  rbox(body, 0.15, 0.05, 0.22, M.paper, 0, 0, 0, 0.02);
  rbox(body, 0.1, 0.035, 0.15, M.moss, 0, 0.035, 0, 0.015);
  const gimbal = group(body, 0, -0.03, -0.11);
  rbox(gimbal, 0.06, 0.045, 0.05, M.ink, 0, 0, 0, 0.012);
  cyl(gimbal, 0.016, 0.016, 0.02, M.steel, 0, 0, -0.028, 20).rotation.x = Math.PI / 2;
  cyl(body, 0.045, 0.045, 0.03, M.ink, 0, 0.067, 0.02, 32);
  const scanner = group(body, 0, 0.088, 0.02);
  cyl(scanner, 0.038, 0.038, 0.012, M.brass, 0, 0, 0, 32);
  rbox(scanner, 0.012, 0.014, 0.03, M.ink, 0, 0.004, -0.03, 0.003);
  const lights = [-1, 1].map((s) => ball(body, 0.011, new THREE.MeshBasicMaterial({ color: s < 0 ? "#ff6a4d" : "#9fe08a", toneMapped: false }), s * 0.076, 0.005, 0.1, { cast: false }));

  const props = [];
  const blur = new THREE.MeshBasicMaterial({ color: "#efe6d2", transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * 0.2, z = sz * 0.2;
    rod(body, [sx * 0.05, 0, sz * 0.07], [x, 0.015, z], 0.013, M.ink);
    cyl(body, 0.024, 0.027, 0.045, M.steel, x, 0.03, z, 20);
    rod(body, [x, 0.01, z], [x * 1.03, -0.085, z * 1.03], 0.007, M.ink);
    ball(body, 0.012, M.red, x * 1.03, -0.088, z * 1.03);
    const prop = group(body, x, 0.058, z);
    for (const s of [-1, 1]) rbox(prop, 0.12, 0.004, 0.022, M.ink, s * 0.065, 0, 0, 0.002).rotation.x = s * 0.2;
    prop.rotation.y = sx + sz * 0.6;
    put(body, new THREE.CircleGeometry(0.128, 32), blur, x, 0.06, z, { cast: false, receive: false }).rotation.x = -Math.PI / 2;
    props.push({ prop, dir: sx * sz });
  }

  // A soft shadow under it when it is out on the hills, and an arrow to the next gate
  const shade = put(scene, new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: "#1a150f", transparent: true, opacity: 0.35, depthWrite: false }), 0, 0, 0, { cast: false, receive: false });
  shade.rotation.x = -Math.PI / 2;
  shade.visible = false;
  const arrow = group(scene);
  const arrowMat = new THREE.MeshBasicMaterial({ color: "#f2b866", toneMapped: false, fog: false });
  put(arrow, new THREE.ConeGeometry(0.1, 0.28, 4), arrowMat, 0, 0, 0.12, { cast: false }).rotation.x = Math.PI / 2;
  arrow.visible = false;

  const vel = V(0, 0, 0);
  let yaw = Math.PI / 2, spin = 0, state = "home", script = null, time = 0, turn = 0, speed = 0;
  let next = -1, clock = 0, best = null, message = "";
  try { best = Number(localStorage.getItem("officeCourseBest")) || null; } catch (e) {}
  d.rotation.y = yaw;

  const outside = () => d.position.z < -ROOM.z - 0.15 || Math.abs(d.position.x) > ROOM.x + 0.3 || d.position.z > ROOM.z + 0.3;

  function blocked(x, y, z) {
    const r = 0.26;
    const inX = Math.abs(x) < ROOM.x + 0.5, inZ = Math.abs(z) < ROOM.z + 0.5;
    if (Math.abs(x) < ROOM.x - r && z < ROOM.z - r && z > -ROOM.z + r) {
      if (y < 0.12 || y > ROOM.h - 0.6) return true;
      return solids.some(([x0, x1, z0, z1, h]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r && y < h + 0.04);
    }
    // The open middle window
    if (z <= -ROOM.z + r && z > -ROOM.z - 0.5 && Math.abs(x) < WINDOW.w / 3 - 0.2 && y > WINDOW.b + 0.1 && y < WINDOW.t - 0.2) return false;
    if (blocks(x, y, z) || (inX && inZ && y < 3.6)) return true;
    if (y < groundAt(x, z) + 0.25 || y > 60 || Math.hypot(x, z + 36) > 76) return true;
    return trees.some((t) => y < t.top && Math.hypot(x - t.x, z - t.z) < t.r * Math.max(0.25, Math.min(1, (t.top - y) / 3)) + 0.2);
  }

  function say(text) {
    message = text;
    onCourse({ running: next > 0, next, total: GATES.length, clock, best, message, outside: outside() });
  }

  // Scripted flights: a list of [seconds, point, yaw]
  function fly(points, then) {
    const curve = new THREE.CatmullRomCurve3([d.position.clone(), ...points.map((p) => p.at)], false, "centripetal");
    script = { curve, t: 0, seconds: points.reduce((a, p) => a + p.s, 0), from: yaw, to: points[points.length - 1].yaw ?? yaw, then };
    vel.set(0, 0, 0);
  }

  return {
    group: d,
    takeOff() {
      state = "spin";
      time = 0;
      next = -1;
    },
    land() {
      if (state === "home") return;
      next = -1;
      arrow.visible = false;
      if (outside() || d.position.y > ROOM.h) d.position.set(0, 1.85, -4.3);
      state = "script";
      fly([{ at: V(HOME.x + 0.9, 1.65, HOME.z + 0.2), s: 1.1 }, { at: V(HOME.x, 1.35, HOME.z), s: 0.6 }, { at: HOME.clone(), s: 0.7, yaw: Math.PI / 2 }], () => {
        state = "home";
        body.rotation.set(0, 0, 0);
      });
    },
    // Out through the window to the first gate
    goOutside() {
      if (state !== "fly") return;
      state = "script";
      next = 0;
      const pts = outside() ? [{ at: V(0, GATES[0].y + 1, GATES[0].z + 9), s: 2, yaw: 0 }]
        : [{ at: V(-2.2, 1.9, -1.2), s: 0.9 }, { at: V(0, 1.9, -3.4), s: 0.9 }, { at: V(0, 1.85, -5.6), s: 0.8 }, { at: V(0, GATES[0].y, GATES[0].z + 4.5), s: 1.1, yaw: 0 }];
      fly(pts, () => { state = "fly"; say("Fly through gate 1 to start the clock."); });
      say("");
    },
    goInside() {
      if (state !== "fly") return;
      next = -1;
      arrow.visible = false;
      d.position.set(0, 2, -8);
      yaw = Math.PI;
      state = "script";
      fly([{ at: V(0, 1.85, -5.2), s: 0.9 }, { at: V(0, 1.85, -3.6), s: 0.6 }, { at: V(-1.8, 1.7, -0.2), s: 0.9, yaw: Math.PI }], () => { state = "fly"; say(""); });
    },
    // input: forward, side, up and turn, each -1 to 1
    update(dt, input, still) {
      time += dt;
      const on = state !== "home";
      spin += ((on ? 1 : 0) - spin) * Math.min(1, dt * (on ? 2.6 : 1.8));
      blur.opacity = still ? 0 : Math.min(0.24, spin * spin * 0.26);
      lights.forEach((l, i) => (l.visible = !on || Math.sin(time * 7 + i * 3) > -0.4));
      if (!on && spin < 0.01) { shade.visible = arrow.visible = false; return false; }
      if (!still) props.forEach(({ prop, dir }) => (prop.rotation.y += dir * spin * dt * 46));
      scanner.rotation.y += dt * spin * 3;

      if (state === "spin" && time > 0.9) {
        state = "script";
        fly([{ at: V(HOME.x, 1.4, HOME.z), s: 0.8 }, { at: V(HOME.x + 0.9, 1.55, HOME.z), s: 0.9, yaw: -Math.PI / 2 }], () => { state = "fly"; say(""); });
      }

      const before = d.position.clone();
      if (state === "script") {
        script.t += dt;
        const k = Math.min(1, script.t / script.seconds), e = ease(k);
        d.position.copy(script.curve.getPoint(e));
        const swing = Math.atan2(Math.sin(script.to - script.from), Math.cos(script.to - script.from));
        yaw = script.from + swing * ease(Math.min(1, k * 1.3));
        vel.copy(d.position).sub(before).divideScalar(Math.max(dt, 0.001));
        if (k === 1) { const then = script.then; script = null; vel.set(0, 0, 0); then(); }
      } else if (state === "fly") {
        const free = outside();
        turn += (input.turn - turn) * Math.min(1, dt * 8);
        yaw -= turn * (free ? 1.7 : 1.9) * dt;
        const top = free ? 13 : 2.4;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const l = Math.max(1, Math.hypot(input.forward, input.side));
        const want = V((fx * input.forward - fz * input.side) / l, input.up * (free ? 0.5 : 0.75), (fz * input.forward + fx * input.side) / l).multiplyScalar(top);
        vel.lerp(want, 1 - Math.exp(-dt * (free ? 1.5 : 3)));
        for (const axis of ["x", "y", "z"]) {
          const p = d.position.clone();
          p[axis] += vel[axis] * dt;
          if (blocked(p.x, p.y, p.z)) vel[axis] *= -0.3;
          else d.position[axis] = p[axis];
        }
        // Follow the ground up rather than stopping dead against a slope
        if (free) d.position.y = Math.max(d.position.y, groundAt(d.position.x, d.position.z) + 0.3);

        if (next >= 0) {
          if (next > 0) clock += dt;
          const g = GATES[next];
          const ux = Math.sin(g.yaw), uz = Math.cos(g.yaw);
          const side = (p) => (p.x - g.x) * ux + (p.z - g.z) * uz;
          const off = Math.hypot((d.position.x - g.x) * uz - (d.position.z - g.z) * ux, d.position.y - g.y);
          if (side(before) * side(d.position) <= 0 && off < GATE_R && Math.abs(side(d.position)) < 2) {
            const hit = next;
            if (hit === 0) clock = 0;
            next++;
            let text = "";
            if (next === GATES.length) {
              const record = !best || clock < best;
              if (record) { best = clock; try { localStorage.setItem("officeCourseBest", String(best)); } catch (e) {} }
              text = `Finished in ${clock.toFixed(1)} seconds.` + (record ? " That's your best." : "");
              next = -1;
            }
            say(text);
            this.onGate && this.onGate(hit);
          } else if (next > 0) onCourse({ running: true, next, total: GATES.length, clock, best, message, outside: true });
        }
      }

      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const ahead = vel.x * fx + vel.z * fz, right = vel.x * -fz + vel.z * fx;
      speed += (vel.length() - speed) * Math.min(1, dt * 4);
      const lean = outside() ? 0.045 : 0.14;
      const limit = (v) => Math.max(-0.55, Math.min(0.55, v));
      d.rotation.y = yaw;
      const k = Math.min(1, dt * 7);
      body.rotation.x += (limit(-ahead * lean) - body.rotation.x) * k;
      body.rotation.z += (limit(-right * lean - turn * 0.16) - body.rotation.z) * k;
      gimbal.rotation.x = -body.rotation.x;
      body.position.y = 0.1 + (state === "fly" && !still ? Math.sin(time * 2.4) * 0.018 : 0);

      const free = outside();
      shade.visible = free && on;
      if (free) {
        const gy = groundAt(d.position.x, d.position.z);
        shade.position.set(d.position.x, gy + 0.06, d.position.z);
        shade.material.opacity = 0.35 * Math.max(0, 1 - (d.position.y - gy) / 14);
      }
      arrow.visible = state === "fly" && next >= 0 && free;
      if (arrow.visible) {
        arrow.position.set(d.position.x, d.position.y + 0.85, d.position.z);
        arrow.lookAt(GATES[next].x, GATES[next].y, GATES[next].z);
      }
      return true;
    },
    view(tall) {
      const free = outside();
      const back = (free ? 3.4 : 1.5) * (tall ? 1.25 : 1) + (free ? speed * 0.06 : 0);
      const at = V(d.position.x + Math.sin(yaw) * back, d.position.y + (free ? 1.05 : 0.55), d.position.z + Math.cos(yaw) * back);
      if (!free) {
        at.x = Math.max(-ROOM.x + 0.25, Math.min(ROOM.x - 0.25, at.x));
        at.z = Math.max(-ROOM.z + 0.25, Math.min(ROOM.z - 0.25, at.z));
        at.y = Math.min(at.y, ROOM.h - 0.2);
      } else {
        // Don't look through the office wall on the way out
        if (Math.abs(at.x) < 20 && at.y < 18 && at.y > -30 && at.z > -6.2) at.z = -6.2;
        at.y = Math.max(at.y, groundAt(at.x, at.z) + 0.5);
      }
      return { at, look: V(d.position.x - Math.sin(yaw) * 1.2, d.position.y + (free ? 0.35 : 0.1), d.position.z - Math.cos(yaw) * 1.2) };
    },
    fovKick: () => (outside() ? Math.min(14, speed * 1.1) : 0),
    next: () => (outside() || next >= 0 ? next : -1),
    outside,
    state: () => ({ state, next, clock: +clock.toFixed(2), outside: outside(), x: +d.position.x.toFixed(2), y: +d.position.y.toFixed(2), z: +d.position.z.toFixed(2), yaw }),
    // For checking by hand in the console
    place(x, y, z, a) { d.position.set(x, y, z); yaw = a; vel.set(0, 0, 0); },
    blocked,
  };
}
