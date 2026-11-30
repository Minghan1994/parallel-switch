// Every look-and-feel knob in one place. Units: metres, radians, milliseconds; light values are three.js intensities.
import * as THREE from 'three';

export const COLD = new THREE.Color(0xc9efff);   // cold-drink zone light
export const HOT = new THREE.Color(0xffa850);    // hot-drink zone light

export const LOOK = {
  pixelRatioMax: 2,
  // the transmissive bottles re-render the scene into a texture every frame (the main frame cost);
  // half resolution halves it, and the backlight seen through a small bottle is soft anyway
  transmissionScale: 0.5,
  envIntensity: 0.02,        // body is lit almost only by this + the moon: keep both low so the display dominates
  // camera distance from its look-at point. Ortho, so it doesn't change size; 60 m out lets Front's ~1 deg tilt
  // see floor all the way down to the bottom edge of the screen
  camDistance: 60,
  viewHalfHeight: 1.65,      // half-height of the view in metres at zoom 1
  viewMinHalfWidth: 0.85,    // portrait screens zoom out so the 1.2 m machine keeps a margin either side
  // black distance fog, in metres beyond the look-at point: the floor fades into the night instead of ending
  // in a hard horizon line behind the machine when Front is tilted
  fog: { start: 3, end: 14 },

  display: {
    wall: 0.95,              // light-box back wall
    wallFloor: 0.25,         // back wall brightness at the bottom of each shelf, relative to just under its strip
    label: 0.12,             // label self-glow; low so each row grades top-down from its strip
    priceStrip: 0.55,
    stripGlow: 2.5,          // the LED strip meshes themselves
    shelfStrip: 6,           // the area light each strip throws onto its row
    innerFill: 0.5,          // weak fill from the glass inwards, so labels facing the glass aren't in shadow
    screen: 1.1,
  },
  faceFill: 0.12,            // cold fill on the machine's face
  moon: 0.04,
  lamp: 6.5,                 // off-screen street lamp
  bloom: { strength: 0.35, radius: 0, threshold: 0.9, crane: [0.16, 0.35] },   // crane: [strength, radius], a softer, smoother halo for the neon (radius 0 builds it from the half-res mip, which frays thin tubes)   // radius 0: tight glow; wider spreads the display into a disc
  vignette: { edge: 0.65, from: 0.55, to: 1.25 },        // brightness at the corners; falloff start / end radius
  grain: 0.07,

  transitionMs: 1200,
  machineFadeMs: 500,        // dip to black when switching machines
  parallelZoom: { crane: 1.3 },   // per machine: extra zoom in Parallel (the slim crane looked small there)
  // per machine: Parallel look-at point, when the view's own (set for the vending machine) leaves it off-centre.
  // The crane sits at the origin; this puts it mid-screen (the old point framed it right of centre, cut off on phones)
  parallelTarget: { crane: [0.05, 0.95, 0.05] },
};

// Camera poses. Every numeric field (and each element of an array field) is interpolated during a transition.
//   az / el: camera azimuth / elevation; zoom; t: look-at point
//   grid: grid opacity; rough: floor roughness; spill: strength of the light the glass throws on the floor
export const VIEWS = {
  // Front looks down ~1 deg: still reads as a flat elevation, but the floor and its reflection show as a strip.
  // Never exactly 0: dead-on, three's area-light specular (LTC) degenerates and Front renders darker.
  // Grid hidden: edge-on it packs into stripes. Rougher floor: at a grazing angle a glossy one mirrors hard.
  front:    { az: 0,           el: 0.015,       zoom: 1.0,  t: [0, 0.97, 0.45], grid: 0, rough: 0.5,  spill: 4.5 },
  parallel: { az: Math.PI / 4, el: Math.PI / 6, zoom: 0.81, t: [0.1, 0.95, 0.3], grid: 1, rough: 0.34, spill: 6.5 },
};
