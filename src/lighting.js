// Scene lights outside the cabinet: the glass's inward/outward area lights, moon, off-screen street lamp, face fill.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { COLD, HOT, LOOK, VIEWS } from './config.js';
import { ZF, GX, GW, T, glassTop, glassBottom, hotTop } from './layout.js';

// floorLights: a group that must be the scene's first child (see ground.js). Returns the outward lights,
// whose intensity the view drives.
export function buildLights(scene, floorLights) {
  RectAreaLightUniformsLib.init();
  const outLights = [];
  const coldH = glassTop - hotTop, hotH = hotTop - glassBottom;
  for (const [y, h, color] of [[hotTop + coldH / 2, coldH, COLD], [hotTop - hotH / 2, hotH, HOT]]) {
    const inL = new THREE.RectAreaLight(color, LOOK.display.innerFill, GW - 2 * T, h);
    inL.position.set(GX, y, ZF - 0.02);
    inL.lookAt(GX, y, -5);
    scene.add(inL);
    // outward: the light the glass throws onto the floor. Always on: three's area lights are two-sided, so
    // switching this one also re-lit the cabinet interior and made the view change look like a brightness step
    const outL = new THREE.RectAreaLight(color, VIEWS.front.spill, GW - 2 * T, h);
    outL.position.set(GX, y, ZF + 0.002);
    outL.lookAt(GX, y, 5);
    floorLights.add(outL);
    outLights.push(outL);
  }

  // faint cool moonlight so the body reads and casts a soft shadow
  const moon = new THREE.DirectionalLight(0x8090b0, LOOK.moon);
  moon.position.set(-3, 6, 2);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
  scene.add(moon);

  // off-screen street lamp: only its light is in the scene. Weak, warm, soft-edged; grazes the side panel
  // and casts the machine's shadow
  const lamp = new THREE.SpotLight(0xffc98a, LOOK.lamp, 0, 0.8, 0.7, 2);
  lamp.position.set(1.3, 3.72, -0.1);
  lamp.target.position.set(0.7, 0.6, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0005;
  scene.add(lamp, lamp.target);

  // soft cold fill on the machine's face. Directional on purpose: a spot drew a visible circular pool and a
  // glare dot on the glass; a point light left a round hotspot on the floor. Parallel rays light the face
  // evenly and, arriving almost level, barely touch the floor.
  const faceFill = new THREE.DirectionalLight(COLD, LOOK.faceFill);
  faceFill.position.set(GX, 2, 5);
  faceFill.target.position.set(GX, 1, 0);
  scene.add(faceFill, faceFill.target);

  return outLights;
}
