// Entry point: renderer, scene assembly, render loop, view and machine buttons.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LOOK, VIEWS } from './config.js';
import { loadSheets } from './textures.js';
import { createMachine } from './machines/machine.js';
import { buildVending } from './machines/vending/index.js';
import { buildCrane } from './machines/crane/index.js';
import { buildSharedLights } from './lighting.js';
import { buildGround } from './ground.js';
import { batchStatic } from './batching.js';
import { createPost } from './post.js';
import { createViewController } from './views.js';

const BUILDERS = { vending: buildVending, crane: buildCrane };
const params = new URLSearchParams(location.search);
const pick = (key, options, fallback) => params.get(key) in options ? params.get(key) : fallback;
const statusEl = document.getElementById('status');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function createRenderer() {
  const renderer = new THREE.WebGLRenderer();   // no MSAA: the scene renders into the composer's targets, the canvas only gets a fullscreen quad
  renderer.setPixelRatio(Math.min(devicePixelRatio, LOOK.pixelRatioMax));
  renderer.transmissionResolutionScale = LOOK.transmissionScale;   // needs three >= 0.172
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // nothing moves, so the shadow maps are rendered once instead of every frame
  // (set renderer.shadowMap.needsUpdate = true after moving a light or object)
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  return renderer;
}

function createScene(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(0x000000, LOOK.camDistance + LOOK.fog.start, LOOK.camDistance + LOOK.fog.end);
  // faint studio env so paint / metal / glass get real reflections without lighting the dark
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environmentIntensity = LOOK.envIntensity;
  return scene;
}

async function start() {
  const renderer = createRenderer();   // throws if WebGL is unavailable
  await loadSheets();

  const scene = createScene(renderer);
  const floorLights = new THREE.Group();   // first child: the floor shader relies on these lights coming first
  scene.add(floorLights);

  const machineLights = new THREE.Group();
  scene.add(machineLights);
  const machines = {};
  for (const [name, build] of Object.entries(BUILDERS)) {
    const m = machines[name] = createMachine(name, scene, floorLights, machineLights);
    m.play = build(m.ctx);   // the crane returns its play controller (crane/play.js)
    batchStatic(m.group);
  }
  buildSharedLights(scene);
  const outLights = Object.values(machines).flatMap(m => m.outLights);
  const { floor, grid } = buildGround(scene, outLights);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, LOOK.camDistance + 60);
  const target = new THREE.Vector3();
  const post = createPost(renderer, scene, camera);
  // layers for post.js's split render: 1 = what the play moves, 2 = see-through (drawn after it, over it);
  // lights on every layer, or a layer-filtered render would see a different set and recompile every shader
  for (const r of machines.crane.play.movers) r.traverse(o => o.layers.set(1));
  scene.traverse(o => {
    if (o.isLight) o.layers.enableAll();
    else if (o.material && [].concat(o.material).some(m => m.transparent) && o.layers.mask === 1) o.layers.set(2);
  });
  const startView = pick('view', VIEWS, 'front');            // ?view=parallel
  let machine = pick('machine', BUILDERS, 'vending');        // ?machine=crane
  const views = createViewController(VIEWS[startView], () => reducedMotion.matches ? 0 : LOOK.transitionMs);

  const playEl = document.querySelector('.switch.play'), playButton = playEl.querySelector('button');
  let sceneDirty = true;
  function resize() {
    const a = innerWidth / innerHeight, h = Math.max(LOOK.viewHalfHeight, LOOK.viewMinHalfWidth / a);
    Object.assign(camera, { left: -h * a, right: h * a, top: h, bottom: -h });
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight);
    sceneDirty = true;
  }

  function applyPose(v) {
    // how far the camera has tilted from Front towards Parallel: blends in the per-machine Parallel tweaks
    const k = THREE.MathUtils.clamp((v.el - VIEWS.front.el) / (VIEWS.parallel.el - VIEWS.front.el), 0, 1);
    target.set(...v.t);
    const pt = LOOK.parallelTarget[machine];
    if (pt) target.lerp(new THREE.Vector3(...pt).sub(new THREE.Vector3(...VIEWS.parallel.t)).add(target), k);
    const r = LOOK.camDistance;
    camera.position.set(
      target.x + r * Math.sin(v.az) * Math.cos(v.el),
      target.y + r * Math.sin(v.el),
      target.z + r * Math.cos(v.az) * Math.cos(v.el));
    camera.lookAt(target);
    // per-machine Parallel zoom. Landscape only: portrait screens already zoom out to fit the width
    camera.zoom = v.zoom * THREE.MathUtils.lerp(1, innerWidth >= innerHeight ? LOOK.parallelZoom[machine] ?? 1 : 1, k);
    camera.updateProjectionMatrix();
    grid.material.opacity = v.grid;
    floor.material.roughness = v.rough;   // soft reflection in Front (grazing angle mirrors hard), punchy in Parallel
    for (const m of Object.values(machines)) m.applySpill(v.spill);
  }

  function showMachine(name) {
    machine = name;
    for (const m of Object.values(machines)) m.setActive(m.name === name);
    post.setBloom(...(LOOK.bloom[name] ?? [LOOK.bloom.strength]));
    playEl.hidden = !machines[name].play;
    if (name !== 'crane') machines.crane.play.stop();   // hidden: no point drawing the rest of it
    renderer.shadowMap.needsUpdate = true;
    sceneDirty = true;
  }
  // render once with every machine shown, so each one's shaders are compiled and its textures uploaded
  // now, not on the first switch (that froze for ~2 s). compile() alone doesn't upload textures.
  for (const m of Object.values(machines)) m.setActive(true);
  applyPose(views.sample(0).pose);
  post.renderScene();
  showMachine(machine);

  // switching machines dips to black and back; the swap happens at the darkest point
  let fadeT0 = -Infinity, pending = null;
  function fadeLevel(now) {
    const f = Math.min(1, (now - fadeT0) / LOOK.machineFadeMs);
    if (pending && f >= 0.5) { showMachine(pending); pending = null; }
    const k = Math.abs(1 - 2 * f);
    return k * k * (3 - 2 * k);
  }

  document.body.appendChild(renderer.domElement);
  addEventListener('resize', resize);
  resize();

  renderer.setAnimationLoop(now => {
    const fade = fadeLevel(now);
    const { pose, moving } = views.sample(now);
    const play = machines.crane.play, playing = play.active;
    if (moving || sceneDirty || playing) {   // the frame that lands on the end pose renders too
      // a full frame takes ~0.1-0.2 s on an M1 (the plush fur, the area lights). While only the claw and bear
      // move, the rest is drawn once and reused (post.js)
      post.setSplit(playing && !moving && !sceneDirty);
      applyPose(pose);
      play.update(now);
      post.renderScene();
      sceneDirty = moving;
    }
    playButton.disabled = play.active;
    post.present(now, fade);
    statusEl.hidden = true;
  });

  const viewButtons = document.querySelectorAll('[data-view]');
  viewButtons.forEach(x => x.setAttribute('aria-pressed', x.dataset.view === startView));
  viewButtons.forEach(b => b.addEventListener('click', () => {
    views.go(VIEWS[b.dataset.view], performance.now());
    sceneDirty = true;
    viewButtons.forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
  playButton.addEventListener('click', () => machines.crane.play.start(performance.now()));
  const playAt = Number(params.get('playAt') ?? NaN);
  if (Number.isFinite(playAt)) machines.crane.play.start(0, playAt);   // debug: ?playAt=6.4 freezes the play there
  const machineButtons = document.querySelectorAll('[data-machine]');
  machineButtons.forEach(x => x.setAttribute('aria-pressed', x.dataset.machine === machine));
  machineButtons.forEach(b => b.addEventListener('click', () => {
    const name = b.dataset.machine;
    machineButtons.forEach(x => x.setAttribute('aria-pressed', x === b));
    if (name === (pending ?? machine)) return;
    if (reducedMotion.matches) { showMachine(name); return; }
    if (!pending) fadeT0 = performance.now();   // a second click mid-fade just changes the destination
    pending = name;
  }));
}

start().catch(err => {
  console.error(err);
  statusEl.textContent = /webgl/i.test(err.message) ? 'This page needs WebGL, which this browser could not start.' : `Could not load the scene: ${err.message}`;
  statusEl.classList.add('error');
  statusEl.hidden = false;
});
