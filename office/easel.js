/* The easel, with a half-finished painting you can carry on with. */

import * as THREE from "three";
import { BOTTLES } from "./palette.js";
import { M, mat, seeded, put, box, rbox, cyl, rod, group } from "./kit.js";

const PW = 1024, PH = 768;           // the painting, in pixels
const CW = 1.04, CH = 0.78;          // the canvas, in meters

// The painting as it was left: the left side painted the way Monet painted a sunrise over
// the water, in broken dabs of color laid side by side, the right side still pencil.
// The view is the one out of the window: mechs standing in a sea of cloud at sunset.
function halfFinished(g) {
  g.globalAlpha = 1;
  g.fillStyle = "#f2ead8";
  g.fillRect(0, 0, PW, PH);
  const rnd = seeded(21);
  const HZ = 430;                                                            // where the cloud sea starts
  const edge = (y) => 600 + Math.sin(y * 0.019) * 60 + Math.sin(y * 0.055) * 24;   // where the paint stops
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  // One dab: short, soft-ended, a little thicker in the middle
  g.lineCap = "round";
  const dab = (x, y, w, len, tilt, c, alpha = 0.8) => {
    if (x > edge(y) + (rnd() - 0.6) * 80) return;
    g.strokeStyle = rgb(c);
    g.globalAlpha = alpha * (0.55 + rnd() * 0.45);
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(tilt) * len * 0.5, y + Math.sin(tilt) * len * 0.5 - w * 0.2, x + Math.cos(tilt) * len, y + Math.sin(tilt) * len);
    g.stroke();
  };
  // Sky: lilac at the top, rose, then peach and gold near the clouds. Each band is laid in
  // with a neighbour color on top, so it shimmers instead of blending flat.
  const skyBands = [[0, [126, 130, 182]], [0.35, [176, 140, 186]], [0.62, [232, 160, 150]], [0.82, [244, 186, 128]], [1, [248, 206, 130]]];
  const skyAt = (t) => {
    for (let i = 1; i < skyBands.length; i++) if (t <= skyBands[i][0]) {
      const [a, ca] = skyBands[i - 1], [b, cb] = skyBands[i];
      return mix(ca, cb, (t - a) / (b - a));
    }
    return skyBands[skyBands.length - 1][1];
  };
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 2600; i++) {
    const y = rnd() * HZ, t = y / HZ;
    let c = skyAt(Math.max(0, Math.min(1, t + (rnd() - 0.5) * 0.22)));
    if (rnd() < 0.18) c = mix(c, rnd() < 0.5 ? [120, 150, 200] : [255, 200, 150], 0.5);   // broken color
    dab(rnd() * 700, y, 7 + rnd() * 9 - pass * 2, 18 + rnd() * 26, (rnd() - 0.5) * 0.5, c, 0.7);
  }
  // The sun: a hazy orange disc, and its light thrown across the clouds in short strokes
  const SX = 230, SY = HZ - 54;
  for (let i = 0; i < 260; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 40;
    dab(SX + Math.cos(a) * r, SY + Math.sin(a) * r, 6 + rnd() * 6, 8 + rnd() * 10, a, rnd() < 0.7 ? [255, 128, 52] : [255, 176, 86], 0.9);
  }
  for (let i = 0; i < 520; i++) {
    const a = rnd() * 6.283, r = 40 + Math.pow(rnd(), 2) * 130;
    dab(SX + Math.cos(a) * r, SY + Math.sin(a) * r * 0.75, 6 + rnd() * 6, 14 + rnd() * 16, (rnd() - 0.5) * 0.4, [255, 178 + rnd() * 30, 120], 0.35);
  }
  // Two mechs far off, a little bluer than the sky behind them, their edges left soft
  const mechShape = (cx, base, s, c) => {
    const parts = [[-0.5, -2.7, 1, 1.1], [-0.25, -3.25, 0.5, 0.5], [-0.95, -2.6, 0.45, 1.4], [0.5, -2.6, 0.45, 1.4], [-0.4, -1.6, 0.8, 1.7]];
    for (const [px, py, pw, ph] of parts) for (let i = 0; i < 70 * pw * ph; i++) {
      const x = cx + (px + rnd() * pw) * s, y = base + (py + rnd() * ph) * s;
      dab(x, y, 5 + rnd() * 4, 7 + rnd() * 9, Math.PI / 2 + (rnd() - 0.5) * 0.5, mix(c, skyAt(y / HZ), 0.25 + rnd() * 0.2), 0.75);
    }
  };
  mechShape(470, HZ + 10, 40, [92, 86, 140]);
  mechShape(110, HZ + 10, 26, [120, 104, 150]);
  // The cloud sea: long flat strokes, lilac shadows, rose and gold where the sun catches it,
  // and a path of light under the sun
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 3200; i++) {
    const y = HZ + Math.pow(rnd(), 0.8) * (PH - HZ), t = (y - HZ) / (PH - HZ), x = rnd() * 720;
    const near = Math.exp(-Math.pow((x - SX) / (70 + t * 120), 2));
    let c = rnd() < 0.5 ? mix([200, 150, 180], [150, 130, 190], t) : mix([246, 176, 140], [196, 140, 170], t);
    if (rnd() < near * 0.9) c = rnd() < 0.5 ? [255, 160, 80] : [255, 200, 120];
    dab(x, y, 6 + rnd() * 8 + t * 6, 26 + rnd() * 40 + t * 30, (rnd() - 0.5) * 0.12, c, 0.75);
  }
  g.globalAlpha = 1;

  // Pencil: the horizon carries on, and a mech is sketched on the right
  g.globalAlpha = 0.6;
  g.strokeStyle = "#4b4339";
  g.lineWidth = 2;
  for (const y of [HZ, HZ + 80, HZ + 190]) {
    g.beginPath();
    for (let x = 560; x <= PW; x += 6) g.lineTo(x, y + Math.sin(x * 0.02) * 6 + (rnd() - 0.5) * 2);
    g.stroke();
  }
  const sketch = (pts) => {
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      pts.forEach(([x, y]) => g.lineTo(x + (rnd() - 0.5) * 4, y + (rnd() - 0.5) * 4));
      g.stroke();
    }
  };
  g.save();
  g.translate(800, 470);
  g.scale(1.15, 1.15);
  sketch([[-60, -190], [60, -190], [72, -110], [44, -86], [-44, -86], [-72, -110], [-60, -190]]);       // chest
  sketch([[-26, -190], [-22, -232], [22, -232], [26, -190]]);                                           // head
  sketch([[-16, -212], [16, -212]]);
  sketch([[-72, -186], [-116, -180], [-122, -130], [-84, -124], [-72, -186]]);                          // shoulders
  sketch([[72, -186], [116, -180], [122, -130], [84, -124], [72, -186]]);
  sketch([[-112, -128], [-120, -70], [-100, -18], [-82, -26], [-92, -72], [-86, -124]]);                // arms
  sketch([[112, -128], [126, -78], [150, -40], [134, -26], [104, -70], [88, -124]]);
  sketch([[-40, -86], [-56, -26], [-40, 20], [-58, 96], [-90, 108], [-20, 108], [-18, 22], [-12, -60]]); // legs
  sketch([[40, -86], [58, -30], [44, 14], [64, 84], [100, 96], [30, 96], [20, 16], [12, -60]]);
  g.globalAlpha = 0.25;
  sketch([[0, -250], [0, 120]]);                                                                        // construction lines
  sketch([[-130, -150], [130, -150]]);
  sketch([[-110, 102], [120, 102]]);
  g.restore();
  g.globalAlpha = 1;
}

export function buildEasel(scene) {
  const e = group(scene, -3.95, 0, 3.25, Math.PI * 0.75);
  const tilt = group(e, 0, 1.28, 0.13);
  tilt.rotation.x = -0.12;

  // Legs and ledge
  rod(e, [-0.5, 0, 0.1], [-0.1, 1.95, -0.06], 0.02, M.oak);
  rod(e, [0.5, 0, 0.1], [0.1, 1.95, -0.06], 0.02, M.oak);
  rod(e, [0, 0, -0.55], [0, 1.85, -0.05], 0.02, M.oak);
  rbox(e, 0.8, 0.05, 0.14, M.oak, 0, 0.845, 0.14, 0.008);
  rbox(e, 0.14, 0.06, 0.05, M.oak, 0, 1.69, 0.06, 0.01);

  const art = document.createElement("canvas");
  art.width = PW;
  art.height = PH;
  const g = art.getContext("2d");
  halfFinished(g);
  const tex = new THREE.CanvasTexture(art);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  box(tilt, CW, CH, 0.035, M.cream, 0, 0, 0);
  const face = put(tilt, new THREE.PlaneGeometry(CW, CH), mat("#fff", { map: tex, roughness: 0.9 }), 0, 0, 0.0185, { cast: false });

  // Stool with paint tubes and brushes
  const stool = group(scene, -4.75, 0, 2.35);
  cyl(stool, 0.2, 0.2, 0.04, M.oak, 0, 0.62, 0, 40);
  for (let i = 0; i < 3; i++) { const a = i * 2.1; rod(stool, [Math.cos(a) * 0.12, 0.62, Math.sin(a) * 0.12], [Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], 0.016, M.oak); }
  cyl(stool, 0.045, 0.04, 0.11, M.steel, 0.05, 0.695, -0.04);
  [[0.03, -0.06], [0.07, -0.02], [0.05, -0.05]].forEach(([x, z], i) => rod(stool, [x, 0.68, z], [x + (i - 1) * 0.05, 0.94, z - 0.02 * i], 0.005, [M.oak, M.red, M.moss][i]));
  BOTTLES.slice(0, 5).forEach(([, c], i) => { const x = -0.13 + (i % 3) * 0.075, z = 0.02 + Math.floor(i / 3) * 0.08; cyl(stool, 0.026, 0.026, 0.07, mat(c, { roughness: 0.3 }), x, 0.675, z, 20); cyl(stool, 0.012, 0.026, 0.025, mat(c, { roughness: 0.3 }), x, 0.722, z, 20); cyl(stool, 0.014, 0.014, 0.02, M.cream, x, 0.742, z, 16); });

  let color = "#7c9150", size = 16, last = null, kind = "round", smoothed = null;
  const undo = [];

  return {
    group: e,
    face,
    setColor: (c) => (color = c),
    setSize: (s) => (size = s),
    reset() { undo.push(g.getImageData(0, 0, PW, PH)); if (undo.length > 12) undo.shift(); halfFinished(g); tex.needsUpdate = true; },
    setKind: (k) => (kind = k),
    undo() { const u = undo.pop(); if (u) { g.putImageData(u, 0, 0); tex.needsUpdate = true; } },
    save() {
      art.toBlob((blob) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "painting.png";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      });
    },
    // uv is where on the canvas the brush is, or null when it lifts
    brush(uv) {
      if (!uv) { last = smoothed = null; return; }
      const p = { x: uv.x * PW, y: (1 - uv.y) * PH };
      if (!last) {
        undo.push(g.getImageData(0, 0, PW, PH));
        if (undo.length > 12) undo.shift();
        last = smoothed = p;
      }
      smoothed = { x: smoothed.x + (p.x - smoothed.x) * 0.65, y: smoothed.y + (p.y - smoothed.y) * 0.65 };
      const dx = smoothed.x - last.x, dy = smoothed.y - last.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(1.5, size * 0.12)));
      g.fillStyle = color;
      for (let i = 1; i <= n; i++) {
        const x = last.x + (dx * i) / n, y = last.y + (dy * i) / n;
        if (kind === "soft") {
          const gr = g.createRadialGradient(x, y, 0, x, y, size);
          gr.addColorStop(0, color + "2e");
          gr.addColorStop(1, color + "00");
          g.fillStyle = gr;
          g.fillRect(x - size, y - size, size * 2, size * 2);
        } else if (kind === "bristle") {
          g.globalAlpha = 0.5;
          for (let b = -4; b <= 4; b++) { const o = b * size * 0.12; g.fillRect(x + o * 0.75 + Math.sin(b * 12.9) * 1.5, y - o * 0.55, size * 0.07 + 0.6, size * 0.07 + 0.6); }
          g.globalAlpha = 1;
        } else { g.beginPath(); g.arc(x, y, size / 2, 0, 7); g.fill(); }
      }
      last = smoothed;
      tex.needsUpdate = true;
    },
    // Keeps the canvas clear of the palette: right and bottom are pixels it takes up
    view(fov, right, bottom) {
      const t = Math.tan((fov * Math.PI) / 360), top = innerWidth <= 860 ? 132 : 76;
      const px = Math.min(((innerWidth - right) * 0.92) / CW, (innerHeight - bottom - top - 16) / CH);
      const dist = innerHeight / (2 * t * px);
      e.updateWorldMatrix(true, true);
      const look = face.getWorldPosition(new THREE.Vector3());
      const dir = new THREE.Vector3(0, 0, 1).transformDirection(face.matrixWorld);
      const at = look.clone().addScaledVector(dir, dist);
      const side = new THREE.Vector3(dir.z, 0, -dir.x).normalize().multiplyScalar(right / 2 / px);
      const lift = (top - bottom) / 2 / px;
      for (const v of [at, look]) { v.add(side); v.y += lift; }
      return { at, look };
    },
    pixel: (u, v) => [...g.getImageData(Math.floor(u * PW), Math.floor((1 - v) * PH), 1, 1).data],
  };
}
