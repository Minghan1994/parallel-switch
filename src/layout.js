// Machine layout: positions were measured off the reference photo in px and are mapped to metres here.
// The body spans px x 30..1000, y 25..1455 → 1.2 m wide.

export const S = 1.2 / 970;          // metres per reference px
export const FEET = 0.08;            // clearance under the cabinet: tall enough that the levelling feet read at scene scale
export const X = px => (px - 515) * S;
export const Y = py => (1455 - py) * S + FEET;
export const L = px => px * S;

// body
export const W = 1.2, H = L(1430), D = 0.75;
export const ZF = D / 2;             // front face
export const BCY = FEET + H / 2;     // body centre height
export const R = 0.035;              // body corner radius

// recessed glass cabinet (the opening's rect in the reference, px)
const GLASS_PX = { cx: 439, cy: 612, w: 738, h: 1045 };
export const GX = X(GLASS_PX.cx), GY = Y(GLASS_PX.cy), GW = L(GLASS_PX.w), GH = L(GLASS_PX.h);
export const GLASS_TOP_PX = GLASS_PX.cy - GLASS_PX.h / 2, GLASS_BOTTOM_PX = GLASS_PX.cy + GLASS_PX.h / 2;
export const T = 0.025;              // frame width round the opening
export const GD = 0.12;              // how deep the cabinet is recessed
export const backZ = ZF - GD;        // cabinet back wall
export const glassTop = GY + GH / 2, glassBottom = GY - GH / 2;
export const GLASS_Z = ZF - 0.014;   // glass pane
export const HOT_SPLIT_PX = 765;     // cold zone above, hot zone below
export const hotTop = Y(HOT_SPLIT_PX);

// shelves: 10 columns; shelf, rail and LED occupy separate depth slices and never share a face (no z-fighting)
export const COLS = 10;
export const colX = i => GX - (GW - 2 * T) / 2 + (GW - 2 * T) * (i + 0.5) / COLS;
export const railH = 0.03, railZ = ZF - 0.03, railD = 0.016;   // rail spans railZ ± railD/2
