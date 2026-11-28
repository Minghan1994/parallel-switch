// Crane machine layout: measured off the front view of the reference (px), mapped to metres.
// The front spans px x 83..500 (0.86 m wide), y 60 (top) .. 905 (floor, under the casters).
export const S = 0.86 / 417;
export const X = px => (px - 291.5) * S;
export const Y = py => (905 - py) * S;

export const W = 0.86, D = 0.62, ZF = D / 2;
export const CASTER_H = Y(880);      // underside of the body
export const BASE_H = 0.03;          // darker base trim
export const LOWER_TOP = Y(560);     // top of the lower body = floor of the prize pit
export const CAB_TOP = Y(172);       // top of the glass cabinet
export const TOP = Y(60);
export const CAB_H = CAB_TOP - LOWER_TOP, LOWER_H = LOWER_TOP - CASTER_H, MARQUEE_H = TOP - CAB_TOP;
export const P = 0.04;               // corner post size
export const IN_W = W - 2 * P, IN_D = D - 2 * P;   // inside of the cabinet

// prize drop hole in the pit's front-left corner, against the glass
export const HOLE = { size: 0.2, guardH: 0.13 };
HOLE.x = -(W / 2 - P) + HOLE.size / 2;
HOLE.z = ZF - P + 0.012 - HOLE.size / 2;

// prize door on the lower front, under the hole. Behind it a bay inside the body, wider than the door so it
// reaches under the hole, and a shaft from the hole down into it. Boxes are [x0, x1, y0, y1, z0, z1].
export const BAY = { cx: -0.245, cy: Y(758), w: 0.235, h: Y(683) - Y(833), b: 0.026 };
BAY.iw = BAY.w - 2 * BAY.b; BAY.ih = BAY.h - 2 * BAY.b;
BAY.cavity = [-(W / 2 - P), -0.15, BAY.cy - BAY.ih / 2, BAY.cy + BAY.ih / 2, 0.07, ZF - 0.015];
BAY.door = [BAY.cx - BAY.iw / 2, BAY.cx + BAY.iw / 2, BAY.cavity[2], BAY.cavity[3], ZF - 0.03, ZF + 0.02];
BAY.shaft = [HOLE.x - HOLE.size / 2, HOLE.x + HOLE.size / 2, BAY.cavity[3] - 0.01, LOWER_TOP + 0.01,
             HOLE.z - HOLE.size / 2, HOLE.z + HOLE.size / 2];

// palette: pearl white body, cyan and pink neon, dark control pod
export const BODY = 0xf1f2f0, CYAN = 0x3fe6ff, PINK = 0xff5fc4, POD = 0x1a2029, CREAM = 0xfff2d6;
