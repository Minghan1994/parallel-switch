// What's on display. Each row: rail height (reference px), zone, product kind and size, prices, and per column
// either [label, liquid tint, cap colour] (bottles) or a label name (cans). Label names are rects in SHEET.
const W_ = 0xeaf6ff;   // water: near-clear tint

export const ROWS = [
  { rail: 352, hot: false, kind: 'bottle', h: 0.21, r: 0.039,
    prices: [130, 130, 150, 150, 150, 150, 160, 160, 160, 130], items: [
    ['water', W_, 0xffffff], ['water', W_, 0x2a7fd6], ['sports', W_, 0xffffff], ['sports', W_, 0xffffff],
    ['greentea', 0xa8cf5a, 0x7cc04a], ['greentea', 0xa8cf5a, 0x7cc04a], ['blacktea', 0xc0662a, 0xffffff],
    ['milktea', 0xdcbf94, 0xffffff], ['milktea', 0xdcbf94, 0xffffff], ['water', W_, 0x4caf50]] },
  { rail: 540, hot: false, kind: 'can', h: 0.17, r: 0.034,
    prices: [150, 150, 150, 150, 150, 150, 200, 200, 100, 160], items:
    ['cola', 'cola', 'lemonlime', 'orangesoda', 'yogurt', 'yogurt', 'energy', 'energy', 'coffee', 'latte'] },
  { rail: 730, hot: false, kind: 'bottle', h: 0.19, r: 0.038,
    prices: [160, 160, 170, 170, 150, 150, 150, 160, 160, 130], items: [
    ['orange', 0xf5a623, 0xffffff], ['orange', 0xf5a623, 0xffffff], ['latte', 0x8a5a33, 0xffffff], ['coffee', 0x2a1a10, 0x222222],
    ['hojicha', 0xc06020, 0xffffff], ['genmai', 0xc2a040, 0xffffff], ['genmai', 0xc2a040, 0xffffff],
    ['lemon', 0xf2d500, 0x1a4fd0], ['lemon', 0xf2d500, 0x1a4fd0], ['water', W_, 0x4caf50]] },
  { rail: 925, hot: true, kind: 'can', h: 0.16, r: 0.034,
    prices: [150, 150, 150, 150, 160, 140, 140, 140, 140, 150], items:
    ['coffee', 'coffee', 'latte', 'latte', 'blacktea', 'greentea', 'hojicha', 'milktea', 'milktea', 'coffee'] },
  { rail: 1100, hot: true, kind: 'can', h: 0.15, r: 0.035,
    prices: [150, 150, 160, 160, 160, 160, 150, 150, 150, 160], items:
    ['corn', 'corn', 'clam', 'clam', 'pumpkin', 'pumpkin', 'onion', 'onion', 'corn', 'clam'] },
];
