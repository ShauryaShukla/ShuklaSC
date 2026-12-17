/* Runs the office: the camera, walking, sitting down, and what each place does.
   room.js builds the furniture. golf.js, drone.js, cake.js, wok.js and easel.js are the things
   you can play with, outside.js is the world through the window, demos.js the drawings on the computer. */

import * as THREE from "three";
import { CSS3DRenderer, CSS3DObject } from "three/addons/renderers/CSS3DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ROOM, solids, buildRoom, buildComputer } from "./room.js";
import { buildOutside, SUN_DIR, MOON_DIR } from "./outside.js";
import { M, mergeStatic } from "./kit.js";
import { buildGolf } from "./golf.js";
import { buildDrone, HOME } from "./drone.js";
import { buildCake, ICINGS, TOOLS } from "./cake.js";
import { buildWok, FOOD } from "./wok.js";
import { buildEasel } from "./easel.js";
import { buildPalette } from "./palette.js";
import { demos, startDemos } from "./demos.js";
import { makeHand } from "./hand.js";
import { startHandView } from "./handview.js";
import { startModelView } from "./modelview.js";
import { buildClaw, buildChess, CLAW_AT, CHESS_AT } from "./games.js";
import { makeModel } from "./models.js";

const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const stage = $("stage"), pcEl = $("computer"), promptBtn = $("prompt"), backBtn = $("back"), hint = $("hint"), note = $("note");
const body = document.body;
const touch = matchMedia("(pointer: coarse)").matches;
if (touch) body.classList.add("touch");
const v = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Renderers ----------

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
let ratio = Math.min(devicePixelRatio, 1.5);
const cssRenderer = new CSS3DRenderer();
stage.append(cssRenderer.domElement, renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#c7707a");
scene.fog = new THREE.Fog("#c7707a", 60, 950);
const cssScene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(60, 1, 0.07, 3000);
// The page on the computer is placed in millimeters. In meters its scale is so small that
// browsers draw it but can't tell where you clicked.
const MM = 1000, pageCamera = new THREE.PerspectiveCamera();

let time = 0, curling = false;
// A photo on the wall finished loading: draw again
addEventListener("office-redraw", () => { dirty = true; });
let mode = "walk", inside = null, tween = null, nearest = null, bob = 0, walkTo = null, dirty = true, shadows = true;

const room = buildRoom(scene);
const outside = buildOutside(scene);
const golf = buildGolf(scene, { onChange: showGolf });
const drone = buildDrone(scene, { onCourse: showDrone });
drone.onGate = (i) => outside.passed(i);
const cake = buildCake(scene);
const wok = buildWok(scene, { onChange: showWok });
const easel = buildEasel(scene);
const claw = buildClaw(scene);
const chess = buildChess(scene);
const palette = buildPalette($("palette"), { onColor: (c) => easel.setColor(c), still });

// ---------- The computer: a real web page behind a hole in the 3D picture ----------

let pc = null, cssObj = null, tall = null, screenW = 0, screenH = 0, pxPerM = 800;
const SCREEN_FOV = 45, TOP = 72, BOTTOM = 14;

function fitScreen() {
  const nowTall = innerWidth / innerHeight < 0.8;
  if (nowTall !== tall) {
    tall = nowTall;
    if (pc) pc.group.removeFromParent();
    [screenW, screenH] = tall ? [0.62, 1.0] : [1.44, 0.9];
    pc = buildComputer(room.desk.group, screenW, screenH);
    pc.group.traverse((o) => (o.userData.place = "computer"));
    shadows = true;
    if (cssObj) placeScreen();
  }
  const usable = innerHeight - TOP - BOTTOM;
  pxPerM = Math.min((innerWidth * 0.97) / screenW, usable / screenH);
  pcEl.style.width = Math.round(screenW * pxPerM) + "px";
  pcEl.style.height = Math.round(screenH * pxPerM) + "px";
  if (cssObj) cssObj.scale.setScalar(MM / pxPerM);
}

function placeScreen() {
  pc.group.updateWorldMatrix(true, true);
  pc.glass.getWorldPosition(cssObj.position).multiplyScalar(MM);
  pc.glass.getWorldQuaternion(cssObj.quaternion);
}

function mountScreen() {
  cssObj = new CSS3DObject(pcEl);
  pcEl.style.userSelect = "text";
  cssScene.add(cssObj);
  fitScreen();
  placeScreen();
}

function screenView() {
  const usable = innerHeight - TOP - BOTTOM;
  const dist = innerHeight / (2 * Math.tan((SCREEN_FOV * Math.PI) / 360) * pxPerM);
  const look = pc.glass.getWorldPosition(v(0, 0, 0));
  look.y += (TOP + usable / 2 - innerHeight / 2) / pxPerM;
  return { at: look.clone().add(v(0, 0, dist)), look, fov: SCREEN_FOV };
}

// ---------- Tabs and the project list on the computer ----------

const tabs = [...pcEl.querySelectorAll("[role=tab]")];
function openTab(tab, focus) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute("aria-controls")).classList.toggle("on", on);
  });
  if (focus) tab.focus();
  // On the reading site a new tab starts at its top
  if (body.classList.contains("plain") && scrollY > 0) scrollTo({ top: 0 });
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => openTab(t));
  t.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) openTab(tabs[(i + d + tabs.length) % tabs.length], true);
  });
});
openTab(tabs[0]);

pcEl.querySelectorAll("canvas[data-demo]").forEach((c) => (c.parentElement.querySelector("figcaption").textContent = demos[c.dataset.demo].hint));
const runDemos = startDemos(pcEl, still);
const thumbs = {};
pcEl.querySelectorAll("canvas[data-thumb]").forEach((t) => (thumbs[t.dataset.thumb] = t));
// Small pictures for the strip at the bottom of the projects
pcEl.querySelectorAll("canvas[data-demo]").forEach((c) => thumbs[c.dataset.demo].getContext("2d").drawImage(c, 0, 0, 192, 144));
// Projects shown with a photo get that photo in the strip
for (const [id, t] of Object.entries(thumbs)) {
  const img = $(id)?.querySelector(".show.photo img");
  if (img) img.decode().then(() => { const k = Math.max(192 / img.naturalWidth, 144 / img.naturalHeight), w = 192 / k, h = 144 / k; t.getContext("2d").drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) * 0.4, w, h, 0, 0, 192, 144); }).catch(() => {});
}
const handCanvas = $("hand-view");
const runHand = startHandView(handCanvas, [...pcEl.querySelectorAll("#hand .poses button")], still, (c) => {
  const s = Math.min(c.width / 4, c.height / 3) * 0.78;
  thumbs.hand.getContext("2d").drawImage(c, c.width / 2 - s * 2, c.height * 0.04, s * 4, s * 3, 0, 0, 192, 144);
});
let handSeen = false;
new IntersectionObserver((es) => (handSeen = es[es.length - 1].isIntersecting)).observe(handCanvas);
// The other Fusion models: each one draws only while you can see it
const views = [...pcEl.querySelectorAll("canvas[data-model]")].map((c) => {
  const id = c.closest(".project").id;
  const view = { seen: false, run: startModelView(c, c.dataset.model, c.parentElement.querySelector("[data-apart]"), still, (cv) => {
    const s = Math.min(cv.width / 4, cv.height / 3);
    thumbs[id].getContext("2d").drawImage(cv, cv.width / 2 - s * 2, cv.height / 2 - s * 1.5, s * 4, s * 3, 0, 0, 192, 144);
  }) };
  new IntersectionObserver((es) => (view.seen = es[es.length - 1].isIntersecting)).observe(c);
  return view;
});
function runPage(dt) {
  if (mode === "screen") markProject();
  runDemos(dt);
  if (handSeen) runHand(dt);
  views.forEach((v) => v.seen && v.run(dt));
}

const links = [...pcEl.querySelectorAll(".pc-index a")];
const feed = pcEl.querySelector("#pane-projects .pc-scroll");
const projectOf = (a) => $(a.hash.slice(1));
let current = null;
function markProject() {
  let now = links[0];
  links.forEach((a) => { if (projectOf(a).offsetTop - feed.offsetTop - feed.clientHeight * 0.4 <= feed.scrollTop) now = a; });
  if (now === current) return;
  current = now;
  links.forEach((a) => {
    if (a === now) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    projectOf(a).classList.toggle("here", a === now);
  });
  const bar = now.parentElement;
  if (bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: now.offsetLeft - bar.offsetLeft - 20, behavior: still ? "auto" : "smooth" });
}
links.forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault();
  showProject(a.hash.slice(1));
}));
function showProject(id) {
  if (body.classList.contains("plain")) { $(id).scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); return; }
  feed.scrollTop = $(id).offsetTop - feed.offsetTop;
}
feed.addEventListener("scroll", markProject);
const clockEl = pcEl.querySelector(".pc-clock");
const tellTime = () => (clockEl.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
tellTime();
setInterval(tellTime, 20000);

// ---------- Places ----------

// spot: where you stand. look: what you face. near: points that bring up the button.
const places = {
  computer: { prompt: "Sit at the desk", spot: [0, -0.55], look: v(0, 1.1, -2.3), near: [[0, -1.4]], r: 1.35, run: () => enter("desk") },
  golf: { prompt: "Play the putting green", spot: [2.2, 3.0], look: v(4, 0.1, 0.4), near: [[2.65, 3], [2.65, 0.5], [2.65, -2.5]], r: 1.15, run: () => enter("golf") },
  drone: { prompt: "Fly the drone", spot: [-4.1, -1.1], look: v(-5.4, 1.1, -1.25), near: [[-4.7, -0.8]], r: 1.1, run: () => enter("drone") },
  hand: { prompt: "Look at the robotic hand", spot: [-4.1, -2.5], look: v(-5.35, 1.15, -2.7), near: [[-4.7, -2.7]], r: 0.8, run: () => enter("note", "hand") },
  easel: { prompt: "Paint at the easel", spot: [-2.75, 2.05], look: v(-3.95, 1.3, 3.25), near: [[-3.2, 2.5]], r: 1.2, run: () => enter("easel") },
  cake: { prompt: "Decorate the cake", spot: [-1.0, 3.3], look: v(-1.0, 1.1, 4.5), near: [[-1.0, 3.8]], r: 0.95, run: () => enter("cake") },
  wok: { prompt: "Cook in the wok", spot: [0.9, 3.3], look: v(0.9, 1.0, 4.5), near: [[0.9, 3.8]], r: 1.0, run: () => enter("wok") },
  shelf: { prompt: "Look at the shelf", spot: [-4.35, -3.6], look: v(-5.0, 1.15, -4.65), near: [[-4.7, -4.1]], r: 1.0, run: () => enter("note", "shelf") },
  coil: { prompt: "Look at the coil gun", spot: [-4.2, 0.45], look: v(-5.4, 1.0, 0.05), near: [[-4.7, 0.35]], r: 0.6, run: () => enter("note", "coil") },
  drink: { prompt: "Look at the drink machine", spot: [-4.35, 4.2], look: v(-5.5, 0.6, 4.62), near: [[-4.7, 4.2]], r: 0.95, run: () => enter("note", "drink") },
  feeder: { spot: [-4.35, -3.6], look: v(-4.65, 1.25, -4.63), run: () => enter("note", "feeder") },
  claw: { prompt: "Play the claw machine", spot: [CLAW_AT.x, CLAW_AT.z + 1.25], look: v(CLAW_AT.x, 1.2, CLAW_AT.z), near: [[CLAW_AT.x, CLAW_AT.z + 0.95]], r: 0.75, run: () => enter("claw") },
  chess: { prompt: "Play chess", spot: [CHESS_AT.x + 0.1, CHESS_AT.z + 0.9], look: v(CHESS_AT.x, 0.75, CHESS_AT.z), near: [[CHESS_AT.x, CHESS_AT.z + 0.62]], r: 0.65, run: () => enter("chess") },
  card: { run: () => enter("card") },
};

const notes = {
  shelf: { title: "Judges' Choice, April 2026", text: "My robotic hand won it out of 20 teams at the NSF HAND ERC Dexterous Design Challenge. The mech sits above it because I love mechs.", at: v(-4.45, 1.3, -3.1), look: v(-4.95, 0.98, -4.68) },
  coil: { title: "Coil gun, MMET 361 lab final", text: "From my Fusion files: the gun body, the barrel, the coil cover and the handle that slides in underneath. Take it apart on the computer, under Coil gun.", at: v(-4.75, 1.28, 0.38), look: v(-5.4, 0.98, 0.05) },
  feeder: { title: "Pet feeder, MMET 361", text: "From my Fusion assembly: the base, the servo, the disk, the top and the food silo. Take it apart on the computer, under Pet feeder.", at: v(-4.5, 1.38, -4.1), look: v(-4.65, 1.25, -4.63) },
  drink: { title: "Drink machine, senior capstone", text: "Our team's Fusion model at full size: the 80/20 frame, the cherry top, the kegs on their load cells and the cooling unit. Take it apart on the computer, under Drink machine.", at: v(-2.9, 1.05, 4.3), look: v(-5.5, 0.05, 4.55) },
  hand: { title: "Tendon-driven hand", text: "My own Fusion model, at full size. Tendons and servos move the fingers. Take it apart on the computer, under Robotic hand.", at: v(-4.72, 1.36, -2.32), look: v(-5.35, 1.12, -2.7) },
};

function mark(object, place) { object.traverse((o) => (o.userData.place = place)); }
mark(room.desk.group, "computer");
mark(room.desk.holder, "card");
mark(golf.group, "golf");
mark(room.bench.group, "drone");
mark(room.bench.hand, "hand");
mark(drone.group, "drone");
let realHand = null;
makeHand().then((hd) => {
  realHand = hd;
  hd.root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.envMapIntensity = 0.45; } });
  room.bench.hand.add(hd.root);
  mark(room.bench.hand, "hand");
  poseHand(0);
  shadows = true;
}).catch(() => {});
// The other Fusion models, at full size: the coil gun on the bench, the pet feeder on the shelf
// and the drink machine standing in the front corner
for (const [name, parent, at, turn, place] of [
  ["coilgun", room.bench.group, [0.06, 0.947, 1.45], Math.PI / 2 + 0.35, "coil"],
  ["feeder", room.shelf.group, [0.45, 1.2, 0.06], -0.5, "feeder"],
  ["drink", scene, [-5.5, 0, 4.62], Math.PI / 2, "drink"],
]) {
  makeModel(name).then((m) => {
    m.root.position.set(...at);
    m.root.rotation.y = turn;
    m.root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.envMapIntensity = 0.45; } });
    parent.add(m.root);
    mark(m.root, place);
    shadows = true;
  }).catch(() => {});
}
// Relaxed, or closing one finger after another while you look at it
function poseHand(k) {
  realHand.pose([0, 1, 2, 3, 4].map((i) => 0.12 + i * 0.03 + k * (0.42 - 0.42 * Math.cos(time * 1.5 - i * 0.55))), 0.5);
}
mark(easel.group, "easel");
mark(claw.group, "claw");
mark(chess.group, "chess");
mark(cake.group, "cake");
mark(wok.group, "wok");
mark(room.shelf.group, "shelf");
// Everything in the room that never moves becomes a few big meshes: far fewer draws per frame
mergeStatic(room.group, [room.sash, room.desk.holder, room.desk.chair, room.shelf.mech, room.bench.hand]);

// ---------- Sunset or night ----------

const timeBtn = $("time-toggle");
const tint = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
const lightDir = new THREE.Vector3();
// k: 0 at sunset, 1 at night
function lightTime(k) {
  const { hemi, sun, key, fill, lamps } = room.lights;
  sun.color.copy(tint("#ff9550", "#8ea6ff", k));
  sun.intensity = 4.6 * (1 - k) + 0.6 * k;
  lightDir.copy(SUN_DIR).lerp(MOON_DIR, k).normalize();
  sun.position.copy(sun.target.position).addScaledVector(lightDir, 16);
  hemi.color.copy(tint("#f2a27a", "#3c4675", k));
  hemi.groundColor.copy(tint("#5a3a48", "#55286a", k));     // at night the neon city lights things from below
  hemi.intensity = 0.85 - 0.45 * k;
  key.intensity = 24 + 26 * k;
  fill.intensity = 6 + 8 * k;
  lamps.forEach((l) => (l.intensity = 26 * k));
  M.glow.color.copy(tint("#8a7050", "#ffd9a0", k));
  scene.fog.color.copy(outside.fogColor());
  scene.background.copy(scene.fog.color);
  renderer.toneMappingExposure = 0.95 + 0.12 * k;
  shadows = true;
}
function setNight(on) {
  outside.setNight(on);
  timeBtn.textContent = on ? "Sunset" : "Night";
  timeBtn.setAttribute("aria-label", on ? "Change to sunset" : "Change to night");
  try { localStorage.setItem("officeNight", on ? "1" : "0"); } catch (e) {}
}
timeBtn.addEventListener("click", () => setNight(outside.night < 0.5));
try { if (localStorage.getItem("officeNight") === "1") setNight(true); } catch (e) {}
lightTime(0);

// ---------- Camera moves ----------

const player = { x: 0.15, z: 3.2, yaw: 0, pitch: -0.06 };
const EYE = 1.6;
const walkFov = () => (innerWidth / innerHeight < 0.8 ? 74 : 60);

function facing(at, look) {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(at, look, v(0, 1, 0)));
}
function walkPose() {
  return { at: v(player.x, EYE, player.z), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(player.pitch, player.yaw, 0, "YXZ")), fov: walkFov() };
}

// Moves the camera along an arc. Long moves rise and swing toward the open middle of the room.
function fly(pose, seconds, then) {
  const to = { at: pose.at.clone(), quat: pose.quat || facing(pose.at, pose.look), fov: pose.fov || walkFov() };
  const from = { at: camera.position.clone(), quat: camera.quaternion.clone(), fov: camera.fov };
  const far = from.at.distanceTo(to.at);
  const bend = from.at.clone().lerp(to.at, 0.5);
  if (far > 1.6) {
    const k = Math.min(1, (far - 1.6) / 4);
    bend.lerp(v(-0.6, bend.y, 1.4), 0.45 * k);
    bend.y = Math.min(2.4, bend.y + 0.35 * k);
  }
  if (seconds === undefined) seconds = Math.min(1.9, 0.75 + far * 0.16);
  if (still) seconds = 0;
  tween = { from, to, bend, t: 0, seconds, then };
}
function stepTween(dt) {
  tween.t += dt;
  const { from, to, bend, seconds } = tween;
  const k = seconds ? Math.min(1, tween.t / seconds) : 1;
  const e = k * k * k * (k * (k * 6 - 15) + 10), i = 1 - e;
  camera.position.set(0, 0, 0).addScaledVector(from.at, i * i).addScaledVector(bend, 2 * i * e).addScaledVector(to.at, e * e);
  camera.quaternion.slerpQuaternions(from.quat, to.quat, e);
  camera.fov = from.fov + (to.fov - from.fov) * e;
  camera.updateProjectionMatrix();
  if (k === 1) {
    const then = tween.then;
    tween = null;
    if (then) then();
  }
}

// ---------- Modes: walk, desk, screen, card, note, golf, drone, cake, wok, easel ----------

const backLabel = { desk: "Stand up", screen: "Back to the desk", card: "Put the card back", note: "Step back", golf: "Leave the green", drone: "Land the drone", cake: "Step back", wok: "Step back", easel: "Step back", claw: "Step back", chess: "Step back" };
const bars = { desk: "deskbar", golf: "golfbar", drone: "dronebar", cake: "cakebar", wok: "wokbar", easel: "paintbar", claw: "clawbar", chess: "chessbar" };
const deskPose = () => (tall
  ? { at: v(0.36, 1.6, 0.8), look: v(0.36, 0.95, -2.2), fov: 60 }
  : { at: v(0.3, 1.36, -0.62), look: v(0.26, 1.04, -2.3), fov: 58 });

const small = () => innerWidth <= 860;
function easelPose() {
  const bar = $("paintbar").offsetHeight + 30, pal = $("palette");
  return { ...easel.view(50, small() || pal.hidden ? 0 : pal.offsetWidth + 34, small() ? bar + (pal.hidden ? 0 : pal.offsetHeight + 8) : bar), fov: 50 };
}

function poseFor(m, what) {
  if (m === "walk") return walkPose();
  if (m === "desk" || m === "card") return deskPose();
  if (m === "screen") return screenView();
  if (m === "note") return { ...notes[what], fov: walkFov() - 8 };
  if (m === "golf") return { ...golf.view(tall), fov: walkFov() };
  if (m === "drone") return { ...drone.view(tall), fov: walkFov() };
  if (m === "cake") return { ...cake.view(tall), fov: tall ? 62 : 46 };
  if (m === "wok") return { ...wok.view(tall), fov: tall ? 62 : 50 };
  if (m === "claw") return { ...claw.view(tall), fov: tall ? 62 : 50 };
  if (m === "chess") return { ...chess.view(tall), fov: tall ? 60 : 48 };
  return easelPose();
}

function setHint(text) { hint.textContent = text; }
let gameText = "";
function showGames() {
  const t = mode === "claw" ? claw.state().message || `Prizes won: ${claw.state().won}` : mode === "chess" ? chess.state().message : "";
  if (t === gameText) return;
  gameText = t;
  $("claw-status").textContent = mode === "claw" ? t : "";
  $("chess-status").textContent = mode === "chess" ? t : "";
}

function enter(next, what) {
  const was = mode;
  mode = next;
  inside = what || null;
  walkTo = null;
  clearKeys();
  golf.cancel();
  if (was === "easel") easel.brush(null);
  if (was === "cake") cake.up();
  if (was === "drone" && next !== "drone") drone.land();
  const busy = next !== "walk";
  body.classList.toggle("busy", busy);
  body.classList.toggle("at-screen", false);
  body.classList.toggle("can-move", next === "walk" || next === "drone");
  $("places").classList.remove("open");
  $("places-toggle").setAttribute("aria-expanded", "false");
  backBtn.hidden = !busy;
  backBtn.textContent = backLabel[next] || "";
  promptBtn.hidden = true;
  pcEl.inert = next !== "screen";
  for (const [m, id] of Object.entries(bars)) $(id).hidden = next !== m;
  $("lift").hidden = next !== "drone";
  $("card").hidden = true;
  $("palette").hidden = next !== "easel" || small();
  $("palette-toggle").setAttribute("aria-expanded", !$("palette").hidden);
  note.hidden = true;
  canvas.classList.toggle("painting", next === "easel" || next === "cake");
  canvas.classList.toggle("knife", next === "wok");
  setHint("");

  if (next === "drone") { drone.takeOff(); showDrone({ next: -1, outside: false, message: "" }); }
  if (next === "wok") wok.start();
  // The bench is in view while the drone takes off.
  const pose = next === "drone" ? { at: v(-3.7, 1.75, -0.4), look: v(-5.2, 1.2, -1.2), fov: walkFov() } : poseFor(next, what);
  if (was === "drone" && next === "walk") [camera.position.x, camera.position.y, camera.position.z] = leaveDrone();
  fly(pose, next === "card" ? 0.7 : undefined, () => {
    if (mode !== next) return;
    if (next === "screen") {
      body.classList.add("at-screen");
      pcEl.classList.remove("boot");
      void pcEl.offsetWidth;
      pcEl.classList.add("boot");
      pcEl.querySelector(".pc-pane.on .pc-scroll").focus({ preventScroll: true });
      markProject();
    }
    if (next === "note") {
      note.innerHTML = "<h2></h2><p></p>";
      note.firstChild.textContent = notes[what].title;
      note.lastChild.textContent = notes[what].text;
      note.hidden = false;
    }
    if (next === "golf") golf.start();
    if (next === "drone") setHint(touch ? "Stick to fly, drag to turn." : "W A S D to fly, left and right arrows to turn, up and down arrows for height.");
    if (next === "easel") setHint("Drag on the canvas to paint.");
    if (next === "cake") setHint("Pick a tool, then draw on the cake. Drag beside it to turn it.");
    if (next === "claw") setHint(touch ? "Drag to move the claw, then drop it." : "Drag or use the arrow keys to move the claw. Space drops it.");
    if (next === "chess") setHint("Click one of your cream pieces, then where it should go.");
    if (next === "card") { $("card").hidden = false; $("card").querySelector("a").focus({ preventScroll: true }); }
  });
}

// If the drone was outside, the camera starts its way back from the window.
function leaveDrone() {
  const p = camera.position;
  return p.z < -ROOM.z || Math.abs(p.x) > ROOM.x || p.y > ROOM.h ? [0, 1.9, -3.6] : [p.x, p.y, p.z];
}

// Stand at a place, facing it, then do what it does.
function go(id) {
  const p = places[id];
  if (p.spot) {
    [player.x, player.z] = p.spot;
    player.yaw = Math.atan2(player.x - p.look.x, player.z - p.look.z);
  } else {
    [player.x, player.z] = places.computer.spot;
    player.yaw = 0;
  }
  player.pitch = -0.1;
  p.run();
}

function back() {
  if (mode === "screen" || mode === "card") enter("desk");
  else if (mode !== "walk") enter("walk");
}
backBtn.addEventListener("click", back);
promptBtn.addEventListener("click", () => nearest && go(nearest));
$("card").addEventListener("click", (e) => { if (e.target === $("card")) back(); });
document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => {
  const id = b.dataset.go;
  if (id === "screen") enter("screen");
  else if (id === "computer") { go("computer"); enter("screen"); }
  else go(id);
}));
$("places-toggle").addEventListener("click", () => {
  const open = $("places").classList.toggle("open");
  $("places-toggle").setAttribute("aria-expanded", open);
});

// ---------- Bars ----------

// Keeps one button in a group pressed.
function pickOne(rootEl, button) { rootEl.querySelectorAll("button").forEach((o) => o.setAttribute("aria-pressed", o === button)); }

function showGolf(s) {
  $("golf-hole").textContent = s.hole;
  $("golf-score").textContent = s.score;
  $("golf-next").textContent = s.next;
  if (mode === "golf") setHint([s.message, s.finished].filter((x) => x && x.trim()).join(" "));
}
$("golf-next").addEventListener("click", () => golf.next());

function showDrone(s) {
  const best = s.best ? `, best ${s.best.toFixed(1)}s` : "";
  $("drone-status").textContent = s.next > 0 ? `Gate ${s.next + 1} of ${s.total}, ${s.clock.toFixed(1)}s${best}` : s.best ? `Best ${s.best.toFixed(1)}s` : "";
  $("drone-out").textContent = s.outside ? "Start the course again" : "Fly the course outside";
  $("drone-in").hidden = !s.outside;
  if (mode === "drone" && !tween) setHint(s.message || "");
}
$("drone-out").addEventListener("click", () => drone.goOutside());
$("drone-in").addEventListener("click", () => drone.goInside());

TOOLS.forEach(([id, label], i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.setAttribute("aria-pressed", i === 0);
  b.addEventListener("click", () => { cake.setTool(id); pickOne($("cake-tools"), b); });
  $("cake-tools").append(b);
});
ICINGS.forEach((c, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.innerHTML = "<i></i>";
  b.firstChild.style.background = c;
  b.setAttribute("aria-label", "Icing color " + (i + 1));
  b.setAttribute("aria-pressed", i === 1);
  b.addEventListener("click", () => { cake.setColor(c); pickOne($("cake-colors"), b); });
  $("cake-colors").append(b);
});
$("cake-ice").addEventListener("click", () => cake.ice());
$("claw-drop").addEventListener("click", () => claw.drop());
$("chess-new").addEventListener("click", () => chess.reset());
$("cake-tiers").addEventListener("change", (e) => cake.setTiers(+e.target.value));
$("cake-blow").addEventListener("click", () => cake.blow());
$("cake-undo").addEventListener("click", () => cake.undo());
$("cake-clear").addEventListener("click", () => cake.clear());

FOOD.forEach((f, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.innerHTML = `<span></span><i><b></b></i>`;
  b.firstChild.textContent = f.name;
  b.addEventListener("click", () => wok.addFood(i));
  $("wok-foods").append(b);
});
function showWok(s) {
  const cook = s.stage === "cook", slice = s.stage === "slice" || s.stage === "slide";
  $("wok-cut").hidden = !slice;
  $("wok-foods").hidden = !cook;
  $("wok-heat-label").hidden = $("wok-toss").hidden = $("wok-plate").hidden = !cook;
  $("wok-plate").disabled = !s.canPlate;
  $("wok-again").hidden = s.stage !== "done";
  [...$("wok-foods").children].forEach((b, i) => {
    const f = s.foods[i];
    b.disabled = !f.ready;
    b.firstChild.textContent = f.ready ? "Add " + f.name.toLowerCase() : f.name;
    const bar = b.querySelector("b");
    bar.style.width = Math.min(100, (f.level / 2) * 100) + "%";
    bar.style.background = f.level < 0.75 ? "#d6c9a9" : f.level <= 1.3 ? "#8fb35a" : f.level <= 1.7 ? "#e0a33a" : "#c4412c";
  });
  if (mode === "wok" && !tween) setHint(s.message);
  else if (mode === "wok" && tween) wokHint = s.message;
}
let wokHint = "";
$("wok-cut").addEventListener("click", () => wok.cut());
$("wok-toss").addEventListener("click", () => wok.toss());
$("wok-plate").addEventListener("click", () => wok.plate());
$("wok-again").addEventListener("click", () => wok.restart());
$("wok-heat").addEventListener("input", (e) => wok.setHeat(e.target.value / 100));

$("brushes").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { easel.setKind(b.dataset.brush); pickOne($("brushes"), b); }));
$("brush").addEventListener("input", (e) => easel.setSize(+e.target.value));
$("paint-undo").addEventListener("click", () => { easel.undo(); dirty = true; });
$("paint-reset").addEventListener("click", () => { easel.reset(); dirty = true; });
$("paint-save").addEventListener("click", () => easel.save());
new ResizeObserver(() => $("palette").style.setProperty("--bar-h", $("paintbar").offsetHeight + 20 + "px")).observe($("paintbar"));
$("palette-toggle").addEventListener("click", () => {
  const pal = $("palette");
  pal.hidden = !pal.hidden;
  $("palette-toggle").setAttribute("aria-expanded", !pal.hidden);
  fly(easelPose(), 0.5);
});

// ---------- Keyboard ----------

const keys = {};
function clearKeys() { Object.keys(keys).forEach((k) => (keys[k] = false)); stick.x = stick.y = 0; lift = 0; }
const moveKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "ShiftLeft"]);

addEventListener("keydown", (e) => {
  if (body.classList.contains("plain")) return;
  if (e.key === "Escape") { back(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.matches("input, select, [role=tab]") || mode === "screen" || mode === "card") return;
  if (e.target.matches("button") && e.code === "Space") return;
  if (mode === "golf" && golf.key(e.code, true)) { e.preventDefault(); return; }
  if (mode === "wok") {
    if (e.code === "ArrowLeft") wok.nudge(0.008);
    else if (e.code === "ArrowRight") wok.nudge(-0.008);
    else if (e.code === "Space" && !e.repeat) { if (wok.stage() === "cook") wok.toss(); else wok.cut(); }
    else return;
    e.preventDefault();
    return;
  }
  if (mode === "claw" && moveKeys.has(e.code)) { if (e.code === "Space") claw.drop(); else keys[e.code] = true; e.preventDefault(); return; }
  if (mode === "cake" && (e.code === "ArrowLeft" || e.code === "ArrowRight")) { cake.turn(e.code === "ArrowLeft" ? -0.08 : 0.08); e.preventDefault(); return; }
  if (e.code === "KeyE" && mode === "walk" && nearest && !tween) go(nearest);
  else if (moveKeys.has(e.code) && (mode === "walk" || mode === "drone")) {
    keys[e.code] = true;
    walkTo = null;
    e.preventDefault();
  }
});
addEventListener("keyup", (e) => {
  keys[e.code] = false;
  if (mode === "golf" && !e.target.matches("button")) golf.key(e.code, false);
});
addEventListener("blur", () => { clearKeys(); golf.cancel(); });

// ---------- Mouse and touch ----------

const ray = new THREE.Raycaster();
function aimRay(e) {
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
}
function cast(e, objects = scene.children) {
  aimRay(e);
  return ray.intersectObjects(objects, true).find((h) => h.object.isMesh && h.object.visible && !(h.object.material.transparent && h.object.material.opacity < 0.2));
}
function paintAt(e) {
  const h = cast(e, [easel.face]);
  if (h) palette.used();
  easel.brush(h ? h.uv : null);
  dirty = true;
}
function aimKnife(e) {
  aimRay(e);
  const p = ray.ray.intersectPlane(wok.plane, v(0, 0, 0));
  if (p) wok.aim(p);
}
const onCake = (e) => cast(e, cake.surfaces.filter((s) => s.visible));

let drag = null, turnDrag = 0, glide = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (drag || tween) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, kind: null };
  canvas.setPointerCapture(e.pointerId);
  glide = 0;
  if (mode === "golf") golf.down(e.clientX, e.clientY);
  if (mode === "easel") paintAt(e);
  if (mode === "wok") aimKnife(e);
  if (mode === "cake") {
    const h = onCake(e);
    drag.kind = h && cake.tool() !== "turn" ? "draw" : "turn";
    cake.down();
    if (drag.kind === "draw") cake.draw(h);
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (mode === "wok" && (e.pointerType === "mouse" || drag)) aimKnife(e);
  if (!drag) {
    if (e.pointerType === "mouse" && (mode === "walk" || mode === "desk")) {
      const h = cast(e);
      canvas.classList.toggle("pointing", !!(h && h.object.userData.place));
    }
    return;
  }
  if (e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (mode === "walk") {
    player.yaw += dx * 0.0042;
    glide = glide * 0.5 + dx * 0.0042 * 30;
    player.pitch = Math.max(-1.1, Math.min(0.9, player.pitch + dy * 0.0042));
  } else if (mode === "golf") golf.move(e.clientX, e.clientY);
  else if (mode === "easel") paintAt(e);
  else if (mode === "drone") turnDrag += dx;
  else if (mode === "claw") claw.nudge(dx * 0.0016, dy * 0.0016);
  else if (mode === "cake") {
    if (drag.kind === "draw") cake.draw(onCake(e));
    else cake.turn(dx * 0.008);
  }
});
function release(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const ended = e.type === "pointerup", click = drag.moved < 8 && ended;
  drag = null;
  if (mode === "golf") { if (ended) golf.up(); else golf.cancel(); }
  if (mode === "easel") easel.brush(null);
  if (mode === "cake") cake.up();
  if (mode === "wok" && ended) { if (wok.stage() === "cook") wok.toss(); else wok.cut(); }
  if (!click || tween) return;
  if (mode === "chess") { aimRay(e); const p = ray.ray.intersectPlane(chess.plane, v(0, 0, 0)); if (p) chess.click(p); return; }
  const h = cast(e);
  const place = h && h.object.userData.place;
  if (mode === "desk") {
    if (place === "card") enter("card");
    else if (place === "computer") enter("screen");
  } else if (mode === "walk") {
    if (place) go(place);
    else if (h && h.point.y < 0.06 && Math.abs(h.point.x) < ROOM.x && Math.abs(h.point.z) < ROOM.z) walkTo = { x: h.point.x, z: h.point.z };
  }
}
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

// Phone: a stick for moving and buttons for the drone's height
const stick = { x: 0, y: 0, id: null };
let lift = 0;
const stickEl = $("stick"), knob = stickEl.firstElementChild;
function setStick(e) {
  const r = stickEl.getBoundingClientRect();
  let x = (e.clientX - r.left - r.width / 2) / 40, y = (e.clientY - r.top - r.height / 2) / 40;
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  stick.x = x;
  stick.y = y;
  knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
}
stickEl.addEventListener("pointerdown", (e) => { stick.id = e.pointerId; stickEl.setPointerCapture(e.pointerId); walkTo = null; setStick(e); });
stickEl.addEventListener("pointermove", (e) => { if (e.pointerId === stick.id) setStick(e); });
["pointerup", "pointercancel"].forEach((t) => stickEl.addEventListener(t, () => { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ""; }));
document.querySelectorAll("[data-lift]").forEach((b) => {
  b.addEventListener("pointerdown", (e) => { lift = +b.dataset.lift; b.setPointerCapture(e.pointerId); });
  ["pointerup", "pointercancel"].forEach((t) => b.addEventListener(t, () => (lift = 0)));
});

// ---------- Walking ----------

function blocked(x, z) {
  const r = 0.28;
  if (Math.abs(x) > ROOM.x - r - 0.05 || Math.abs(z) > ROOM.z - r - 0.05) return true;
  return solids.some(([x0, x1, z0, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r);
}

const START_HINT = touch ? "Use the stick to walk. Drag to look around." : "W A S D to walk, drag to look around. Click anything to use it.";
const pace = { x: 0, z: 0 };
let moved = 0, sway = 0, turnV = 0;
function walk(dt) {
  turnV += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0) - turnV) * Math.min(1, dt * 10);
  player.yaw += turnV * 1.9 * dt;
  if (!drag && !still) { player.yaw += glide * dt; glide *= Math.exp(-dt * 7); }
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y;
  const s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x;
  let wx, wz;
  if (walkTo) {
    const dx = walkTo.x - player.x, dz = walkTo.z - player.z, d = Math.hypot(dx, dz);
    const sp = Math.min(2.6, d * 4);
    wx = d > 0.03 ? (dx / d) * sp : 0;
    wz = d > 0.03 ? (dz / d) * sp : 0;
    if (d <= 0.03) walkTo = null;
  } else {
    const k = 2.7 / Math.max(1, Math.hypot(f, s)), sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    wx = (-sin * f + cos * s) * k;
    wz = (-cos * f - sin * s) * k;
  }
  const a = 1 - Math.exp(-dt * 9);
  pace.x += (wx - pace.x) * a;
  pace.z += (wz - pace.z) * a;
  const x0 = player.x, z0 = player.z;
  if (!blocked(player.x + pace.x * dt, player.z)) player.x += pace.x * dt; else pace.x = 0;
  if (!blocked(player.x, player.z + pace.z * dt)) player.z += pace.z * dt; else pace.z = 0;
  const went = Math.hypot(player.x - x0, player.z - z0);
  if (walkTo && went < 0.0004 && Math.hypot(wx, wz) > 0.3) walkTo = null;
  bob += went * 4.6;
  sway += (Math.min(1, went / Math.max(dt, 0.001) / 2.6) - sway) * Math.min(1, dt * 7);
  if (went) { moved += went; if (moved > 1.2 && hint.textContent === START_HINT) setHint(""); }
  const pose = walkPose();
  camera.position.copy(pose.at);
  camera.quaternion.copy(pose.quat);
  if (!still) {
    camera.position.y += Math.abs(Math.sin(bob)) * 0.03 * sway;
    camera.position.x += Math.cos(player.yaw) * Math.sin(bob) * 0.012 * sway;
    camera.rotateZ(Math.sin(bob) * 0.0035 * sway);
  }
  if (camera.fov !== pose.fov) { camera.fov = pose.fov; camera.updateProjectionMatrix(); }

  nearest = null;
  let best = Infinity;
  for (const [id, p] of Object.entries(places)) {
    for (const [px, pz] of p.near || []) {
      const d = Math.hypot(player.x - px, player.z - pz);
      const ahead = -Math.sin(player.yaw) * (p.look.x - player.x) - Math.cos(player.yaw) * (p.look.z - player.z);
      if (d < p.r && d < best && ahead > 0) { best = d; nearest = id; }
    }
  }
  promptBtn.hidden = !nearest;
  if (nearest) promptBtn.textContent = places[nearest].prompt + (touch ? "" : " (E)");
}

// ---------- Small movements around the room ----------

const anim = { sash: 0, card: 0, chair: -0.75, chairV: 0, curl: 0, wave: 0 };
const cardMesh = room.desk.cards[room.desk.cards.length - 1], cardHome = cardMesh.position.clone(), cardTilt = cardMesh.rotation.x;
function toward(key, goal, rate, dt) {
  const before = anim[key];
  anim[key] = still ? goal : before + (goal - before) * (1 - Math.exp(-dt * rate));
  if (Math.abs(anim[key] - goal) < 0.0005) anim[key] = goal;
  return anim[key] !== before;
}
function roomMoves(dt) {
  time += dt;
  let busy = false;
  if (toward("sash", mode === "drone" ? 1 : 0, 2.6, dt)) {
    room.sash.position.x = anim.sash * -1.93;
    busy = true;
  }
  if (toward("card", mode === "card" ? 1 : 0, 6, dt)) {
    cardMesh.position.set(cardHome.x - anim.card * 0.3, cardHome.y + anim.card * 0.2, cardHome.z + anim.card * 0.3);
    cardMesh.rotation.set(cardTilt * (1 - anim.card), anim.card * 0.5, 0);
    busy = true;
  }
  // The chair swivels on a spring
  const goal = mode === "desk" || mode === "screen" || mode === "card" ? 0.5 : -0.75;
  if (still) anim.chair = goal;
  anim.chairV += ((goal - anim.chair) * 22 - anim.chairV * 3.4) * dt;
  anim.chair += anim.chairV * dt;
  if (Math.abs(anim.chairV) > 0.002 || Math.abs(goal - anim.chair) > 0.002) { room.desk.seat.rotation.y = anim.chair + 0.75; busy = true; }
  // The hand closes one finger after another
  const atHand = mode === "note" && inside === "hand" && !still;
  toward("curl", atHand ? 1 : 0, 4, dt);
  if (anim.curl > 0.001 || curling) {
    curling = anim.curl > 0.001;
    if (realHand) poseHand(anim.curl);
    busy = true;
  }
  // The little mech waves
  const atShelf = mode === "note" && inside === "shelf" && !still;
  toward("wave", atShelf ? 1 : 0, 4, dt);
  if (anim.wave > 0.001) {
    room.shelf.mechHead.rotation.y = anim.wave * Math.sin(time * 1.3) * 0.4;
    room.shelf.mechArms[1].rotation.x = -0.5 - anim.wave * 2.0;
    room.shelf.mechArms[1].rotation.z = anim.wave * (0.35 + Math.sin(time * 6) * 0.3);
    busy = true;
  }
  return busy;
}

// ---------- Loop ----------

const clock = new THREE.Clock();
const lastCam = new THREE.Matrix4();
let slow = 0, frames = 0, skip = false, kick = 0;

function follow(view, dt, rate) {
  const k = still ? 1 : 1 - Math.exp(-dt * rate);
  camera.position.lerp(view.at, k);
  camera.quaternion.slerp(facing(view.at, view.look), still ? 1 : 1 - Math.exp(-dt * rate * 1.25));
}

function frame() {
  requestAnimationFrame(frame);
  tick(clock.getDelta());
}

function tick(raw) {
  const dt = Math.min(raw, 0.06);
  if (body.classList.contains("plain")) { runPage(dt); return; }

  const input = { forward: 0, side: 0, up: 0, turn: 0 };
  if (mode === "drone" && !tween) {
    input.forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - stick.y;
    input.side = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x;
    input.up = (keys.ArrowUp || keys.Space ? 1 : 0) - (keys.ArrowDown || keys.ShiftLeft ? 1 : 0) + lift;
    input.turn = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0) + Math.max(-1.6, Math.min(1.6, turnDrag * 0.14));
  }
  turnDrag *= Math.exp(-dt * 18);

  let busy = golf.update(dt, mode === "golf");
  const flying = drone.update(dt, input, still);
  busy = (flying && !drone.outside()) || busy;
  busy = cake.update(dt, still) || busy;
  busy = wok.update(dt, mode === "wok", still) || busy;
  busy = roomMoves(dt) || busy;
  if (mode === "claw") claw.nudge((((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0)) * dt * 0.35, (((keys.KeyS || keys.ArrowDown) ? 1 : 0) - ((keys.KeyW || keys.ArrowUp) ? 1 : 0)) * dt * 0.35);
  busy = claw.update(dt, still) || mode === "claw" || busy;
  busy = chess.update(dt, still) || busy;
  showGames();
  if (outside.update(still ? 0 : time, dt, mode === "drone" ? drone.next() : -1, mode === "drone", still)) { lightTime(outside.night); busy = true; }

  if (tween) {
    stepTween(dt);
    if (!tween && mode === "wok" && wokHint) { setHint(wokHint); wokHint = ""; }
  } else if (mode === "walk") walk(dt);
  else if (mode === "golf") follow(golf.view(tall), dt, golf.state().state === "change" ? 2.4 : 5);
  else if (mode === "drone") {
    const out = drone.outside();
    if (drone.state().state !== "spin") follow(drone.view(tall), dt, out ? 6.5 : 4.5);
    kick += (drone.fovKick() - kick) * Math.min(1, dt * 3);
    camera.fov = walkFov() + kick;
    camera.updateProjectionMatrix();
  } else if (mode === "wok") follow(wok.view(tall), dt, 3);

  if (mode === "screen" && !tween) runPage(dt);
  if (busy || shadows) renderer.shadowMap.needsUpdate = true;
  camera.updateMatrixWorld();
  const same = camera.matrixWorld.equals(lastCam);
  // At the screen, and with reduced motion, draw only when something changes. Standing still, draw every other frame.
  if (!busy && !dirty && !shadows && same && !flying) {
    if (still || mode === "screen") return;
    skip = !skip;
    if (skip) return;
  }
  lastCam.copy(camera.matrixWorld);
  dirty = shadows = false;
  renderer.render(scene, camera);
  pageCamera.position.copy(camera.position).multiplyScalar(MM);
  pageCamera.quaternion.copy(camera.quaternion);
  pageCamera.projectionMatrix.copy(camera.projectionMatrix);
  cssRenderer.render(cssScene, pageCamera);

  // On a slow computer, draw fewer pixels.
  if (raw < 0.3) { frames++; if (raw > 0.04) slow++; }
  if (frames === 90) {
    if (slow > 55 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.7); resize(); }
    frames = slow = 0;
  }
}

function resize() {
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight);
  cssRenderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (!body.classList.contains("plain")) fitScreen();
  if (!tween && !["walk", "golf", "drone"].includes(mode)) fly(poseFor(mode, inside), 0);
  dirty = true;
}
addEventListener("resize", resize);

// ---------- Plain page or office ----------

function setPlain(on) {
  if (on) {
    if (cssObj) cssScene.remove(cssObj);
    cssObj = null;
    enter("walk");
    tween = null;
    pcEl.inert = false;
    pcEl.style.cssText = "";
    body.insertBefore(pcEl, $("hud"));
  }
  body.classList.toggle("plain", on);
  body.classList.toggle("office", !on);
  $("plain-toggle").textContent = on ? "Walk around the office" : "Read without 3D";
  scrollTo(0, 0);
  if (!on) {
    mountScreen();
    pcEl.inert = true;
    resize();
    setHint(START_HINT);
  }
}
$("plain-toggle").addEventListener("click", () => setPlain(!body.classList.contains("plain")));

enter("walk");
setPlain(false);
// index.html?read opens straight on the reading site (a link you can share)
if (new URLSearchParams(location.search).has("read")) setPlain(true);
// Come in from a little higher up
camera.position.set(0.15, 2.3, 3.75);
camera.quaternion.copy(facing(camera.position, v(0, 0.7, -2.5)));
camera.fov = walkFov() - 12;
fly(walkPose(), 2.2);
shadows = true;
body.classList.add("ready");
document.documentElement.classList.remove("loading");
document.fonts.ready.then(() => (dirty = true));
frame();

// For checking the site by hand in the browser console
window.office = { claw, chess, golf, drone, cake, wok, easel, palette, outside, player, camera, HOME, enter, go, tick, showProject, fly, setNight, room, get mode() { return mode; }, get tween() { return !!tween; }, draw: () => renderer.info.render.calls };
