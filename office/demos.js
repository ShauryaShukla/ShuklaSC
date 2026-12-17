/* The small working drawings beside each project on the computer.
   They show the idea of a project; they are not photos or exact models.
   Each one is drawn on a 480 x 360 canvas, only while it can be seen. */

const INK = "#2a2018", SOFT = "#8d7c60", MOSS = "#55663a", LAMP = "#d98f2f", RED = "#a63a2a", PAPER = "#efe6d2";
const W = 480, H = 360;

const line = (g, pts, color = INK, width = 4) => {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = g.lineCap = "round";
  g.beginPath();
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.stroke();
};
const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ring = (g, x, y, r, color = INK, width = 4) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
const rect = (g, x, y, w, h, fill, stroke = INK) => {
  g.beginPath();
  g.roundRect(x, y, w, h, 8);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 4; g.stroke(); }
};
const text = (g, s, x, y, size = 20, color = INK, align = "center") => {
  g.fillStyle = color;
  g.font = `500 ${size}px 'Familjen Grotesk', sans-serif`;
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillText(s, x, y);
};

// Each demo: hint, and make(), which returns { draw(g, t, dt), move?, down?, up? }
export const demos = {
  hand: {
    hint: "Drag down to pull the tendons",
    make() {
      let pull = 0.15, goal = 0.15, hold = false;
      return {
        down(x, y) { hold = true; goal = Math.max(0, Math.min(1, (y - 60) / 250)); },
        move(x, y) { if (hold) goal = Math.max(0, Math.min(1, (y - 60) / 250)); },
        up() { hold = false; goal = 0.15; },
        draw(g, t, dt) {
          pull += (goal - pull) * Math.min(1, dt * 9);
          rect(g, 140, 232, 180, 110, PAPER);
          rect(g, 372, 60, 44, 250, "#d6c9a9");
          const ky = 70 + pull * 210;
          [0, 1, 2, 3].forEach((i) => {
            const x0 = 164 + i * 44, lens = [[62, 46, 34], [72, 52, 36], [68, 50, 36], [54, 40, 30]][i];
            let x = x0, y = 232, a = -Math.PI / 2 + (i - 1.5) * 0.07;
            const pts = [[x, y]], ten = [[x + 9, 320], [x + 9, y]];
            lens.forEach((l, k) => {
              a += pull * [0.75, 1.15, 0.95][k] * (i < 2 ? 1 : 1);
              x += Math.cos(a) * l;
              y += Math.sin(a) * l;
              pts.push([x, y]);
              ten.push([x - Math.sin(a) * 9, y + Math.cos(a) * 9]);
            });
            line(g, pts, INK, 26);
            line(g, pts, PAPER, 18);
            line(g, ten, RED, 3);
            pts.slice(0, -1).forEach(([px, py]) => dot(g, px, py, 6, LAMP));
          });
          line(g, [[190, 322], [394, 322], [394, ky + 16]], RED, 3);
          rect(g, 366, ky - 14, 56, 32, MOSS);
        },
      };
    },
  },
  drink: {
    hint: "Pick a drink",
    make() {
      const drinks = [["Cola", "#6b4026"], ["Citrus", "#e0a93a"], ["Berry", "#a8345a"]];
      let on = -1, fill = 0, color = null, mixT = 0;
      return {
        down(x, y) { drinks.forEach((d, i) => { if (Math.hypot(x - 90, y - (78 + i * 92)) < 44) { on = i; if (fill >= 1) fill = 0; color = d[1]; mixT = 0; } }); },
        draw(g, t, dt) {
          mixT += dt;
          if (on >= 0) { fill = Math.min(1, fill + dt * 0.45); if (fill === 1) on = -1; }
          drinks.forEach(([n, c], i) => {
            const y = 78 + i * 92;
            dot(g, 90, y, 38, on === i ? c : PAPER);
            ring(g, 90, y, 38);
            text(g, n, 90, y, 19, on === i ? "#fff8e6" : INK);
            const run = on === i;
            line(g, [[128, y], [220, y], [220, 180], [300, 180]], run ? c : SOFT, run ? 9 : 5);
            rect(g, 158, y - 15, 30, 30, run ? LAMP : PAPER);
          });
          rect(g, 270, 40, 170, 290, "#d6c9a9");
          rect(g, 292, 62, 126, 60, on >= 0 ? "#3f5331" : "#4c4436");
          text(g, on >= 0 ? "Pouring" : fill >= 1 ? "Ready" : "Choose", 355, 93, 22, "#f3ead6");
          line(g, [[355, 136], [355, 168]], INK, 14);
          if (on >= 0) line(g, [[355, 170], [355, 300 - fill * 92]], color, 8);
          g.save();
          g.beginPath();
          g.moveTo(314, 200); g.lineTo(396, 200); g.lineTo(386, 308); g.lineTo(324, 308); g.closePath();
          g.save();
          g.clip();
          if (color) {
            g.fillStyle = color;
            const top = 306 - fill * 92;
            g.beginPath();
            g.moveTo(300, 320);
            for (let x = 300; x <= 410; x += 6) g.lineTo(x, top + Math.sin(x * 0.12 + t * 6) * (on >= 0 ? 3.5 : 1));
            g.lineTo(410, 320);
            g.fill();
          }
          g.restore();
          g.strokeStyle = INK;
          g.lineWidth = 4;
          g.stroke();
          g.restore();
        },
      };
    },
  },
  radar: {
    hint: "Move over the wall to scan it",
    make() {
      const parts = [[130, 120, "vent"], [270, 90, "unit"], [380, 150, "box"], [190, 230, "unit"], [340, 250, "vent"]].map(([x, y, k]) => ({ x, y, k, seen: 0 }));
      let mx = 240, my = 160, x = 240, y = 160, manual = 0;
      return {
        move(a, b) { mx = a; my = b; manual = 3; },
        down(a, b) { mx = a; my = b; manual = 3; },
        draw(g, t, dt) {
          manual -= dt;
          if (manual < 0) { mx = 240 + Math.sin(t * 0.7) * 165; my = 170 + Math.sin(t * 1.1) * 80; }
          x += (mx - x) * Math.min(1, dt * 3.5);
          y += (my - y) * Math.min(1, dt * 3.5);
          rect(g, 60, 40, 360, 280, "#d6c9a9");
          for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) rect(g, 84 + i * 84, 62 + j * 86, 56, 56, PAPER, "#c3b48f");
          parts.forEach((p) => {
            const near = Math.hypot(p.x - x, p.y - y) < 66;
            p.seen = Math.max(0, Math.min(1, p.seen + (near ? dt * 3 : -dt * 0.12)));
            if (p.seen < 0.02) return;
            g.globalAlpha = p.seen;
            if (p.k === "unit") { rect(g, p.x - 24, p.y - 18, 48, 36, "#9fae80"); ring(g, p.x, p.y, 11); line(g, [[p.x - 10, p.y], [p.x + 10, p.y]], INK, 3); }
            if (p.k === "vent") { rect(g, p.x - 22, p.y - 18, 44, 36, "#9fae80"); for (let k = -1; k < 2; k++) line(g, [[p.x - 14, p.y + k * 9], [p.x + 14, p.y + k * 9]], INK, 3); }
            if (p.k === "box") { rect(g, p.x - 18, p.y - 22, 36, 44, "#e3b566"); line(g, [[p.x + 4, p.y - 12], [p.x - 6, p.y + 2], [p.x + 4, p.y + 2], [p.x - 4, p.y + 13]], INK, 3); }
            g.globalAlpha = 1;
          });
          for (let i = 0; i < 3; i++) { const k = (t * 0.8 + i / 3) % 1; g.globalAlpha = 1 - k; ring(g, x, y, 12 + k * 56, MOSS, 3); }
          g.globalAlpha = 1;
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { line(g, [[x, y], [x + a * 20, y + b * 14]], INK, 4); ring(g, x + a * 20, y + b * 14, 9, INK, 3); });
          dot(g, x, y, 9, RED);
        },
      };
    },
  },
  coil: {
    hint: "Hold to charge, let go to fire",
    make() {
      let charge = 0, hold = false, x = 96, v = 0, flash = 0;
      return {
        down() { if (v === 0) hold = true; },
        up() { if (hold) { v = 180 + charge * 1100; flash = charge; x = 96; } hold = false; },
        draw(g, t, dt) {
          if (hold) charge = Math.min(1, charge + dt * 0.9);
          else if (v) charge = Math.max(0, charge - dt * 4);
          flash = Math.max(0, flash - dt * 2.4);
          if (v) { x += v * dt; if (x > W + 60) { v = 0; x = -60; } }
          else if (x < 96) x = Math.min(96, x + dt * 260);
          // field lines
          for (let i = 1; i < 5; i++) { g.globalAlpha = Math.max(flash, hold ? charge * 0.35 : 0); g.strokeStyle = LAMP; g.lineWidth = 3; g.beginPath(); g.ellipse(225, 150, 70 + i * 24, i * 25, 0, 0, 7); g.stroke(); }
          g.globalAlpha = 1;
          line(g, [[40, 168], [440, 168]], SOFT, 5);
          line(g, [[40, 132], [440, 132]], SOFT, 5);
          rect(g, x - 34, 139, 62, 22, "#8a8a84");
          for (let i = 0; i < 9; i++) { g.strokeStyle = i % 2 ? "#b4662f" : "#c77a3b"; g.lineWidth = 11; g.beginPath(); g.ellipse(170 + i * 14, 150, 8, 37, 0, 0, 7); g.stroke(); }
          line(g, [[168, 188], [168, 262], [210, 262]], INK, 4);
          line(g, [[282, 188], [282, 262], [246, 262]], INK, 4);
          line(g, [[210, 236], [210, 288]], INK, 7);
          line(g, [[246, 236], [246, 288]], INK, 7);
          rect(g, 60, 312, 360, 20, PAPER);
          if (charge > 0.01) rect(g, 60, 312, 360 * charge, 20, LAMP);
        },
      };
    },
  },
  face: {
    hint: "Move around; the camera follows",
    make() {
      let mx = 240, my = 160, x = 240, y = 160, bx = 240, by = 160, manual = 0;
      return {
        move(a, b) { mx = a; my = b; manual = 3; },
        down(a, b) { mx = a; my = b; manual = 3; },
        draw(g, t, dt) {
          manual -= dt;
          if (manual < 0) { mx = 240 + Math.sin(t * 0.8) * 130; my = 160 + Math.sin(t * 1.3) * 55; }
          x += (Math.max(70, Math.min(410, mx)) - x) * Math.min(1, dt * 6);
          y += (Math.max(80, Math.min(230, my)) - y) * Math.min(1, dt * 6);
          bx += (x - bx) * Math.min(1, dt * 4);
          by += (y - by) * Math.min(1, dt * 4);
          rect(g, 20, 20, 440, 270, "#cfc3a2");
          dot(g, x, y, 44, "#d9a679");
          ring(g, x, y, 44);
          g.fillStyle = INK;
          g.beginPath(); g.arc(x, y - 8, 45, Math.PI, 0); g.fill();
          dot(g, x - 15, y + 4, 5, INK);
          dot(g, x + 15, y + 4, 5, INK);
          g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(x, y + 14, 13, 0.3, 2.84); g.stroke();
          const s = 62, c = 20;
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => line(g, [[bx + a * (s - c), by + b * s], [bx + a * s, by + b * s], [bx + a * s, by + b * (s - c)]], RED, 5));
          const locked = Math.hypot(bx - x, by - y) < 9;
          text(g, locked ? "Face found" : "Following", bx, by - s - 18, 18, RED);
          // camera on its mount, turning to look
          const a = Math.atan2(by - 330, bx - 240);
          g.save();
          g.translate(240, 326);
          g.rotate(a + Math.PI / 2);
          rect(g, -24, -24, 48, 40, MOSS);
          rect(g, -11, -38, 22, 16, INK);
          g.restore();
        },
      };
    },
  },
  simon: {
    hint: "Press Start, then repeat the pattern",
    make() {
      const pads = [["#a63a2a", 168, 108], ["#55663a", 312, 108], ["#d9a92f", 312, 252], ["#3d6b86", 168, 252]];
      let seq = [], at = 0, lit = -1, litT = 0, phase = "idle", wait = 0, score = 0;
      const show = (i, s = 0.42) => { lit = i; litT = s; };
      const grow = () => { seq.push(Math.floor(Math.random() * 4)); phase = "show"; at = 0; wait = 0.6; };
      return {
        down(x, y) {
          if (phase === "idle" || phase === "over") { if (Math.hypot(x - 240, y - 180) < 62) { seq = []; score = 0; grow(); } return; }
          if (phase !== "play") return;
          const i = pads.findIndex(([, px, py]) => Math.abs(x - px) < 66 && Math.abs(y - py) < 66);
          if (i < 0) return;
          show(i, 0.25);
          if (seq[at] !== i) { phase = "over"; return; }
          at++;
          if (at === seq.length) { score = seq.length; phase = "pause"; wait = 0.7; }
        },
        draw(g, t, dt) {
          litT -= dt;
          if (litT < 0) lit = -1;
          wait -= dt;
          if (phase === "pause" && wait < 0) grow();
          if (phase === "show" && wait < 0) {
            if (at < seq.length) { show(seq[at++]); wait = 0.62; } else { phase = "play"; at = 0; }
          }
          pads.forEach(([c, x, y], i) => {
            g.globalAlpha = lit === i ? 1 : 0.5;
            rect(g, x - 64, y - 64, 128, 128, c);
            g.globalAlpha = 1;
            if (lit === i) rect(g, x - 64, y - 64, 128, 128, null, "#fff8e6");
          });
          dot(g, 240, 180, 60, PAPER);
          ring(g, 240, 180, 60);
          text(g, phase === "idle" ? "Start" : phase === "over" ? "Again" : `${score}`, 240, phase === "over" ? 168 : 180, 26);
          if (phase === "over") text(g, `Score ${score}`, 240, 196, 18, SOFT);
        },
      };
    },
  },
  feeder: {
    hint: "Tap the dial to feed now",
    make() {
      let hand = 0, turn = 0, feed = 0, level = 0;
      const bits = [];
      return {
        down(x, y) { if (Math.hypot(x - 96, y - 110) < 70) feed = 1.3; },
        draw(g, t, dt) {
          hand += dt / 9;
          if (hand >= 1) { hand -= 1; feed = 1.3; }
          if (feed > 0) {
            feed -= dt;
            turn += dt * 7;
            if (Math.random() < dt * 24) bits.push({ x: 318 + Math.random() * 24, y: 214, v: 30 });
          }
          level = Math.max(0, level - dt * 1.6);
          bits.forEach((b) => { b.v += 620 * dt; b.y += b.v * dt; });
          for (let i = bits.length - 1; i >= 0; i--) if (bits[i].y > 306 - level * 0.3) { bits.splice(i, 1); level = Math.min(60, level + 3); }
          ring(g, 96, 110, 62);
          for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; line(g, [[96 + Math.cos(a) * 50, 110 + Math.sin(a) * 50], [96 + Math.cos(a) * 56, 110 + Math.sin(a) * 56]], INK, 3); }
          const a = hand * 6.283 - 1.571;
          line(g, [[96, 110], [96 + Math.cos(a) * 42, 110 + Math.sin(a) * 42]], RED, 5);
          line(g, [[158, 110], [222, 110], [222, 196], [262, 196]], SOFT, 4);
          g.fillStyle = "#b98a55";
          g.beginPath(); g.moveTo(266, 60); g.lineTo(394, 60); g.lineTo(356, 168); g.lineTo(304, 168); g.fill();
          line(g, [[250, 20], [410, 20], [358, 172], [358, 212], [302, 212], [302, 172], [250, 20]], INK, 5);
          rect(g, 254, 178, 34, 36, MOSS);
          g.save();
          g.translate(330, 192);
          g.rotate(turn);
          for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); line(g, [[0, 0], [24, 0]], INK, 6); }
          g.restore();
          bits.forEach((b) => dot(g, b.x, b.y, 5, "#8a5a30"));
          g.fillStyle = "#8a5a30";
          if (level > 1) { g.beginPath(); g.ellipse(330, 310, 58, 4 + level * 0.36, 0, Math.PI, 0); g.fill(); }
          g.fillStyle = PAPER;
          g.beginPath(); g.moveTo(258, 308); g.lineTo(402, 308); g.lineTo(380, 344); g.lineTo(280, 344); g.fill();
          line(g, [[258, 308], [402, 308], [380, 344], [280, 344], [258, 308]], INK, 5);
        },
      };
    },
  },
};

// Puts a demo in every <canvas data-demo="name">
export function startDemos(root, still) {
  const live = [];
  root.querySelectorAll("canvas[data-demo]").forEach((c) => {
    const kind = demos[c.dataset.demo];
    c.width = W * 2;
    c.height = H * 2;
    const g = c.getContext("2d");
    g.scale(2, 2);
    const demo = kind.make(), item = { c, g, demo, on: false, t: 0 };
    const at = (e) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
    c.addEventListener("pointerdown", (e) => { demo.down && demo.down(...at(e)); });
    c.addEventListener("pointermove", (e) => demo.move && demo.move(...at(e)));
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => c.addEventListener(t, () => demo.up && demo.up()));
    live.push(item);
  });
  const watch = new IntersectionObserver((es) => es.forEach((e) => { live.find((i) => i.c === e.target).on = e.isIntersecting; }));
  live.forEach((i) => watch.observe(i.c));
  const paint = (i, dt) => { i.t += dt; i.g.clearRect(0, 0, W, H); i.demo.draw(i.g, i.t, dt); };
  live.forEach((i) => paint(i, 0.016));
  // Called every frame while the screen is in use
  return (dt) => live.forEach((i) => { if (i.on) paint(i, still && !i.c.matches(":hover") ? 0 : dt); });
}
