export type JobId = 'deliver' | 'thugs' | 'dock' | 'reeds' | 'manor' | 'haul';

export type MountKind = 'none' | 'rickshaw' | 'horse';

export interface TownSave {
  x: number;
  y: number;
  money: number;
  hp: number;
  medicine: number;
  wanted: number;
  hour: number;
  mounted: MountKind;
  jobsDone: JobId[];
  activeJob: JobId | null;
  story: number;
  jailLeft: number;
  hauls: number;
  carrying: boolean;
  horseX: number;
  horseY: number;
  cartX: number;
  cartY: number;
  unseen: number;
}

export const TOWN_SAVE_KEY = 'jiuzhoujie:town';

export function freshTown(): TownSave {
  return {
    x: 1260,
    y: 780,
    money: 36,
    hp: 120,
    medicine: 2,
    wanted: 0,
    hour: 7,
    mounted: 'none',
    jobsDone: [],
    activeJob: null,
    story: 0,
    jailLeft: 0,
    hauls: 0,
    carrying: false,
    horseX: 1060,
    horseY: 940,
    cartX: 1220,
    cartY: 800,
    unseen: 0,
  };
}

export function hasTownSave(): boolean {
  try {
    return Boolean(localStorage.getItem(TOWN_SAVE_KEY));
  } catch {
    return false;
  }
}

export function addWanted(wanted: number, amount: number): number {
  return Math.max(0, Math.min(5, wanted + amount));
}

export function fineFor(wanted: number): number {
  return wanted * 18;
}

export function jailSeconds(wanted: number): number {
  return 12 + wanted * 8;
}

/** Drop one wanted star after the player stays out of the bailiffs' sight. */
export function coolWanted(wanted: number, unseen: number, dt: number, seen: boolean): { wanted: number; unseen: number } {
  if (wanted <= 0) return { wanted: 0, unseen: 0 };
  if (seen) return { wanted, unseen: 0 };
  const next = unseen + dt;
  if (next < 16) return { wanted, unseen: next };
  return { wanted: wanted - 1, unseen: 0 };
}

export function antiqueSale(quality: number): number {
  return 4 + Math.max(0, Math.min(6, quality)) * 4;
}

export function moveSpeed(mounted: MountKind): number {
  if (mounted === 'horse') return 280;
  if (mounted === 'rickshaw') return 200;
  return 150;
}

export function hourLabel(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h < 6) return '深夜';
  if (h < 9) return '清晨';
  if (h < 16) return '白天';
  if (h < 19) return '黄昏';
  return '夜晚';
}

export function nightAmount(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 19 || h < 5) return 0.42;
  if (h >= 17) return 0.18;
  if (h < 7) return 0.12;
  return 0;
}
