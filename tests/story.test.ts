import { describe, expect, it } from 'vitest';
import { DIALOGUES, MAPS } from '../src/data';
import { createNewSave, GameManager } from '../src/systems/GameManager';

describe('剧情数据', () => {
  it('对话节点 id 唯一且指向存在的后续', () => {
    const ids = new Set(DIALOGUES.map((node) => node.id));
    expect(ids.size).toBe(DIALOGUES.length);
    for (const node of DIALOGUES) {
      if (node.next) expect(ids.has(node.next)).toBe(true);
      for (const choice of node.choices ?? []) {
        expect(ids.has(choice.next)).toBe(true);
      }
    }
  });

  it('地图入口对话存在', () => {
    const ids = new Set(DIALOGUES.map((node) => node.id));
    for (const map of MAPS) {
      if (map.enterDialogue) expect(ids.has(map.enterDialogue)).toBe(true);
      for (const spot of map.hotspots) {
        if (spot.dialogue) expect(ids.has(spot.dialogue)).toBe(true);
      }
    }
  });
});

describe('关键选择与结局', () => {
  it('坦白、分享残页并救人会走同行结局', () => {
    const game = new GameManager();
    game.loadState(createNewSave());
    game.world.setFlags({
      told_secret: true,
      shared_page: true,
      saved_enemy: true,
    });
    game.relationships.apply('shen_qinghan', { trust: 20, affection: 16, event: 'S01' });
    expect(game.resolveEnding()).toBe('ending_together');
  });

  it('隐瞒并独自收起残页会走独行结局', () => {
    const game = new GameManager();
    game.loadState(createNewSave());
    game.world.setFlags({
      hid_secret: true,
      kept_page: true,
      left_enemy: true,
    });
    game.relationships.apply('shen_qinghan', { trust: -4, event: 'S01' });
    expect(game.resolveEnding()).toBe('ending_alone');
  });

  it('医馆选择会改变沈清寒信任', () => {
    const game = new GameManager();
    game.loadState(createNewSave());
    game.dialogue.start('clinic_choice1');
    game.dialogue.choose(0);
    expect(game.relationships.get('shen_qinghan').trust).toBeGreaterThan(0);
  });
});
