// Static batching: ~300 small meshes meant ~300 draw calls per pass, and the bottles' transmission pass draws
// the scene again. Nothing moves, so meshes sharing a material (and shadow flags) are baked into one.
// Left alone: multi-material (the CSG body), transparent (sort order matters), and anything marked userData.noBatch.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KEEP = ['position', 'normal', 'uv'];

export function batchStatic(root) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  const groups = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.userData.noBatch || Array.isArray(o.material) || o.material.transparent) return;
    const key = o.material.uuid + (o.castShadow ? ':c' : '') + (o.receiveShadow ? ':r' : '');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
      g.clearGroups();
      return g.applyMatrix4(m4.multiplyMatrices(toRoot, o.matrixWorld));
    });
    const merged = mergeGeometries(geos);
    geos.forEach(g => g.dispose());
    if (!merged) { console.warn('batching skipped a group of', list.length); continue; }
    const m = new THREE.Mesh(merged, list[0].material);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    for (const o of list) { o.removeFromParent(); o.geometry.dispose(); }
    root.add(m);
  }
}
