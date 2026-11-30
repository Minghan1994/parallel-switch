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
  // textures/crane.webp: neon signs for the crane (padded a few px so the glow isn't clipped)
  cLogo: [28, 2, 950, 176, 'crane'], cHowto: [10, 178, 648, 264, 'crane'], cCaution: [658, 178, 576, 264, 'crane'],
  cPlay: [18, 442, 256, 132, 'crane'], cPrize: [566, 442, 288, 132, 'crane'], cLimited: [10, 570, 328, 124, 'crane'],
  cPopular: [1238, 570, 292, 120, 'crane'], cBear: [1258, 446, 140, 124, 'crane'], cBunny: [1398, 442, 128, 132, 'crane'],
  cHeart: [1134, 450, 120, 112, 'crane'], cSparkle: [1006, 454, 132, 112, 'crane'],
  // textures/crane-stickers.webp: white-edged die-cut stickers
  sBanner: [12, 672, 616, 176, 'crane2'], sLogo: [10, 14, 528, 180, 'crane2'], sBear: [28, 344, 204, 168, 'crane2'], sBunny: [232, 332, 172, 180, 'crane2'],
  sCat: [404, 352, 184, 156, 'crane2'], sPenguin: [584, 344, 176, 152, 'crane2'], sChick: [756, 344, 172, 152, 'crane2'],
  sStar: [922, 342, 144, 156, 'crane2'], sHeart: [1074, 368, 132, 108, 'crane2'], sPixelHeart: [1204, 368, 136, 120, 'crane2'],
  sPlanet: [1332, 352, 184, 144, 'crane2'], sShooting: [20, 512, 252, 152, 'crane2'], sCloud: [280, 512, 208, 140, 'crane2'],
  sFuji: [484, 496, 256, 160, 'crane2'], sSakura: [737, 504, 170, 152, 'crane2'], sCity: [1054, 474, 460, 188, 'crane2'],
  sSparkles: [540, 16, 184, 172, 'crane2'], sGift: [1336, 844, 192, 168, 'crane2'], sClaw: [1344, 16, 180, 172, 'crane2'],
  // textures/crane-poster-*.webp: the crane's back wall art (whole image)
  cPosterLine: [0, 0, 1024, 1536, 'posterLine'], cPosterNeon: [0, 0, 1254, 1254, 'posterNeon'],
  sChevron: [736, 60, 176, 100, 'crane2'], sStripes: [916, 80, 192, 72, 'crane2'],
  sPlay: [852, 844, 292, 168, 'crane2'], sHowtoCard: [634, 668, 464, 168, 'crane2'], sHowto: [12, 856, 304, 144, 'crane2'], sDots: [1172, 192, 188, 140, 'crane2'],
};
const SOURCES = { sheet: 'textures/sheet.webp', stk: 'textures/stickers.webp', crane: 'textures/crane.webp', crane2: 'textures/crane-stickers.webp',
  posterNeon: 'textures/crane-poster-neon.webp',
  // the line-art poster only shows with ?bg=line (see crane/cabinet.js), so only fetched then
  ...(new URLSearchParams(location.search).get('bg') === 'line' && { posterLine: 'textures/crane-poster-line.webp' }) };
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
  // then drop slivers of neighbouring stickers: small kept islands that touch the crop border
  for (let b = 0; b < w * h; b++) {
    const x0 = b % w, y0 = (b - x0) / w;
    if (seen[b] || (x0 > 0 && x0 < w - 1 && y0 > 0 && y0 < h - 1)) continue;
    const island = [], q = [b];
    seen[b] = 2;
    while (q.length) {
      const p = q.pop(), x = p % w;
      island.push(p);
      for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
        if (n >= 0 && n < w * h && !seen[n]) { seen[n] = 2; q.push(n); }
    }
    if (island.length < w * h * 0.03) for (const p of island) d[p * 4 + 3] = 0;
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
