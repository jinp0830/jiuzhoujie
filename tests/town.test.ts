import { describe, expect, it } from 'vitest';
import { addWanted, antiqueSale, coolWanted, fineFor, hourLabel, jailSeconds, moveSpeed } from '../src/systems/TownRules';
import { POIS, SPAWN, blocked, placeName, slideMove } from '../src/world/townMap';

describe('liuxi town rules', () => {
  it('keeps the market street walkable and the manor roof blocked', () => {
    expect(blocked(1260, 780)).toBe(false);
    expect(blocked(300, 340)).toBe(true);
    expect(blocked(2400, 200)).toBe(true);
    expect(blocked(330, 790)).toBe(false);
    expect(blocked(SPAWN.x, SPAWN.y)).toBe(false);
    for (const poi of POIS) expect(blocked(poi.x, poi.y), poi.id).toBe(false);
    expect(blocked(1760, 760)).toBe(false);
  });

  it('slides along a wall instead of walking through it', () => {
    const intoRoof = slideMove(1260, 700, 0, -40);
    expect(intoRoof.y).toBe(700);
    const open = slideMove(1260, 780, 20, 0);
    expect(open.x).toBe(1280);
  });

  it('raises wanted stars, fines, and jail time together', () => {
    expect(addWanted(1, 2)).toBe(3);
    expect(addWanted(4, 4)).toBe(5);
    expect(fineFor(3)).toBe(54);
    expect(jailSeconds(2)).toBe(28);
  });

  it('moves faster on a horse than on foot', () => {
    expect(moveSpeed('horse')).toBeGreaterThan(moveSpeed('rickshaw'));
    expect(moveSpeed('rickshaw')).toBeGreaterThan(moveSpeed('none'));
    expect(hourLabel(7)).toBe('清晨');
    expect(placeName(2140, 1040)).toBe('柳溪码头');
    expect(placeName(330, 790)).toBe('陆家旧宅');
  });

  it('lets wanted stars cool only after the bailiffs lose sight', () => {
    expect(coolWanted(2, 0, 4, true)).toEqual({ wanted: 2, unseen: 0 });
    expect(coolWanted(2, 10, 6, false)).toEqual({ wanted: 1, unseen: 0 });
    expect(coolWanted(0, 8, 2, false)).toEqual({ wanted: 0, unseen: 0 });
    expect(antiqueSale(0)).toBe(4);
    expect(antiqueSale(3)).toBe(16);
  });
});
