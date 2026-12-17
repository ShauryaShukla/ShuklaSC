/* The 3D view of the robotic hand on the computer: turn it, pose it, take it apart. */

import * as THREE from "three";
import { makeHand } from "./hand.js";

// How closed each finger is: index, middle, ring, little, thumb
export const POSES = {
  open: [0, 0, 0, 0, 0],
  fist: [0.95, 0.95, 0.95, 0.95, 0.85],
  point: [0, 0.95, 0.95, 0.95, 0.85],
  two: [0, 0, 0.95, 0.95, 0.85],
  pinch: [0.62, 0.1, 0.06, 0.03, 0.55],
};

export function startHandView(canvas, buttons, still, onReady) {
  let renderer = null, hand = null, want = POSES.open, curl = [...POSES.open], apart = 0, wantApart = 0, spread = 0.4;
  let yaw = Math.PI + 0.55, pitch = 0.12, spinV = 0, drag = null, t = 0, idle = 0, sizeKey = "";
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 10);
  scene.add(new THREE.HemisphereLight("#fff6e2", "#5d5238", 1.5));
  for (const [c, p, x, y, z] of [["#fff0d4", 2.6, 1.2, 2, -2], ["#c7dbe0", 1.1, -2, 0.6, -0.6], ["#ffd79a", 1.4, 0.4, 1, 2.4]]) {
    const l = new THREE.DirectionalLight(c, p);
    l.position.set(x, y, z);
    scene.add(l);
  }

  makeHand().then((h) => {
    hand = h;
    scene.add(h.root);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    frame(0.016);
    if (onReady) onReady(canvas);
  }).catch(() => canvas.closest("figure").classList.add("no-hand"));

  buttons.forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.pose) {
      want = POSES[b.dataset.pose];
      wantApart = 0;
    } else wantApart = wantApart ? 0 : 1;
    buttons.forEach((o) => o.setAttribute("aria-pressed", o.dataset.pose ? !wantApart && POSES[o.dataset.pose] === want : !!wantApart));
  }));
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); spinV = 0; });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    yaw -= dx * 0.009;
    spinV = -dx * 0.009 * 30;
    pitch = Math.max(-0.35, Math.min(0.9, pitch + (e.clientY - drag.y) * 0.006));
    drag.x = e.clientX;
    drag.y = e.clientY;
    idle = 0;
  });
  ["pointerup", "pointercancel"].forEach((n) => canvas.addEventListener(n, () => (drag = null)));

  function frame(dt) {
    if (!hand) return;
    t += dt;
    idle += dt;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (sizeKey !== w + "x" + h) {
      sizeKey = w + "x" + h;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    // Fingers move one just after another
    curl = curl.map((c, i) => c + (want[i] - c) * (still ? 1 : 1 - Math.exp(-dt * (6.5 - i * 0.8))));
    apart += (wantApart - apart) * (still ? 1 : 1 - Math.exp(-dt * 3.5));
    if (!drag) {
      yaw += spinV * dt;
      spinV *= Math.exp(-dt * 3);
      if (!still && idle > 2.5) yaw += Math.sin(t * 0.4) * 0.12 * dt;
    }
    const breathe = still ? 0 : 0.025;
    // Taken apart, the fingers straighten so each link lines up with the next
    const flat = 1 - Math.min(1, apart * 1.4);
    hand.pose(curl.map((c, i) => (c + breathe * (1 + Math.sin(t * 1.3 + i * 0.7))) * flat), spread * (1 - curl[1] * flat));
    hand.apart(apart * 1.5);
    const fit = Math.max(1, 0.62 / camera.aspect);
    const upright = camera.aspect < 1;       // a phone: leave room for the two rows of buttons
    const dist = (1.24 + apart * 0.75) * fit * (upright ? 1.14 : 1), y = (upright ? 0.135 : 0.175) + apart * 0.06;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(0, y, 0);
    renderer.render(scene, camera);
  }
  return frame;
}
