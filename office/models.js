/* Shaurya's other Fusion models, built from the real files:
   models/drink.glb (the capstone drink machine, from the shared hub with Cailan),
   models/coilgun.glb (MMET 361 lab final) and models/feeder.glb (MMET 361 project).
   Each part carries the way it moves when the model is taken apart (in cm). */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loading = {};
const loader = new GLTFLoader();

// A copy of one model you can take apart. apart(0) is put together, apart(1) is apart.
export async function makeModel(name) {
  const { scene } = await (loading[name] ??= loader.loadAsync(`models/${name}.glb`));
  const root = scene.clone(true);
  const top = root.children[0];
  const parts = top.children.map((node) => ({ node, home: node.position.clone(), way: new THREE.Vector3(...(node.userData.way || [0, 0, 0])) }));
  return {
    root,
    apart(k) {
      parts.forEach((p) => p.node.position.copy(p.home).addScaledVector(p.way, k));
    },
  };
}
