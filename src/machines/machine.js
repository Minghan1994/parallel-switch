// A machine = a mesh group that can be shown/hidden, plus its lights.
// Lights don't live in the group: a hidden light drops out of three's light count, which recompiles every
// shader (a visible hitch on switching). Instead all machines' lights stay in the scene and an inactive
// machine's lights are dimmed to 0, so the light count never changes.
import * as THREE from 'three';
import { makeAdder } from '../materials.js';

// floorLights: the scene's first child (see ground.js); lightsGroup: any always-visible group
export function createMachine(name, scene, floorLights, lightsGroup) {
  const group = new THREE.Group();
  group.name = name;
  scene.add(group);
  const lights = [], outLights = [];
  const machine = {
    name, group, outLights,
    // build context handed to the machine's builders
    ctx: {
      root: group,
      add: makeAdder(group),
      // inside: a light for this machine. out: lights the floor in front of it; its intensity is the view's
      // `spill` × spillScale (see setActive / applySpill)
      light(l, { out = false, spillScale = 1 } = {}) {
        if (out) { l.userData.spillScale = spillScale; outLights.push(l); floorLights.add(l); }
        else { l.userData.base = l.intensity; lights.push(l); lightsGroup.add(l); }
        return l;
      },
    },
    setActive(on) {
      group.visible = on;
      machine.active = on;
      for (const l of lights) l.intensity = on ? l.userData.base : 0;
    },
    applySpill(spill) {
      for (const l of outLights) l.intensity = machine.active ? spill * l.userData.spillScale : 0;
    },
  };
  return machine;
}
