// Entry point: renderer, scene assembly, render loop, view buttons.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LOOK, VIEWS } from './config.js';
import { loadSheets } from './textures.js';
import { createMaterials, makeAdder } from './materials.js';
import { buildBody, buildFeet } from './machine/body.js';
import { buildCabinet } from './machine/cabinet.js';
import { buildControls } from './machine/controls.js';
import { buildDecals } from './machine/decals.js';
import { buildLights } from './lighting.js';
import { buildGround } from './ground.js';
import { batchStatic } from './batching.js';
import { createPost } from './post.js';
import { createViewController } from './views.js';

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

  const ctx = { root: scene, add: makeAdder(scene), mat: createMaterials() };
  buildBody(ctx);
  buildFeet(ctx);
  buildCabinet(ctx);
  buildControls(ctx);
  buildDecals(ctx);
  const outLights = buildLights(scene, floorLights);
  const { floor, grid } = buildGround(scene, outLights);
  batchStatic(scene);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, LOOK.camDistance + 60);
  const target = new THREE.Vector3();
  const post = createPost(renderer, scene, camera);
  const startView = new URLSearchParams(location.search).get('view') in VIEWS ? new URLSearchParams(location.search).get('view') : 'front';   // ?view=parallel opens in Parallel
  const views = createViewController(VIEWS[startView], () => reducedMotion.matches ? 0 : LOOK.transitionMs);

  let sceneDirty = true;
  function resize() {
    const a = innerWidth / innerHeight, h = Math.max(LOOK.viewHalfHeight, LOOK.viewMinHalfWidth / a);
    Object.assign(camera, { left: -h * a, right: h * a, top: h, bottom: -h });
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight);
    sceneDirty = true;
  }

  function applyPose(v) {
    target.set(...v.t);
    const r = LOOK.camDistance;
    camera.position.set(
      target.x + r * Math.sin(v.az) * Math.cos(v.el),
      target.y + r * Math.sin(v.el),
      target.z + r * Math.cos(v.az) * Math.cos(v.el));
    camera.lookAt(target);
    camera.zoom = v.zoom;
    camera.updateProjectionMatrix();
    grid.material.opacity = v.grid;
    floor.material.roughness = v.rough;   // soft reflection in Front (grazing angle mirrors hard), punchy in Parallel
    for (const l of outLights) l.intensity = v.spill;
  }

  document.body.appendChild(renderer.domElement);
  addEventListener('resize', resize);
  resize();

  renderer.setAnimationLoop(now => {
    const { pose, moving } = views.sample(now);
    if (moving || sceneDirty) {           // the frame that lands on the end pose renders too
      applyPose(pose);
      post.renderScene();
      sceneDirty = moving;
    }
    post.present(now);
    statusEl.hidden = true;
  });

  const buttons = document.querySelectorAll('.switch button');
  buttons.forEach(x => x.setAttribute('aria-pressed', x.dataset.view === startView));
  buttons.forEach(b => b.addEventListener('click', () => {
    views.go(VIEWS[b.dataset.view], performance.now());
    sceneDirty = true;
    buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
}

start().catch(err => {
  console.error(err);
  statusEl.textContent = /webgl/i.test(err.message) ? 'This page needs WebGL, which this browser could not start.' : `Could not load the scene: ${err.message}`;
  statusEl.classList.add('error');
  statusEl.hidden = false;
});
