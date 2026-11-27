// Post: scene -> bloom -> output into an offscreen target; a film pass (vignette + grain, which changes every
// frame) draws that to the canvas. When the camera is still only the film pass reruns, not the 3D scene.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { LOOK } from './config.js';

export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.renderToScreen = false;
  composer.addPass(new RenderPass(scene, camera));
  const { strength, radius, threshold } = LOOK.bloom;
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), strength, radius, threshold));
  composer.addPass(new OutputPass());

  const { edge, from, to } = LOOK.vignette;
  const film = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, seed: { value: 0 }, aspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float seed, aspect; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        vec2 d = (vUv - 0.5) * vec2(aspect, 1.0);
        c.rgb *= mix(${edge.toFixed(3)}, 1.0, smoothstep(${to.toFixed(3)}, ${from.toFixed(3)}, length(d)));   // vignette: gentle, starts past the subject
        c.rgb += (hash(gl_FragCoord.xy) - 0.5) * ${LOOK.grain.toFixed(3)};                                   // grain, new pattern every frame
        gl_FragColor = c;
      }`,
  });
  const quad = new FullScreenQuad(film);

  return {
    renderScene: () => composer.render(),
    setSize(w, h) { composer.setSize(w, h); film.uniforms.aspect.value = w / h; },
    // draw the last rendered scene to the canvas with fresh grain
    present(now) {
      film.uniforms.tDiffuse.value = composer.readBuffer.texture;
      film.uniforms.seed.value = (now * 0.001) % 10;
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
  };
}
