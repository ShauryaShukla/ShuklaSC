/* A 3D view of one of the Fusion models on the computer: drag to turn it, and either take it
   apart (button) or cut it in half to see inside (a slider, like a section view in Fusion).
   A figure with [data-version] buttons switches between versions of the same machine. */

import * as THREE from "three";
import { makeModel } from "./models.js";

export function startModelView(canvas, name, button, still, onReady) {
  let renderer = null, model = null, apart = 0, wantApart = 0, sizeKey = "", loadAsked = false, cut = 0, wantCut = 0;
  const cutInput = canvas.parentElement.querySelector("[data-cut]");
  // The cutting plane: everything nearer to you than it is hidden
  const plane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e3);   // cuts side to side
  let yaw = 0.45, pitch = 0.3, spinV = 0, drag = null, t = 0, idle = 3;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 30);
  scene.add(new THREE.HemisphereLight("#fff6e2", "#5d5238", 1.5));
  for (const [c, p, x, y, z] of [["#fff0d4", 2.6, 1.2, 2, 2], ["#c7dbe0", 1.1, -2, 0.6, -0.6], ["#ffd79a", 1.2, 0.4, 1, -2.4]]) {
    const l = new THREE.DirectionalLight(c, p);
    l.position.set(x, y, z);
    scene.add(l);
  }
  // How big the model is put together and taken apart, to keep it in frame
  let fit = [];
  const box = new THREE.Box3(), s = new THREE.Sphere(), edges = new THREE.Box3();

  function load() {
    if (loadAsked) return;
    loadAsked = true;
    const asked = name;
    makeModel(name).then((m) => {
      if (asked !== name) return;          // a different version was picked while this one loaded
      model = m;
      canvas.closest("figure").classList.remove("loading-model");
      scene.add(m.root);
      if (name === "clamp") m.root.rotation.set(Math.PI / 2, Math.PI / 4, 0);   // the way it sits on the hull, pods at the bottom
      for (const k of [0, 1]) {
        m.apart(k);
        m.root.updateMatrixWorld(true);
        box.setFromObject(m.root).getBoundingSphere(s);
        fit.push(s.clone());
        if (k === 0) edges.copy(box);          // the model's real sides, so a cut starts as soon as you slide
      }
      m.apart(0);
      sizeKey = "";
      renderer ??= new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      if (cutInput) {
        renderer.localClippingEnabled = true;
        // Inside faces show through the cut in an orange hatch, the way Fusion draws a section
        m.root.traverse((o) => {
          if (!o.isMesh) return;
          o.material = o.material.clone();
          o.material.clippingPlanes = [plane];
          if (o.material.transparent) return;
          o.material.side = THREE.DoubleSide;
          o.material.onBeforeCompile = (sh) => {
            sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n  if (!gl_FrontFacing) { float h = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) / 9.0)); gl_FragColor = vec4(mix(vec3(0.76, 0.33, 0.17), vec3(0.93, 0.56, 0.3), h), 1.0); }");
          };
        });
      }
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      frame(0.016);
      if (onReady) onReady(canvas);
    }).catch(() => canvas.closest("figure").classList.add("no-model"));
  }
  // Load a little after the page, so the office comes first
  // Small models load a little after the page; big ones (data-lazy) only once you reach them
  setTimeout(load, "lazy" in canvas.dataset ? 7000 : 2500);

  // Versions: drop the model on show and load the one picked
  const versions = [...canvas.parentElement.querySelectorAll("[data-version]")];
  versions.forEach((v) => v.addEventListener("click", () => {
    if (v.dataset.version === name) return;
    name = v.dataset.version;
    versions.forEach((o) => o.setAttribute("aria-pressed", o === v));
    if (model) scene.remove(model.root);
    model = null; fit = []; apart = 0; wantApart = 0; loadAsked = false; idle = 0;
    if (button) button.setAttribute("aria-pressed", "false");
    canvas.closest("figure").classList.add("loading-model");
    load();
  }));
  if (cutInput) cutInput.addEventListener("input", () => { wantCut = cutInput.value / 100; idle = 0; spinV = 0; });
  if (button) button.addEventListener("click", () => {
    wantApart = wantApart ? 0 : 1;
    button.setAttribute("aria-pressed", !!wantApart);
    idle = 0;
  });
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); spinV = 0; });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    yaw -= dx * 0.009;
    spinV = -dx * 0.009 * 30;
    pitch = Math.max(-0.2, Math.min(1.1, pitch + (e.clientY - drag.y) * 0.006));
    drag.x = e.clientX;
    drag.y = e.clientY;
    idle = 0;
  });
  ["pointerup", "pointercancel"].forEach((n) => canvas.addEventListener(n, () => (drag = null)));

  function frame(dt) {
    load();
    if (!model || !renderer) return;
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
    apart += (wantApart - apart) * (still ? 1 : 1 - Math.exp(-dt * 3.2));
    model.apart(apart);
    if (cutInput) {
      cut += (wantCut - cut) * (still ? 1 : 1 - Math.exp(-dt * 8));
      // From the model's right side (nothing cut) to its middle (cut in half)
      const mid = (edges.min.x + edges.max.x) / 2;
      plane.constant = mid + (edges.max.x - mid) * (1 - cut) + 0.0001;
      // While it is cut, ease round to look into the cut from above and to one side
      if (wantCut > 0.05 && !drag && idle < 4) {
        const k = still ? 1 : 1 - Math.exp(-dt * 2.5);
        yaw += (Math.round((yaw - 1.2) / (Math.PI * 2)) * Math.PI * 2 + 1.2 - yaw) * k;
        pitch += (0.55 - pitch) * k;
      }
    }
    if (!drag) {
      yaw += spinV * dt;
      spinV *= Math.exp(-dt * 3);
      if (!still && idle > 2.5) yaw += 0.18 * dt;
    }
    const r = fit[0].radius + (fit[1].radius - fit[0].radius) * apart;
    const c = fit[0].center.clone().lerp(fit[1].center, apart);
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    // Leave room for the button row and the caption
    const dist = (r / Math.sin(half)) * Math.max(1, 1 / camera.aspect) * (0.9 + apart * 0.2);
    camera.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * dist, c.y + Math.sin(pitch) * dist, c.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.near = dist / 50;
    camera.far = dist * 4;
    camera.updateProjectionMatrix();
    camera.lookAt(c.x, c.y - r * 0.08, c.z);
    renderer.render(scene, camera);
  }
  return frame;
}
