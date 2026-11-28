// Lights shared by every machine: moon, off-screen street lamp, face fill.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { COLD, LOOK } from './config.js';

export function buildSharedLights(scene) {
  RectAreaLightUniformsLib.init();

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
  faceFill.position.set(0, 2, 5);
  faceFill.target.position.set(0, 1, 0);
  scene.add(faceFill, faceFill.target);
}
