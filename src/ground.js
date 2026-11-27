// Floor and grid.
import * as THREE from 'three';
import { std } from './materials.js';
import { crop } from './textures.js';

const RECT_LOOP = 'i < NUM_RECT_AREA_LIGHTS';

// The floor covers most of the screen and was paying for every area light per pixel; it only needs the glass's
// outward ones (the shelf strips and inner fills are inside the cabinet). three can't exclude lights per
// material, so this shader stops its rect-light loop after the first `outLights.length`. three orders lights by
// scene traversal, so those must come first: they live in a group that is the scene's first child.
export function buildGround(scene, outLights) {
  const rects = [];
  scene.traverse(o => o.isRectAreaLight && rects.push(o));
  console.assert(outLights.every((l, i) => rects[i] === l), 'floor light limit: outward lights must come first in the scene');
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(RECT_LOOP)) console.warn('floor light limit: three chunk changed, floor gets all lights');

  // 140 m: wide enough that Front's far-away camera sees floor down to the bottom edge; fog hides the far edge
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), std({ color: 0x2a2a2c, roughness: 0.5, map: crop('concrete', { repeat: 93 }) }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.userData.noBatch = true;     // its material is driven per view and has a custom shader
  floor.material.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>',
      THREE.ShaderChunk.lights_fragment_begin.replace(RECT_LOOP, 'i < ' + outLights.length));
  };
  floor.material.customProgramCacheKey = () => 'floor-outward-rects-only';
  scene.add(floor);

  const grid = new THREE.GridHelper(30, 120, 0x2a2a2e, 0x1c1c20);
  grid.position.y = 0.001;
  // faded by the view (opacity 0 in Front). Never toggled invisible: that would compile its shader on the
  // first click and hitch the transition
  grid.material.transparent = true;
  scene.add(grid);

  return { floor, grid };
}
