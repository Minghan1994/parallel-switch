// Post: scene -> bloom -> output into an offscreen target; a film pass (vignette + grain, which changes every
// frame) draws that to the canvas. When the camera is still only the film pass reruns, not the 3D scene.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { LOOK } from './config.js';

// The scene, in one of two ways. Normally: everything, like a RenderPass. Split (while only a few objects move
// and the camera is still): layer 0, the static scene, is rendered once into a cache with its depth; each frame
// copies that back and draws layer 1 (the moving objects) and layer 2 (everything see-through) over it.
class ScenePass extends Pass {
  constructor(scene, camera) {
    super();
    this.needsSwap = false;
    this.scene = scene; this.camera = camera;
    this.split = false; this.stale = true;
    this.cache = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tColor: { value: this.cache.texture }, tDepth: { value: this.cache.depthTexture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tColor, tDepth; varying vec2 vUv;
        void main() { gl_FragColor = texture2D(tColor, vUv); gl_FragDepth = texture2D(tDepth, vUv).r; }`,
      depthFunc: THREE.AlwaysDepth,   // depth test on with "always": with it off, depth isn't written
    }));
  }
  setSize(w, h) {
    this.cache.setSize(w, h);
    this.cache.depthTexture.needsUpdate = true;   // three keeps the old allocation otherwise (incomplete framebuffer)
    this.stale = true;
  }
  setSplit(on) {
    if (on && !this.split) this.stale = true;
    this.split = on;
  }
  render(renderer, writeBuffer, readBuffer) {
    const { scene, camera } = this;
    if (!this.split) {
      camera.layers.enableAll();
      renderer.setRenderTarget(readBuffer);
      renderer.clear();
      renderer.render(scene, camera);
      return;
    }
    if (this.stale) {
      camera.layers.set(0);
      renderer.setRenderTarget(this.cache);
      renderer.clear();
      renderer.render(scene, camera);
      this.stale = false;
    }
    renderer.setRenderTarget(readBuffer);
    renderer.clear();
    this.copy.render(renderer);
    // drawn over the copy: no clearing (a colour background makes three clear on every render, autoClear or not)
    const { autoClear } = renderer, { background } = scene;
    renderer.autoClear = false;
    scene.background = null;
    camera.layers.set(1);
    camera.layers.enable(2);
    renderer.render(scene, camera);
    renderer.autoClear = autoClear;
    scene.background = background;
    camera.layers.enableAll();
  }
}

export function createPost(renderer, scene, camera) {
  // MSAA on the offscreen target: without it the canvas's antialias is lost and thin bright lines (the neon) stair-step
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.renderToScreen = false;
  const scenePass = new ScenePass(scene, camera);
  composer.addPass(scenePass);
  const { strength, radius, threshold } = LOOK.bloom;
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), strength, radius, threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const { edge, from, to } = LOOK.vignette;
  const film = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, seed: { value: 0 }, aspect: { value: 1 }, fade: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float seed, aspect, fade; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        vec2 d = (vUv - 0.5) * vec2(aspect, 1.0);
        c.rgb *= mix(${edge.toFixed(3)}, 1.0, smoothstep(${to.toFixed(3)}, ${from.toFixed(3)}, length(d)));   // vignette: gentle, starts past the subject
        float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));
        c.rgb += (hash(gl_FragCoord.xy) - 0.5) * ${LOOK.grain.toFixed(3)} * (1.0 - 0.7 * smoothstep(0.35, 0.9, luma));   // grain, new pattern every frame; fainter on bright lights so their edges stay clean
        c.rgb *= fade;
        gl_FragColor = c;
      }`,
  });
  const quad = new FullScreenQuad(film);

  return {
    renderScene: () => composer.render(),
    setSplit: on => scenePass.setSplit(on),
    setBloom(s, r = radius) { bloom.strength = s; bloom.radius = r; },
    setSize(w, h) { composer.setSize(w, h); film.uniforms.aspect.value = w / h; },
    // draw the last rendered scene to the canvas with fresh grain; fade 0..1 dims to black
    present(now, fade = 1) {
      film.uniforms.fade.value = fade;
      film.uniforms.tDiffuse.value = composer.readBuffer.texture;
      film.uniforms.seed.value = (now * 0.001) % 10;
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
  };
}
