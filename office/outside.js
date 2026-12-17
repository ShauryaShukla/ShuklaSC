/* The world outside the window. The office is one floor high up inside a giant mech, a
   highrise that stands in a sea of clouds with other mechs around it. Two times of day:
   sunset (the sun just above the clouds, an orange and purple sky) and night (lights on,
   stars, a neon city breathing under the clouds). The drone course is out here too. */

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { drawn, seeded, put, group, slabGeo } from "./kit.js";
import { panels, buildCrowd, updateCrowd } from "./mechs.js";

export const CLOUD_Y = -42;
const CITY_Y = -170;

// What the drone would hit below it: the ledge under the window, else the cloud tops
export function groundAt(x, z) {
  if (Math.abs(x) < 8.4 && z < -5.2 && z > -10.4) return -0.55;
  return CLOUD_Y + 3;
}

// The course: each gate is [x, z, height]. It runs out in front of the mech's chest.
const PATH = [[0, -15, 2.6], [-13, -27, 3], [-23, -45, 5], [-5, -62, 4.2], [15, -70, 6.5], [31, -54, 4], [25, -35, 2.4], [12, -27, 5.5], [4, -16, 2.4]];
export const GATES = PATH.map(([x, z, h], i) => {
  const a = PATH[Math.max(0, i - 1)], b = PATH[Math.min(PATH.length - 1, i + 1)];
  return { x, y: h * 2.2 - 5, z, h, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
});
export const GATE_R = 1.7;
export const trees = [];       // kept for the drone: nothing tall stands on the course now

// The host mech's solid parts, [min x, max x, min y, max y, min z, max z], for the drone
const HULL = [
  [-19.5, 19.5, -45, 18, -5.6, 24],      // chest, waist and back pack
  [-19.5, 19.5, 8, 16.5, -9.6, -5.6],    // chest plates
  [-9.3, 9.3, 3.9, 4.9, -7.8, -5.6],     // brow over the window
  [-9.6, -8.4, -1, 4.8, -9.3, -5.6], [8.4, 9.6, -1, 4.8, -9.3, -5.6],   // fins beside it
  [-34, -16, 5, 21, -4, 13], [16, 34, 5, 21, -4, 13],                   // shoulders
  [-32.5, -22.5, -45, 8, -2, 9], [22.5, 32.5, -45, 8, -2, 9],           // arms
  [-5.5, 5.5, 16, 31, -3, 9],            // head
];
export function blocks(x, y, z) {
  if (z < -4.7 && z > -5.85 && Math.abs(x) < 3 && y > 0.85 && y < 2.85) return false;   // the window itself
  return HULL.some(([x0, x1, y0, y1, z0, z1]) => x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1);
}

// ---------- Shaders ----------

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
`;

function skyMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 zenith, mid, horizon, sunColor, sunDir, moonDir; uniform float night, time;
      varying vec3 vDir;
      ${NOISE}
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horizon, mid, smoothstep(-0.02, 0.16, h));
        col = mix(col, zenith, smoothstep(0.12, 0.62, h));
        // The sun, just above the clouds, and the glow it throws on the sky
        float s = max(dot(d, sunDir), 0.0);
        col += sunColor * (pow(s, 6.0) * 0.45 + pow(s, 40.0) * 0.7) * (1.0 - night);
        col = mix(col, vec3(1.0, 0.86, 0.6) * 2.4, smoothstep(0.99935, 0.99965, s) * (1.0 - night));
        // Thin streaks of high cloud lit from below
        float streak = fbm(vec2(atan(d.x, d.z) * 3.0, h * 26.0)) * smoothstep(0.02, 0.1, h) * smoothstep(0.35, 0.12, h);
        col = mix(col, mix(sunColor * 0.9 + vec3(0.25, 0.1, 0.2), vec3(0.12, 0.12, 0.22), night), streak * 0.35);
        // Night: the moon and the stars
        float m = max(dot(d, moonDir), 0.0);
        col += vec3(0.55, 0.62, 0.85) * (pow(m, 30.0) * 0.25) * night;
        col = mix(col, vec3(0.92, 0.94, 1.0) * 1.6, smoothstep(0.99955, 0.9998, m) * night);
        vec2 q = vec2(atan(d.x, d.z), asin(clamp(h, -1.0, 1.0))) * 260.0;
        float star = step(0.996, hash(floor(q))) * smoothstep(0.04, 0.3, h) * (0.6 + 0.4 * sin(time * 2.0 + hash(floor(q)) * 40.0));
        col += vec3(star) * night * 0.9;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function cloudMaterial(u, layer) {
  return new THREE.ShaderMaterial({
    uniforms: { ...u, scale: { value: layer.scale }, cover: { value: layer.cover }, drift: { value: layer.drift }, opacity: { value: layer.opacity } },
    transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform vec3 cloudLit, cloudShade, fogColor, cityGlow, sunDir; uniform float time, night, fogNear, fogFar, scale, cover, drift, opacity;
      varying vec3 vW;
      ${NOISE}
      void main() {
        vec2 p = vW.xz * scale + vec2(time * drift, time * drift * 0.4);
        float d = fbm(p) * 0.65 + fbm(p * 2.7 - time * drift * 1.5) * 0.35;
        float c = smoothstep(cover, cover + 0.22, d);
        // Light the tops from the sun's side, darker in the folds
        float d2 = fbm(p + normalize(sunDir.xz) * 0.06) * 0.65 + fbm((p + normalize(sunDir.xz) * 0.06) * 2.7 - time * drift * 1.5) * 0.35;
        float lit = clamp((d - d2) * 5.0 + 0.55, 0.0, 1.0);
        vec3 col = mix(cloudShade, cloudLit, lit);
        // At night the city lights the clouds from below, more where they are thin
        col += cityGlow * night * (0.35 + (1.0 - c) * 0.9) * (0.8 + 0.2 * sin(time * 0.8 + p.x * 3.0));
        float dist = length(vW.xz - cameraPosition.xz);
        float f = smoothstep(fogNear, fogFar, dist);
        col = mix(col, fogColor, f);
        gl_FragColor = vec4(col, mix(c, 1.0, f) * opacity);
      }`,
  });
}

function cityMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u, fog: false,
    vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float time, cityOn;
      varying vec3 vW;
      ${NOISE}
      void main() {
        vec2 p = vW.xz;
        vec2 cell = floor(p / 36.0), f = fract(p / 36.0);
        float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
        float street = exp(-edge * 60.0);
        vec2 big = fract(p / 216.0);
        float avenue = exp(-min(min(big.x, 1.0 - big.x), min(big.y, 1.0 - big.y)) * 140.0);
        float district = hash(floor(p / 300.0));
        vec3 neon = district < 0.33 ? vec3(1.0, 0.25, 0.75) : district < 0.66 ? vec3(0.2, 0.85, 1.0) : vec3(1.0, 0.6, 0.2);
        float windows = step(0.72, hash(floor(p / 4.0))) * step(0.08, edge) * 0.55;
        float breathe = 0.65 + 0.35 * sin(time * 0.9 + hash(cell) * 6.283);
        vec3 col = neon * (street * 0.9 + avenue * 1.8) * breathe + vec3(1.0, 0.85, 0.6) * windows * (0.6 + 0.4 * hash(cell + 3.0));
        col += neon * 0.05;
        float dist = length(p - cameraPosition.xz);
        col *= cityOn * (1.0 - smoothstep(500.0, 1500.0, dist));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

// ---------- The host mech: the highrise the office is in ----------

// Boxes built in world units with their texture laid out in meters, so windows line up
function hullBox(list, w, h, d, x, y, z, tile = 32) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    const a = nx > 0.5 ? p.getZ(i) : p.getX(i), b = ny > 0.5 ? p.getZ(i) : p.getY(i);
    uv.setXY(i, a / tile, b / tile);
  }
  list.push(g);
}

// Any shape, turned and placed, with its texture laid out in meters
function part(list, geo, x, y, z, rx, ry, rz, tile) {
  const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    const u = nx > ny && nx > nz ? p.getZ(i) : p.getX(i), v = ny > nx && ny > nz ? p.getZ(i) : p.getY(i);
    uv.setXY(i, u / tile, v / tile);
  }
  list.push(g);
}

function hullTextures() {
  const rnd = seeded(91), S = 1024, lit = [];
  const map = drawn(S, S, (g) => {
    g.fillStyle = "#8a8f8d";
    g.fillRect(0, 0, S, S);
    const fl = S / 10, win = S / 16;                     // 10 floors and 16 windows per 32 m
    for (let y = 0; y < 10; y++) {
      g.fillStyle = "#5d6463";
      g.fillRect(0, y * fl + fl * 0.86, S, fl * 0.06);   // floor line
      for (let x = 0; x < 16; x++) {
        g.fillStyle = "#222a33";
        g.fillRect(x * win + win * 0.12, y * fl + fl * 0.28, win * 0.76, fl * 0.42);
        g.fillStyle = "rgba(255,190,140,.25)";
        g.fillRect(x * win + win * 0.12, y * fl + fl * 0.28, win * 0.76, fl * 0.06);
        lit.push(rnd());
      }
    }
    g.strokeStyle = "rgba(30,30,30,.35)";
    g.lineWidth = 2;
    for (let x = 0; x < S; x += S / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
  }, { repeat: [1, 1] });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const glow = drawn(S, S, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, S, S);
    const fl = S / 10, win = S / 16;
    let k = 0;
    for (let y = 0; y < 10; y++) for (let x = 0; x < 16; x++) {
      const r = lit[k++];
      if (r < 0.55) continue;
      g.fillStyle = r > 0.9 ? "#9fe8ff" : r > 0.8 ? "#ffd59a" : "#ffb870";
      g.globalAlpha = 0.5 + (r - 0.55);
      g.fillRect(x * win + win * 0.12, y * fl + fl * 0.28, win * 0.76, fl * 0.42);
    }
    g.globalAlpha = 1;
  });
  glow.wrapS = glow.wrapT = THREE.RepeatWrapping;
  return { map, glow };
}

function buildHost(out) {
  const host = group(out);
  const { map, glow } = hullTextures();
  const hullMat = new THREE.MeshStandardMaterial({ color: "#c4bdab", map, emissiveMap: glow, emissive: "#ffffff", emissiveIntensity: 0.15, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.45 });
  const armorMat = new THREE.MeshStandardMaterial({ color: "#5d6553", map: panels(), bumpMap: panels(), bumpScale: 0.4, roughness: 0.55, metalness: 0.45, envMapIntensity: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: "#c4632f", map: panels(), roughness: 0.5, metalness: 0.25 });
  const frameMat = new THREE.MeshStandardMaterial({ color: "#26272a", map: panels(), roughness: 0.45, metalness: 0.7 });
  const hull = [], armor = [], trim = [], frame = [];
  const S = (list, w, h, d, x, y, z, top, lean, rx = 0, ry = 0, rz = 0, tile = 8) => part(list, slabGeo(w, h, d, top, lean), x, y, z, rx, ry, rz, tile);
  const C = (list, r, h, x, y, z, rx = 0, ry = 0, rz = 0) => part(list, new THREE.CylinderGeometry(r, r, h, 16), x, y, z, rx, ry, rz, 8);

  // Chest: a highrise full of windows, with a hole where the office window is
  const F = -5.5;
  hullBox(hull, 16.4, 31, 0.6, -11.3, 1.5, F);
  hullBox(hull, 16.4, 31, 0.6, 11.3, 1.5, F);
  hullBox(hull, 6.2, 14.85, 0.6, 0, -6.57, F);
  hullBox(hull, 6.2, 14.15, 0.6, 0, 9.93, F);
  for (const s of [-1, 1]) hullBox(hull, 0.6, 31, 21.6, s * 19.2, 1.5, 5.3);
  hullBox(hull, 39, 0.6, 21.6, 0, 16.7, 5.3);
  hullBox(hull, 39, 31, 0.6, 0, 1.5, 16);
  hullBox(frame, 39, 0.6, 21.6, 0, -13.7, 5.3, 8);

  // Chest armor: two big plates leaning forward over the top, a keel under the window
  for (const s of [-1, 1]) {
    S(armor, 14, 8, 3.6, s * 11.6, 12.4, F - 1.8, [0.9, 0.45], [s * 0.6, -0.9]);
    S(trim, 14.2, 0.6, 3.8, s * 11.6, 8.1, F - 1.8);
    S(armor, 6, 12, 2.4, s * 15.6, -5, F - 1.2, [0.7, 0.6], [s * -0.8, 0.3]);
    S(armor, 1.1, 5.8, 3.6, s * 9.0, 1.9, F - 1.8, [1, 0.6], [0, 0.5]);    // fins either side of the window
    S(trim, 0.4, 5.8, 0.5, s * 8.5, 1.9, F - 3.4);
  }
  S(armor, 10, 10, 2.6, 0, -6.3, F - 1.3, [1.6, 0.4], [0, -0.6], Math.PI);  // keel: a V under the window
  S(armor, 18.4, 0.9, 2.4, 0, 4.4, F - 1.2, [1, 0.6], [0, 0.4]);            // brow over the window
  S(frame, 17, 0.3, 4.6, 0, -0.7, F - 2.3);                                  // ledge under it
  for (let x = -8; x <= 8; x += 1.6) S(frame, 0.08, 1.0, 0.08, x, -0.05, F - 4.5);
  S(frame, 16.2, 0.08, 0.1, 0, 0.45, F - 4.5);

  // A narrow waist in segments, then the hip armor sinking into the clouds
  for (let i = 0; i < 3; i++) S(i % 2 ? frame : armor, 22 - i * 1.5, 4.2, 16 - i, 0, -16.5 - i * 4.2, 5, [1.08, 1.05], [0, 0]);
  S(frame, 30, 7, 18, 0, -33, 5, [0.8, 0.9], [0, 0]);
  for (const s of [-1, 1]) S(armor, 12, 14, 3, s * 10, -36, -4.5, [1.2, 1], [s * 1.5, 1.2], -0.2);

  // Shoulders: layered plates with an orange stripe and vents, on ball joints
  for (const s of [-1, 1]) {
    part(frame, new THREE.SphereGeometry(5.2, 16, 12), s * 21.5, 11, 5, 0, 0, 0, 8);
    S(armor, 13, 9, 16, s * 26.5, 16, 4.5, [0.72, 0.82], [s * 1.6, 0]);
    S(armor, 14, 3, 17, s * 26.5, 10.4, 4.5, [1, 1], [0, 0], 0, 0, s * 0.12);
    S(trim, 14.2, 0.8, 17.2, s * 26.5, 12.2, 4.5, [1, 1], [0, 0], 0, 0, s * 0.12);
    for (let i = 0; i < 3; i++) S(frame, 0.4, 4.6, 6, s * 33.2, 15.4, -1 + i * 4, [1, 0.6], [0, -0.6], 0, 0, s * -0.12);
    // Arm: upper arm, elbow, and a big armored forearm going down into the clouds
    S(frame, 6, 14, 6, s * 27.5, 1, 4.5);
    C(frame, 3.6, 7, s * 27.5, -7, 4.5, 0, 0, Math.PI / 2);
    S(armor, 9, 28, 10.5, s * 27.5, -24, 3.5, [0.82, 0.86], [0, -0.8], 0.06);
    S(trim, 9.4, 1.2, 10.9, s * 27.5, -12, 3.2, [1, 1], [0, 0], 0.06);
    S(armor, 1.2, 18, 6, s * 32.6, -22, 3.5, [0.5, 0.6], [s * 0.6, 0], 0.06);
  }

  // Neck and an angular head: a V visor, cheek sensors, two antenna fins
  C(frame, 3.2, 4, 0, 18.8, 3.5);
  S(armor, 10, 5.4, 10.5, 0, 23.4, 3, [0.72, 0.62], [0, 0.9]);
  S(armor, 6, 2.2, 4, 0, 20.8, -1.4, [0.7, 0.5], [0, 0.8], -0.2);
  S(trim, 10.2, 0.6, 10.7, 0, 21.6, 3);
  for (const s of [-1, 1]) {
    C(frame, 0.9, 2.4, s * 5.3, 23, 1.8, 0, 0, Math.PI / 2);
    S(armor, 0.5, 7, 4, s * 3.0, 28.4, 6, [0.4, 0.4], [s * 1.2, 2.5], -0.5);
  }
  // A booster pack on its back, the way the big frames carry them
  S(frame, 26, 18, 7, 0, 7, 19.5, [0.85, 0.9], [0, 0]);
  for (const s of [-1, 1]) {
    S(armor, 8, 20, 6, s * 10, 8, 21, [0.7, 0.8], [0, 0]);
    C(frame, 2.6, 5, s * 10, -4.5, 21.5);
  }

  for (const [l, m] of [[hull, hullMat], [armor, armorMat], [trim, trimMat], [frame, frameMat]]) {
    const mesh = put(host, mergeGeometries(l), m, 0, 0, 0, { cast: false, receive: false });
    mesh.raycast = () => {};
  }
  // The visor: two glowing strips in a V
  const visorMat = new THREE.MeshBasicMaterial({ color: "#ffb24a", toneMapped: false, fog: false });
  for (const s of [-1, 1]) {
    const v = put(host, new THREE.BoxGeometry(3.8, 0.55, 0.3), visorMat, s * 1.9, 23.8, -2.0, { cast: false, receive: false });
    v.rotation.z = s * -0.22;
    v.raycast = () => {};
  }
  // Booster glow, strobes on the antenna fins and shoulders
  const glows = [-1, 1].map((s) => {
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ color: "#ffb070", map: glowDot(), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    g.position.set(s * 10, -8, 21.5);
    g.scale.setScalar(9);
    host.add(g);
    return g;
  });
  const strobes = [[-5.5, 32, 9], [-27, 20.6, -3], [27, 20.6, -3], [5.5, 32, 9]].map(([x, y, z], i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: i % 3 ? "#ffffff" : "#ff3a2a", map: glowDot(), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    s.position.set(x, y, z);
    s.scale.setScalar(i % 3 ? 2 : 3);
    host.add(s);
    return s;
  });
  return { hullMat, visorMat, strobes, glows };
}

let dot = null;
function glowDot() {
  dot ??= drawn(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "#fff"); r.addColorStop(0.3, "rgba(255,255,255,.6)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  return dot;
}

// ---------- Times of day ----------

const SUNSET = {
  zenith: "#2c2350", mid: "#a2507a", horizon: "#ff9b55", sun: "#ff9a4a",
  cloudLit: "#ffb27a", cloudShade: "#6e4a6e", fog: "#c7707a", cityGlow: "#000000", cityOn: 0.1,
  fogNear: 120, fogFar: 1300,
};
const NIGHT = {
  zenith: "#03050f", mid: "#0c1230", horizon: "#2a1d48", sun: "#000000",
  cloudLit: "#5a628e", cloudShade: "#1d2340", fog: "#1a1838", cityGlow: "#6a2a7a", cityOn: 1,
  fogNear: 90, fogFar: 1100,
};
export const SUN_DIR = new THREE.Vector3(0.3, 0.11, -1).normalize();
export const MOON_DIR = new THREE.Vector3(-0.45, 0.42, -1).normalize();

export function buildOutside(scene) {
  const out = group(scene);
  const c = (h) => new THREE.Color(h);
  const u = {
    time: { value: 0 }, night: { value: 0 },
    zenith: { value: c(SUNSET.zenith) }, mid: { value: c(SUNSET.mid) }, horizon: { value: c(SUNSET.horizon) },
    sunColor: { value: c(SUNSET.sun) }, sunDir: { value: SUN_DIR }, moonDir: { value: MOON_DIR },
    cloudLit: { value: c(SUNSET.cloudLit) }, cloudShade: { value: c(SUNSET.cloudShade) }, fogColor: { value: c(SUNSET.fog) },
    cityGlow: { value: c(SUNSET.cityGlow) }, cityOn: { value: SUNSET.cityOn }, fogNear: { value: SUNSET.fogNear }, fogFar: { value: SUNSET.fogFar },
  };
  const none = { cast: false, receive: false };
  const sky = put(out, new THREE.SphereGeometry(1400, 32, 20), skyMaterial(u), 0, 0, 0, none);
  sky.renderOrder = -3;
  const city = put(out, new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), cityMaterial(u), 0, CITY_Y, -300, none);
  const clouds = [
    put(out, new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), cloudMaterial(u, { scale: 0.0042, cover: 0.22, drift: 0.006, opacity: 1 }), 0, CLOUD_Y, -300, none),
    put(out, new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), cloudMaterial(u, { scale: 0.0016, cover: 0.46, drift: 0.003, opacity: 0.55 }), 0, CLOUD_Y + 14, -300, none),
  ];
  [sky, city, ...clouds].forEach((m) => (m.raycast = () => {}));

  const host = buildHost(out);
  const crowd = buildCrowd(out, CLOUD_Y, CITY_Y);

  // ---------- Gates ----------
  const ringGeo = new THREE.TorusGeometry(GATE_R, 0.11, 10, 40);
  const no = { cast: false, receive: false };
  const gates = GATES.map((gt, i) => {
    const gg = group(out, gt.x, gt.y, gt.z, gt.yaw);
    const material = new THREE.MeshBasicMaterial({ color: "#efe6d2", toneMapped: false });
    const ring = put(gg, ringGeo, material, 0, 0, 0, no);
    const num = drawn(128, 128, (g, w, h) => {
      g.fillStyle = "#2a2018";
      g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
      g.fillStyle = "#f3ead6";
      g.font = "600 70px 'Familjen Grotesk', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(i + 1, 64, 70);
    });
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: num, toneMapped: false }));
    tag.position.set(0, GATE_R + 0.5, 0);
    tag.scale.setScalar(0.85);
    gg.add(tag);
    return { group: gg, ring, material, pop: 1 };
  });

  // Moving between sunset (0) and night (1)
  let night = 0, want = 0;
  const A = Object.fromEntries(Object.entries(SUNSET).map(([k, v]) => [k, typeof v === "string" ? c(v) : v]));
  const B = Object.fromEntries(Object.entries(NIGHT).map(([k, v]) => [k, typeof v === "string" ? c(v) : v]));
  const names = { zenith: "zenith", mid: "mid", horizon: "horizon", sun: "sunColor", cloudLit: "cloudLit", cloudShade: "cloudShade", fog: "fogColor", cityGlow: "cityGlow" };
  function applyTime() {
    u.night.value = night;
    for (const [k, n] of Object.entries(names)) u[n].value.copy(A[k]).lerp(B[k], night);
    for (const k of ["cityOn", "fogNear", "fogFar"]) u[k].value = A[k] + (B[k] - A[k]) * night;
    host.hullMat.emissiveIntensity = 0.12 + night * 1.1;
  }
  applyTime();

  return {
    group: out,
    gates,
    setNight(on) { want = on ? 1 : 0; },
    get night() { return night; },
    fogColor: () => u.fogColor.value,
    // next: which gate is next, or -1 when nobody is flying the course
    // show: whether the gates are up (only while the drone is flying)
    // Returns true while the time of day is changing
    update(t, dt, next, show, still) {
      u.time.value = t;
      let changing = false;
      if (night !== want) {
        night = still ? want : night + Math.sign(want - night) * Math.min(Math.abs(want - night), dt / 2.2);
        applyTime();
        changing = true;
      }
      updateCrowd(crowd, t, night);
      host.glows.forEach((g, i) => (g.material.opacity = (0.3 + night * 0.6) * (0.8 + 0.2 * Math.sin(t * 1.7 + i))));
      const on = [Math.sin(t * 2.6) > 0.9, Math.sin(t * 2.6 + 2) > 0.9];
      host.strobes.forEach((s, i) => (s.material.opacity = on[i ? 1 : 0] ? 0.3 + night * 0.7 : 0.04 + night * 0.1));
      gates.forEach((g, i) => {
        g.group.visible = show;
        const now = i === next;
        g.material.color.set(now ? "#f2b866" : next >= 0 && i < next ? "#7c9150" : "#efe6d2");
        g.pop = Math.min(1, g.pop + dt * 2);
        const s = 1 + (now ? Math.sin(t * 5) * 0.035 : 0) + Math.sin(g.pop * Math.PI) * 0.35;
        g.ring.scale.setScalar(s);
      });
      return changing;
    },
    passed(i) { gates[i].pop = 0; },
  };
}
