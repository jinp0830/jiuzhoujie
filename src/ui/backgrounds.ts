import type { TimeOfDay } from '../types/game';
import { TIME_TINT } from './theme';

const PAINTED_FOR_TIME = new Set([
  'bg_town_dawn',
  'bg_town_dusk',
  'bg_town_night',
  'bg_clinic_dawn',
  'bg_clinic_dusk',
  'bg_clinic_night',
  'bg_dock_dawn',
  'bg_dock_dusk',
  'bg_dock_night',
  'bg_wild_dusk',
  'bg_manor_dawn',
  'bg_manor',
  'bg_manor_burned',
  'bg_manor_burned_day',
  'bg_manor_burned_night',
  'bg_dungeon',
]);

export function exploreBackground(mapId: string, bg: string, time: TimeOfDay, raidStarted: boolean): string {
  if (mapId === 'manor') return raidStarted ? burnedManor(time) : 'bg_manor_dawn';
  return timedBackground(bg, time);
}

export function battleBackground(bg: string, time: TimeOfDay): string {
  if (bg === 'manor') return 'bg_manor';
  return timedBackground(bg, time);
}

export function backgroundTint(key: string, time: TimeOfDay): number {
  if (PAINTED_FOR_TIME.has(key)) return 0xffffff;
  return TIME_TINT[time] ?? 0xffffff;
}

function timedBackground(bg: string, time: TimeOfDay): string {
  if (bg === 'town' && time !== 'day') return `bg_town_${time}`;
  if (bg === 'clinic' && time !== 'day') return `bg_clinic_${time}`;
  if (bg === 'dock' && time !== 'day') return `bg_dock_${time}`;
  if (bg === 'wild' && time === 'dusk') return 'bg_wild_dusk';
  return `bg_${bg}`;
}

function burnedManor(time: TimeOfDay): string {
  if (time === 'day' || time === 'dawn') return 'bg_manor_burned_day';
  if (time === 'night') return 'bg_manor_burned_night';
  return 'bg_manor_burned';
}
