// Texture sheets (labels, screen, stickers, material swatches) and canvas-drawn textures.
import * as THREE from 'three';

// rects detected from the sheets: [x, y, w, h] in px, optional 5th field = which image (default 'sheet')
export const SHEET = {
  // textures/sheet.webp: drink labels, screen, NFC, material swatches
  water: [18, 42, 223, 171], sports: [246, 41, 196, 173], greentea: [447, 42, 172, 172], blacktea: [624, 41, 166, 173],
  milktea: [795, 42, 170, 172], orange: [970, 42, 179, 172], hojicha: [1154, 41, 170, 173], genmai: [1329, 42, 162, 172],
  lemon: [1496, 41, 162, 173],
  cola: [17, 249, 258, 140], lemonlime: [285, 249, 257, 140], orangesoda: [550, 248, 258, 142], yogurt: [817, 248, 268, 141],
  energy: [1095, 248, 274, 142], coffee: [1383, 248, 273, 141],
  latte: [18, 411, 306, 153], corn: [341, 410, 306, 154], clam: [664, 410, 313, 154], pumpkin: [992, 410, 334, 154],
  onion: [1342, 410, 315, 154],
  screen: [67, 589, 228, 329], nfc: [355, 606, 298, 292], white: [699, 595, 291, 313], steel: [1023, 595, 295, 313],
  concrete: [1350, 595, 297, 313],
  // textures/stickers.webp: decals and extra swatches
  posterCold: [24, 28, 250, 466, 'stk'], posterHot: [288, 24, 258, 470, 'stk'],
  badgeCold: [1018, 26, 94, 98, 'stk'], badgeHot: [1122, 26, 92, 96, 'stk'],
  payment: [566, 292, 302, 174, 'stk'], howto: [884, 294, 330, 172, 'stk'], caution: [566, 484, 648, 98, 'stk'],
  recommend: [36, 508, 134, 134, 'stk'], limited: [190, 504, 136, 136, 'stk'], newItem: [346, 504, 134, 134, 'stk'],
  recycle: [32, 646, 104, 106, 'stk'], trash: [150, 646, 104, 106, 'stk'],
  pickup: [776, 610, 228, 142, 'stk'], logo: [1030, 602, 464, 152, 'stk'], bear: [1368, 284, 158, 168, 'stk'],
  perforated: [462, 766, 200, 174, 'stk'], louver: [672, 766, 208, 174, 'stk'],
};
const SOURCES = { sheet: 'textures/sheet.webp', stk: 'textures/stickers.webp' };
const images = {};

export async function loadSheets() {
  const loader = new THREE.ImageLoader();
  await Promise.all(Object.entries(SOURCES).map(async ([key, url]) => {
    try { images[key] = await loader.loadAsync(url); }
    catch { throw new Error(`could not load ${url} (open the page through a local server, not file://)`); }
  }));
}

// clear the black sheet background around a sticker: flood-fill from the crop's border through near-black
// pixels, so dark ink inside the sticker is kept
function cutout(ctx, w, h) {
  const im = ctx.getImageData(0, 0, w, h), d = im.data, seen = new Uint8Array(w * h), st = [];
  const dark = i => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) < 40;
  for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
  while (st.length) {
    const p = st.pop();
    if (seen[p] || !dark(p)) continue;
    seen[p] = 1; d[p * 4 + 3] = 0;
    const x = p % w;
    if (x > 0) st.push(p - 1);
    if (x < w - 1) st.push(p + 1);
    if (p >= w) st.push(p - w);
    if (p < w * (h - 1)) st.push(p + w);
  }
  ctx.putImageData(im, 0, 0);
}

// A sheet rect as a texture (cached). repeat: number or [x, y] for tiling swatches; cut: drop the black background.
// texture.userData.aspect = width / height of the crop.
const crops = {};
export function crop(name, { srgb = true, repeat = null, cut = false } = {}) {
  const key = [name, srgb, repeat, cut].join(':');
  if (crops[key]) return crops[key];
  if (!SHEET[name]) throw new Error(`unknown sheet rect "${name}"`);
  const [x, y, w, h, src = 'sheet'] = SHEET[name], I = cut ? 0 : 3;   // swatches: inset a few px so no black border bleeds in
  if (!images[src]) throw new Error('crop() called before loadSheets()');
  const c = document.createElement('canvas');
  c.width = w - 2 * I; c.height = h - 2 * I;
  const ctx = c.getContext('2d', { willReadFrequently: cut });
  ctx.drawImage(images[src], x + I, y + I, c.width, c.height, 0, 0, c.width, c.height);
  if (cut) cutout(ctx, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {                      // swatches aren't seamless; mirroring hides the seams
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.repeat.set(...(Array.isArray(repeat) ? repeat : [repeat, repeat]));
  }
  t.userData.aspect = c.width / c.height;
  return (crops[key] = t);
}

// canvas texture for printed text / gradients: draw(ctx, w, h) paints onto a canvas of the given pixel size
export function printed(pw, ph, draw) {
  const c = document.createElement('canvas');
  c.width = pw; c.height = ph;
  draw(c.getContext('2d'), pw, ph);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
