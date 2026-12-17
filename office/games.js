/* Two more things to play with in the office: a claw machine in the back corner and a
   chess table. Sizes are in meters. */

import * as THREE from "three";
import { M, mat, drawn, seeded, put, box, rbox, cyl, ball, turned, group } from "./kit.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Claw machine ----------

export const CLAW_AT = { x: -3.55, z: -4.45 };

export function buildClaw(scene) {
  const g = group(scene, CLAW_AT.x, 0, CLAW_AT.z);
  const body = mat("#55663a", { roughness: 0.5, metalness: 0.15 }), trim = mat("#efe6d2", { roughness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: "#dfe9e4", transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1, depthWrite: false });
  // Cabinet: base, glass case, a lit header
  rbox(g, 0.86, 0.8, 0.8, body, 0, 0.4, 0, 0.03);
  box(g, 0.88, 0.04, 0.82, trim, 0, 0.8, 0);
  for (const [x, z] of [[-0.42, -0.38], [0.42, -0.38], [-0.42, 0.38], [0.42, 0.38]]) box(g, 0.035, 0.95, 0.035, trim, x, 1.28, z);
  for (const [w, d, x, z] of [[0.82, 0.01, 0, 0.385], [0.82, 0.01, 0, -0.385], [0.01, 0.75, 0.415, 0], [0.01, 0.75, -0.415, 0]]) put(g, new THREE.BoxGeometry(w, 0.92, d), glass, x, 1.28, z, { cast: false, receive: false });
  rbox(g, 0.88, 0.26, 0.82, body, 0, 1.88, 0, 0.03);
  const sign = drawn(512, 128, (c, w, h) => {
    c.fillStyle = "#2a2018"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#f2b866"; c.font = "700 74px 'Familjen Grotesk', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("MECH CLAW", w / 2, h / 2 + 4);
  });
  put(g, new THREE.PlaneGeometry(0.7, 0.17), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }), 0, 1.88, 0.412, { cast: false });
  const bulbs = new THREE.MeshBasicMaterial({ color: "#ffd9a0", toneMapped: false });
  for (let i = 0; i < 9; i++) ball(g, 0.012, bulbs, -0.36 + i * 0.09, 2.0, 0.414, { cast: false });
  // Control panel, the chute and its flap
  const panel = rbox(g, 0.86, 0.08, 0.16, trim, 0, 0.84, 0.44, 0.02);
  panel.rotation.x = 0.3;
  cyl(g, 0.012, 0.012, 0.07, M.ink, 0.1, 0.9, 0.45);
  ball(g, 0.024, M.red, 0.1, 0.94, 0.45);
  cyl(g, 0.032, 0.032, 0.02, M.red, -0.14, 0.885, 0.46);
  box(g, 0.2, 0.16, 0.01, M.ink, -0.3, 0.9, 0.13);                       // chute walls inside the case
  box(g, 0.01, 0.16, 0.25, M.ink, -0.2, 0.9, 0.26);
  rbox(g, 0.2, 0.16, 0.02, M.ink, -0.28, 0.32, 0.405, 0.01);            // prize door
  // Prizes: little balls, capsules and tiny mechs, heaped on the floor of the case
  const rnd = seeded(23), prizes = [];
  const colors = ["#a63a2a", "#efe6d2", "#55663a", "#f2b866", "#3e8c86", "#8a5a9a"];
  for (let i = 0; i < 16; i++) {
    const x = -0.05 + rnd() * 0.4 - 0.18 + 0.12, z = -0.3 + rnd() * 0.5, m = mat(colors[i % colors.length], { roughness: 0.6 });
    const p = new THREE.Group();
    if (i % 4 === 0) {                     // a tiny mech toy
      rbox(p, 0.05, 0.05, 0.035, m, 0, 0.045, 0, 0.01);
      rbox(p, 0.03, 0.025, 0.03, M.cream, 0, 0.085, 0, 0.008);
      for (const s of [-1, 1]) box(p, 0.015, 0.03, 0.02, M.ink, s * 0.015, 0.012, 0);
    } else if (i % 4 === 1) put(p, new THREE.CapsuleGeometry(0.025, 0.03, 4, 10), m, 0, 0.05, 0).rotation.z = Math.PI / 2;
    else ball(p, 0.034, m, 0, 0.034, 0);
    p.position.set(Math.max(-0.08, Math.min(0.34, x)), 0.82 + (i % 3) * 0.02, z);
    p.rotation.y = rnd() * 6;
    p.userData.home = p.position.clone();
    g.add(p);
    prizes.push(p);
  }
  // The claw: a carriage on the gantry, a cable, three fingers
  box(g, 0.8, 0.02, 0.03, M.steel, 0, 1.7, -0.3);
  box(g, 0.8, 0.02, 0.03, M.steel, 0, 1.7, 0.3);
  const cart = group(g, 0.1, 1.68, 0);
  const bar = box(cart, 0.03, 0.02, 0.62, M.steel, 0, 0.02, 0);
  bar.userData.bar = true;
  rbox(cart, 0.07, 0.04, 0.07, M.ink, 0, 0, 0, 0.01);
  const cable = cyl(cart, 0.003, 0.003, 1, M.ink, 0, -0.5, 0, 6);
  const head = group(cart, 0, -0.1, 0);
  cyl(head, 0.03, 0.035, 0.04, M.brass, 0, 0, 0, 16);
  const fingers = [0, 1, 2].map((k) => {
    const f = group(head, 0, -0.02, 0, (k / 3) * Math.PI * 2);
    const r = box(f, 0.008, 0.07, 0.008, M.steel, 0, -0.035, 0.025);
    r.rotation.x = 0.0;
    box(f, 0.008, 0.008, 0.02, M.steel, 0, -0.07, 0.02);
    return f;
  });

  // A spot of light on the prizes, right under the claw, so you can line it up
  const aim = put(g, new THREE.CircleGeometry(0.03, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#f2b866", transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }), 0, 0.875, 0, { cast: false, receive: false });

  // The game
  const s = { x: 0.1, z: 0, drop: 0, open: 1, phase: "idle", t: 0, held: null, won: 0, falling: null, message: "", miss: 0 };
  const CHUTE = { x: -0.3, z: 0.26 };
  const clamp = () => { s.x = Math.max(-0.3, Math.min(0.32, s.x)); s.z = Math.max(-0.28, Math.min(0.26, s.z)); };
  function grabTarget() {
    let best = null, d = 0.085;
    for (const p of prizes) {
      if (p === s.falling) continue;
      const e = Math.hypot(p.position.x - s.x, p.position.z - s.z);
      if (e < d) { d = e; best = p; }
    }
    return best;
  }

  return {
    group: g,
    state: () => ({ phase: s.phase, won: s.won, message: s.message }),
    view: (tall) => ({ at: V(CLAW_AT.x + 0.05, 1.75, CLAW_AT.z + (tall ? 2.3 : 1.65)), look: V(CLAW_AT.x, 1.25, CLAW_AT.z) }),
    // Move the claw (only while it is waiting at the top)
    nudge(dx, dz) { if (s.phase !== "idle") return; s.x += dx; s.z += dz; clamp(); },
    place(x, z) { s.x = x; s.z = z; clamp(); },
    prizes,
    drop() { if (s.phase === "idle") { s.phase = "down"; s.message = ""; } },
    update(dt, still) {
      const sp = still ? 10 : 1;
      let busy = s.phase !== "idle" || !!s.falling;
      if (s.phase === "down") { s.drop = Math.min(0.72, s.drop + dt * 0.5 * sp); if (s.drop >= 0.72) { s.phase = "close"; s.t = 0; } }
      else if (s.phase === "close") {
        s.open = Math.max(0, s.open - dt * 2.5 * sp);
        if (s.open <= 0) {
          const p = grabTarget();
          // A real claw slips now and then
          if (p && (Math.random() < 0.72 || s.miss >= 2)) { s.held = p; s.miss = 0; } else { s.miss++; if (p) s.message = "It slipped. Try again."; else s.message = "Missed. Line it up over a prize."; }
          s.phase = "up";
        }
      } else if (s.phase === "up") { s.drop = Math.max(0, s.drop - dt * 0.45 * sp); if (s.drop <= 0) s.phase = s.held ? "carry" : "reset"; }
      else if (s.phase === "carry") {
        const k = Math.min(1, dt * 2.2 * sp);
        s.x += (CHUTE.x - s.x) * k; s.z += (CHUTE.z - s.z) * k;
        if (Math.hypot(CHUTE.x - s.x, CHUTE.z - s.z) < 0.01) { s.phase = "release"; }
      } else if (s.phase === "release") {
        s.open = Math.min(1, s.open + dt * 2.5 * sp);
        if (s.open > 0.5 && s.held) { s.falling = s.held; s.held = null; s.falling.userData.v = 0; }
        if (s.open >= 1) s.phase = "idle";
      } else if (s.phase === "reset") { s.open = Math.min(1, s.open + dt * 2.5 * sp); if (s.open >= 1) s.phase = "idle"; }
      // Where the claw is
      cart.position.set(s.x, 1.68, 0);
      head.position.set(0, -0.1 - s.drop, s.z);
      cable.scale.y = 0.1 + s.drop;
      cable.position.set(0, -(0.1 + s.drop) / 2, s.z);
      fingers.forEach((f) => (f.rotation.x = -0.15 + s.open * 0.55));
      aim.position.set(s.x, 0.875, s.z);
      aim.visible = s.phase === "idle";
      if (s.held) s.held.position.set(s.x, 1.68 - 0.1 - s.drop - 0.12, s.z);
      // A won prize falls down the chute and comes out of the door, then goes back in the heap
      if (s.falling) {
        const p = s.falling;
        p.userData.v += dt * 9.8;
        p.position.y -= p.userData.v * dt;
        if (p.position.y < 0.3) {
          s.won++;
          s.message = `You won a prize! That's ${s.won}.`;
          p.position.copy(p.userData.home);
          s.falling = null;
        }
      }
      return busy;
    },
  };
}

// ---------- Chess ----------

export const CHESS_AT = { x: -2.4, z: 0.9 };
const SQ = 0.052, TOP = 0.752;
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

export function buildChess(scene) {
  const g = group(scene, CHESS_AT.x, 0, CHESS_AT.z);
  // A small round table on one foot
  turned(g, [[0, 0], [0.2, 0], [0.22, 0.03], [0.06, 0.06], [0.04, 0.68], [0.06, 0.7], [0, 0.7]], M.walnut, 0, 0, 0);
  cyl(g, 0.36, 0.36, 0.035, M.walnut, 0, 0.71, 0, 40);
  const boardTex = drawn(512, 512, (c, w, h) => {
    const rnd = seeded(3);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      c.fillStyle = (x + y) % 2 ? "#6d472b" : "#dcc49a";
      c.fillRect(x * 64, y * 64, 64, 64);
      for (let i = 0; i < 22; i++) { c.strokeStyle = (x + y) % 2 ? "rgba(30,15,5,.25)" : "rgba(120,80,40,.18)"; c.beginPath(); const yy = y * 64 + rnd() * 64; c.moveTo(x * 64, yy); c.lineTo(x * 64 + 64, yy + (rnd() - 0.5) * 6); c.stroke(); }
    }
  });
  rbox(g, SQ * 8 + 0.04, 0.02, SQ * 8 + 0.04, M.walnut, 0, TOP - 0.01, 0, 0.006);
  put(g, new THREE.PlaneGeometry(SQ * 8, SQ * 8).rotateX(-Math.PI / 2), mat("#fff", { map: boardTex, roughness: 0.4 }), 0, TOP + 0.0006, 0);

  // Pieces: turned on a lathe, cream for you, dark for the computer
  const white = mat("#efe3c6", { roughness: 0.35 }), black = mat("#2e2219", { roughness: 0.3 });
  const shape = {
    p: [[0, 0], [0.016, 0], [0.016, 0.004], [0.009, 0.01], [0.006, 0.022], [0.01, 0.027], [0.008, 0.036], [0, 0.04]],
    r: [[0, 0], [0.018, 0], [0.018, 0.005], [0.012, 0.012], [0.011, 0.036], [0.015, 0.038], [0.015, 0.048], [0, 0.048]],
    n: [[0, 0], [0.018, 0], [0.018, 0.005], [0.01, 0.014], [0.008, 0.03], [0, 0.03]],
    b: [[0, 0], [0.017, 0], [0.017, 0.005], [0.009, 0.014], [0.007, 0.04], [0.011, 0.05], [0.006, 0.062], [0, 0.066]],
    q: [[0, 0], [0.019, 0], [0.019, 0.005], [0.01, 0.016], [0.008, 0.048], [0.014, 0.058], [0.012, 0.068], [0.005, 0.072], [0, 0.075]],
    k: [[0, 0], [0.02, 0], [0.02, 0.005], [0.011, 0.016], [0.009, 0.052], [0.014, 0.06], [0.012, 0.07], [0, 0.072]],
  };
  const geo = Object.fromEntries(Object.entries(shape).map(([k, pts]) => [k, new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 18)]));
  const head = new THREE.BoxGeometry(0.012, 0.024, 0.026), cross = new THREE.BoxGeometry(0.006, 0.02, 0.006);
  const at = (c, r) => V((c - 3.5) * SQ, TOP, (3.5 - r) * SQ);   // row 0 is white's back row, nearest you

  let board, meshes, turn, selected, marks = [], over, message, moving = null, thinkAt = 0;
  const markMat = new THREE.MeshBasicMaterial({ color: "#f2b866", transparent: true, opacity: 0.8, depthWrite: false });
  const markGeo = new THREE.CircleGeometry(0.009, 16).rotateX(-Math.PI / 2);
  const ring = put(g, new THREE.RingGeometry(0.02, 0.025, 24).rotateX(-Math.PI / 2), markMat, 0, TOP + 0.002, 0, { cast: false, receive: false });
  ring.visible = false;

  function pieceMesh(t, side) {
    const p = new THREE.Group(), m = side === "w" ? white : black;
    put(p, geo[t], m, 0, 0, 0);
    if (t === "n") { const h = put(p, head, m, 0, 0.038, side === "w" ? -0.004 : 0.004); h.rotation.x = side === "w" ? 0.35 : -0.35; }
    if (t === "k") put(p, cross, m, 0, 0.08, 0);
    g.add(p);
    return p;
  }
  function reset() {
    meshes?.forEach((row) => row.forEach((m) => m && m.removeFromParent()));
    const back = "rnbqkbnr";
    board = Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => r === 0 ? { t: back[c], s: "w" } : r === 1 ? { t: "p", s: "w" } : r === 6 ? { t: "p", s: "b" } : r === 7 ? { t: back[c], s: "b" } : null));
    meshes = board.map((row, r) => row.map((q, c) => { if (!q) return null; const m = pieceMesh(q.t, q.s); m.position.copy(at(c, r)); return m; }));
    turn = "w"; selected = null; over = false; message = "Your move. You're cream."; clearMarks(); ring.visible = false;
  }
  function clearMarks() { marks.forEach((m) => m.removeFromParent()); marks = []; }

  // Moves for one piece (simple chess: no castling or en passant, and the king can be taken)
  function movesFrom(b, r, c) {
    const q = b[r][c], out = [];
    if (!q) return out;
    const foe = (rr, cc) => b[rr][cc] && b[rr][cc].s !== q.s, empty = (rr, cc) => !b[rr][cc], on = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8;
    const ray = (dirs, far) => dirs.forEach(([dr, dc]) => { for (let k = 1; k <= (far ? 7 : 1); k++) { const rr = r + dr * k, cc = c + dc * k; if (!on(rr, cc)) break; if (empty(rr, cc)) out.push([rr, cc]); else { if (foe(rr, cc)) out.push([rr, cc]); break; } } });
    const straight = [[1, 0], [-1, 0], [0, 1], [0, -1]], diag = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (q.t === "p") {
      const d = q.s === "w" ? 1 : -1, start = q.s === "w" ? 1 : 6;
      if (on(r + d, c) && empty(r + d, c)) { out.push([r + d, c]); if (r === start && empty(r + 2 * d, c)) out.push([r + 2 * d, c]); }
      for (const dc of [-1, 1]) if (on(r + d, c + dc) && foe(r + d, c + dc)) out.push([r + d, c + dc]);
    } else if (q.t === "n") [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) => { const rr = r + dr, cc = c + dc; if (on(rr, cc) && (empty(rr, cc) || foe(rr, cc))) out.push([rr, cc]); });
    else if (q.t === "b") ray(diag, true);
    else if (q.t === "r") ray(straight, true);
    else if (q.t === "q") ray([...straight, ...diag], true);
    else if (q.t === "k") ray([...straight, ...diag], false);
    return out;
  }
  const allMoves = (b, side) => { const out = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c]?.s === side) movesFrom(b, r, c).forEach(([rr, cc]) => out.push([r, c, rr, cc])); return out; };

  function play(r, c, rr, cc) {
    const q = board[r][c], hit = board[rr][cc];
    if (hit) meshes[rr][cc].removeFromParent();
    board[rr][cc] = q; board[r][c] = null;
    meshes[rr][cc] = meshes[r][c]; meshes[r][c] = null;
    if (q.t === "p" && (rr === 7 || rr === 0)) {        // a pawn that reaches the end becomes a queen
      q.t = "q";
      const m = pieceMesh("q", q.s); m.position.copy(meshes[rr][cc].position); meshes[rr][cc].removeFromParent(); meshes[rr][cc] = m;
    }
    moving = { mesh: meshes[rr][cc], from: meshes[rr][cc].position.clone(), to: at(cc, rr), t: 0 };
    if (hit?.t === "k") { over = true; message = q.s === "w" ? "You took the king. You win!" : "The computer took your king. New game?"; }
    turn = q.s === "w" ? "b" : "w";
    if (!over) message = turn === "w" ? "Your move." : "Thinking...";
  }
  // The computer: take the most valuable thing it safely can, else make a sensible move
  function think() {
    const moves = allMoves(board, "b");
    if (!moves.length) { over = true; message = "The computer has no moves. You win!"; return; }
    let best = null, score = -1e9;
    for (const [r, c, rr, cc] of moves) {
      const q = board[r][c], hit = board[rr][cc];
      const copy = board.map((row) => row.slice());
      copy[rr][cc] = q; copy[r][c] = null;
      const danger = allMoves(copy, "w").some(([, , tr, tc]) => tr === rr && tc === cc) ? VALUE[q.t] : 0;
      const s = (hit ? VALUE[hit.t] * 10 : 0) - danger * 9 + (q.t === "p" ? (6 - rr) * 0.3 : 0) + Math.random() * 1.5 - (q.t === "k" ? 2 : 0);
      if (s > score) { score = s; best = [r, c, rr, cc]; }
    }
    play(...best);
  }
  reset();

  return {
    group: g,
    plane: new THREE.Plane(V(0, 1, 0), -TOP),
    state: () => ({ message, over, turn }),
    reset,
    view: (tall) => ({ at: V(CHESS_AT.x, tall ? 1.45 : 1.22, CHESS_AT.z + (tall ? 0.62 : 0.5)), look: V(CHESS_AT.x, TOP, CHESS_AT.z - 0.02) }),
    // A click on the board, as a point in the world
    click(p) {
      if (over || turn !== "w" || moving) return;
      const c = Math.floor((p.x - CHESS_AT.x) / SQ + 4), r = Math.floor(4 - (p.z - CHESS_AT.z) / SQ);
      if (c < 0 || c > 7 || r < 0 || r > 7) return;
      if (selected && movesFrom(board, ...selected).some(([rr, cc]) => rr === r && cc === c)) {
        play(selected[0], selected[1], r, c);
        selected = null; clearMarks(); ring.visible = false;
        thinkAt = 0.7;
        return;
      }
      clearMarks();
      if (board[r][c]?.s === "w") {
        selected = [r, c];
        ring.visible = true;
        ring.position.copy(at(c, r)).y += 0.002;
        for (const [rr, cc] of movesFrom(board, r, c)) { const m = put(g, markGeo, markMat, 0, 0, 0, { cast: false, receive: false }); m.position.copy(at(cc, rr)).y += 0.003; marks.push(m); }
      } else { selected = null; ring.visible = false; }
    },
    update(dt, still) {
      let busy = false;
      if (moving) {
        moving.t = Math.min(1, moving.t + dt * (still ? 99 : 3.2));
        const k = moving.t * moving.t * (3 - 2 * moving.t);
        moving.mesh.position.lerpVectors(moving.from, moving.to, k);
        moving.mesh.position.y += Math.sin(k * Math.PI) * 0.04;
        if (moving.t >= 1) moving = null;
        busy = true;
      }
      if (!over && turn === "b" && !moving) { thinkAt -= dt; if (thinkAt <= 0) think(); busy = true; }
      return busy;
    },
  };
}
