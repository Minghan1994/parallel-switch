// Right-hand control column (screen, keypad, card reader, coins) and the pickup bin.
import * as THREE from 'three';
import { std, box, rbox } from '../../materials.js';
import { crop, printed } from '../../textures.js';
import { LOOK } from '../../config.js';
import { X, Y, L, ZF } from './layout.js';

const LEGENDS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#', '↩', '', '✓'];

export function buildControls({ add, mat }) {
  const RX = X(916);
  add(rbox(L(125), L(217), 0.02, 0.008), mat.black, RX, Y(356), ZF + 0.01);       // screen bezel
  add(new THREE.PlaneGeometry(L(108), L(160)),
      std({ color: 0x000000, emissive: 0xffffff, emissiveMap: crop('screen'), emissiveIntensity: LOOK.display.screen }), RX, Y(356), ZF + 0.0205);

  add(rbox(L(125), L(205), 0.02, 0.008), mat.black, RX, Y(597), ZF + 0.01);       // keypad
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
    if (r === 4 && c === 1) continue;
    const ok = r === 4 && c === 2;
    const kx = RX - 0.045 + c * 0.045 - (r === 4 ? (c === 0 ? -0.006 : 0.006) : 0), ky = Y(522) - r * L(38);
    add(rbox(ok ? 0.035 : 0.028, 0.024, 0.01, 0.004), ok ? mat.ok : mat.key, kx, ky, ZF + 0.022);
    // key legend, printed on the key face (glows faintly like backlit keys)
    const tex = printed(128, 110, (g, w, h) => {
      g.fillStyle = '#fff'; g.font = `600 ${ok ? 80 : 72}px system-ui, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(LEGENDS[r * 3 + c], w / 2, h / 2 + 4);
    });
    add(new THREE.PlaneGeometry(0.026, 0.022),
        std({ color: 0xffffff, map: tex, transparent: true, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.5 }),
        kx, ky, ZF + 0.0272).castShadow = false;
  }

  add(rbox(L(116), L(105), 0.025, 0.01), mat.black, X(920), Y(774), ZF + 0.012);    // contactless reader
  add(new THREE.PlaneGeometry(L(104), L(102)),
      std({ map: crop('nfc'), roughness: 0.5, emissive: 0xffffff, emissiveMap: crop('nfc'), emissiveIntensity: 0.25 }), X(920), Y(774), ZF + 0.0252);
  add(rbox(L(103), L(105), 0.03, 0.008), mat.black, X(921), Y(914), ZF + 0.015);    // card slot
  add(box(0.05, 0.005, 0.004), mat.cardLed, X(921), Y(888), ZF + 0.031);
  add(box(0.08, 0.01, 0.004), std({ color: 0x000000 }), X(921), Y(918), ZF + 0.031);
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 32), mat.steel, X(920), Y(1010), ZF + 0.006).rotation.x = Math.PI / 2;   // coin slot
  add(rbox(0.03, 0.045, 0.012, 0.006), mat.key, X(920), Y(1068), ZF + 0.006);       // coin return lever
  add(rbox(L(83), L(82), 0.02, 0.006), mat.grey, X(918), Y(1249), ZF + 0.002);      // coin return cup
  add(box(L(60), L(55), 0.01), mat.black, X(918), Y(1252), ZF + 0.01);

  // pickup bin
  add(rbox(L(553), L(160), 0.04, 0.012), mat.black, X(451), Y(1260), ZF + 0.012);
  add(rbox(L(520), L(118), 0.01, 0.008), mat.key, X(451), Y(1262), ZF + 0.034);
}
