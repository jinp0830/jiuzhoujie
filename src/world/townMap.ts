export const WORLD_W = 2560;
export const WORLD_H = 1440;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Poi {
  id: string;
  label: string;
  x: number;
  y: number;
  kind: 'talk' | 'shop' | 'job' | 'story' | 'vehicle' | 'jail';
}

/** Roofs, walls, gardens, and water. Streets, yards, bridge, and dock stay open. */
export const BLOCKS: Rect[] = [
  { x: 70, y: 250, w: 500, h: 190 },
  { x: 60, y: 250, w: 70, h: 470 },
  { x: 520, y: 250, w: 90, h: 430 },
  { x: 80, y: 690, w: 200, h: 70 },
  { x: 400, y: 690, w: 160, h: 70 },
  { x: 690, y: 210, w: 300, h: 500 },
  { x: 1110, y: 220, w: 400, h: 460 },
  { x: 1570, y: 210, w: 430, h: 470 },
  { x: 710, y: 760, w: 290, h: 230 },
  { x: 1140, y: 860, w: 190, h: 120 },
  { x: 1420, y: 860, w: 150, h: 120 },
  { x: 1640, y: 880, w: 300, h: 140 },
];

export const POIS: Poi[] = [
  { id: 'zhao', label: '赵铁山', x: 1040, y: 730, kind: 'talk' },
  { id: 'popo', label: '沈婆婆', x: 1500, y: 790, kind: 'talk' },
  { id: 'shen', label: '青禾医馆', x: 1280, y: 710, kind: 'shop' },
  { id: 'tea', label: '槐荫茶棚', x: 1420, y: 740, kind: 'shop' },
  { id: 'notice', label: '告示墙', x: 1180, y: 700, kind: 'job' },
  { id: 'dock', label: '柳溪码头', x: 2140, y: 1040, kind: 'story' },
  { id: 'manor', label: '陆家旧宅', x: 330, y: 790, kind: 'story' },
  { id: 'reeds', label: '芦苇荡', x: 1040, y: 1200, kind: 'story' },
  { id: 'yamen', label: '县衙', x: 1680, y: 760, kind: 'jail' },
  { id: 'rickshaw', label: '黄包车', x: 1220, y: 800, kind: 'vehicle' },
  { id: 'horse', label: '驿马', x: 1060, y: 940, kind: 'vehicle' },
  { id: 'stall', label: '镇街货摊', x: 1320, y: 790, kind: 'job' },
  { id: 'bun', label: '包子摊', x: 1120, y: 800, kind: 'shop' },
  { id: 'antique', label: '古玩摊', x: 1600, y: 810, kind: 'shop' },
  { id: 'inn', label: '柳溪客栈', x: 1180, y: 1040, kind: 'shop' },
  { id: 'fish', label: '码头钓位', x: 2260, y: 1100, kind: 'job' },
];

export const SPAWN = { x: 1260, y: 780 };

function inRect(x: number, y: number, rect: Rect): boolean {
  return x > rect.x && x < rect.x + rect.w && y > rect.y && y < rect.y + rect.h;
}

export function inWater(x: number, y: number): boolean {
  const onBridge = x > 1880 && x < 2320 && y > 580 && y < 750;
  const onDock = x > 2020 && x < 2380 && y > 900 && y < 1200;
  if (x > 2140 && !onBridge && !onDock) return true;
  if (y > 1360 && x > 200 && x < 1900) return true;
  if (x < 36 || y < 36 || x > WORLD_W - 36 || y > WORLD_H - 28) return true;
  return false;
}

export function blocked(x: number, y: number): boolean {
  if (inWater(x, y)) return true;
  const radius = 14;
  const samples: [number, number][] = [
    [x, y],
    [x - radius, y],
    [x + radius, y],
    [x, y - radius],
    [x, y + radius],
  ];
  return samples.some(([sx, sy]) => BLOCKS.some((rect) => inRect(sx, sy, rect)));
}

export function slideMove(x: number, y: number, dx: number, dy: number): { x: number; y: number } {
  const nextX = blocked(x + dx, y) ? x : x + dx;
  const nextY = blocked(nextX, y + dy) ? y : y + dy;
  return { x: nextX, y: nextY };
}

export function placeName(x: number, y: number): string {
  if (x < 680) return '陆家旧宅';
  if (x > 1960) return '柳溪码头';
  if (y > 1100) return '芦苇荡';
  if (y < 200) return '镇北官道';
  if (x > 1600 && x < 1960 && y < 760) return '县衙';
  return '柳溪镇';
}
