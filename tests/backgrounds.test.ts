import { describe, expect, it } from 'vitest';
import { backgroundTint, battleBackground, exploreBackground } from '../src/ui/backgrounds';

describe('时辰场景', () => {
  it('镇街、码头和医馆按清晨、黄昏、夜晚换画', () => {
    expect(exploreBackground('town', 'town', 'dawn', false)).toBe('bg_town_dawn');
    expect(exploreBackground('town', 'town', 'day', false)).toBe('bg_town');
    expect(exploreBackground('town', 'town', 'dusk', false)).toBe('bg_town_dusk');
    expect(exploreBackground('town', 'town', 'night', false)).toBe('bg_town_night');
    expect(exploreBackground('dock', 'dock', 'dawn', false)).toBe('bg_dock_dawn');
    expect(exploreBackground('clinic', 'clinic', 'dawn', false)).toBe('bg_clinic_dawn');
    expect(exploreBackground('clinic', 'clinic', 'night', false)).toBe('bg_clinic_night');
    expect(exploreBackground('clinic', 'clinic', 'dusk', false)).toBe('bg_clinic_dusk');
    expect(exploreBackground('wild', 'wild', 'dusk', false)).toBe('bg_wild_dusk');
  });

  it('旧宅清晨与火后昼夜分开，夜袭仍用黄昏旧宅', () => {
    expect(exploreBackground('manor', 'manor', 'dawn', false)).toBe('bg_manor_dawn');
    expect(exploreBackground('manor', 'manor', 'night', true)).toBe('bg_manor_burned_night');
    expect(exploreBackground('manor', 'manor', 'day', true)).toBe('bg_manor_burned_day');
    expect(exploreBackground('manor', 'manor', 'dusk', true)).toBe('bg_manor_burned');
    expect(battleBackground('manor', 'dusk')).toBe('bg_manor');
    expect(battleBackground('dock', 'dawn')).toBe('bg_dock_dawn');
    expect(battleBackground('dungeon', 'dusk')).toBe('bg_dungeon');
  });

  it('已经画好时辰的场景不再叠一层染色', () => {
    expect(backgroundTint('bg_town_dawn', 'dawn')).toBe(0xffffff);
    expect(backgroundTint('bg_clinic_dawn', 'dawn')).toBe(0xffffff);
    expect(backgroundTint('bg_manor_burned_day', 'day')).toBe(0xffffff);
    expect(backgroundTint('bg_dungeon', 'dusk')).toBe(0xffffff);
    expect(backgroundTint('bg_clinic', 'day')).toBe(0xffffff);
  });
});
