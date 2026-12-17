/* Shaurya's robotic hand, from the real Fusion files (the "Hand Comp" project).
   models/hand.glb holds the forearm, wrist, palm, four fingers and thumb. Each joint turns
   about the axis it has in Fusion. */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

let loading = null;
const load = () => (loading ??= new GLTFLoader().loadAsync("models/hand.glb"));

// A hand you can pose. Every call makes its own copy.
export async function makeHand() {
  const { scene } = await load();
  const root = scene.clone(true);
  root.updateMatrixWorld(true);
  const q = new THREE.Quaternion();
  const find = (name) => root.getObjectByName(name);
  const part = (name) => {
    const node = find(name);
    return { node, axis: new THREE.Vector3(...node.userData.axis).normalize(), cad: node.userData.cad || 0 };
  };
  const fingers = [0, 1, 2, 3].map((i) => ({ spread: part(`finger${i}_spread`), joints: [0, 1, 2].map((k) => part(`finger${i}_${k}`)) }));
  fingers.push({ thumb: true, spread: part("thumb_spread"), joints: [0, 1].map((k) => part(`thumb_${k}`)) });
  const turn = ({ node, axis }, angle) => node.quaternion.copy(q.setFromAxisAngle(axis, angle));

  // Every loose piece, with the way it goes when the hand is taken apart
  const hand = find("hand");
  const middle = new THREE.Vector3(0, 26, 0);
  const box = new THREE.Box3(), c = new THREE.Vector3();
  const pieces = [];
  const inHand = hand.matrixWorld.clone().invert();
  const addPiece = (node) => {
    box.setFromObject(node).getCenter(c).applyMatrix4(inHand);
    pieces.push({ node, home: node.position.clone(), way: c.clone().sub(middle).multiply(new THREE.Vector3(0.75, 0.55, 1.9)) });
  };
  find("arm").children.forEach(addPiece);
  hand.children.filter((n) => /^(finger\d|thumb)$/.test(n.name)).forEach(addPiece);

  // Inside each finger: the links slide out along the finger, one gap per joint, and the
  // pieces that share a link (the pins and side plates) spread a little from its middle.
  const out = (v, d) => v.clone().normalize().multiplyScalar(d);
  const spreadOut = (node, d) => {
    const parts = node.children.filter((m) => m.isMesh);
    if (parts.length < 2) return;
    const mid = new THREE.Vector3(), cs = parts.map((m) => (m.geometry.computeBoundingBox(), m.geometry.boundingBox.getCenter(new THREE.Vector3())));
    cs.forEach((p) => mid.add(p));
    mid.divideScalar(cs.length);
    parts.forEach((m, i) => { const w = cs[i].clone().sub(mid); if (w.lengthSq() > 0.01) pieces.push({ node: m, home: m.position.clone(), way: out(w, d) }); });
  };
  fingers.forEach((f) => {
    const first = f.joints[0].node.position;
    pieces.push({ node: f.spread.node, home: f.spread.node.position.clone(), way: out(first, 1.4) });
    spreadOut(f.spread.node, 0.9);
    f.joints.forEach((j) => {
      pieces.push({ node: j.node, home: j.node.position.clone(), way: out(j.node.position, 1.7) });
      spreadOut(j.node, 1.1);
    });
  });

  return {
    root,
    // curl: how closed each finger is, 0 open to 1 closed (thumb last). spread: how far apart.
    pose(curl, spread = 0) {
      fingers.forEach((f, i) => {
        const k = curl[i];
        f.joints.forEach((j, n) => turn(j, -j.cad + (f.thumb ? -k * [0.95, 0.9][n] : -k * [1.15, 1.45, 1.0][n])));
        turn(f.spread, f.thumb ? spread * 0.35 : 0.183 + spread * (i - 1.5) * 0.12);
      });
    },
    apart(k) {
      pieces.forEach((p) => p.node.position.copy(p.home).addScaledVector(p.way, k));
    },
  };
}
