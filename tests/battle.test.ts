import { describe, expect, it } from 'vitest';
import { BattleManager, calcDamage } from '../src/systems/BattleManager';
import { createNewSave, GameManager } from '../src/systems/GameManager';

describe('伤害公式', () => {
  it('最终伤害不低于 1', () => {
    expect(calcDamage(1, 1, 99, false)).toBe(1);
  });

  it('防御会降低伤害', () => {
    const open = calcDamage(22, 1.25, 5, false);
    const guarded = calcDamage(22, 1.25, 5, true);
    expect(guarded).toBeLessThan(open);
  });
});

describe('回合制战斗', () => {
  it('可以完成一场遭遇并判定胜负', () => {
    const battle = new BattleManager(() => 0.01);
    const game = new GameManager();
    game.loadState(createNewSave());
    battle.start('battle_escape', game.partyForBattle());
    let guard = 0;
    while (!battle.state.winner && guard < 80) {
      const actor = battle.current();
      if (actor.side === 'player') {
        const target = battle.living('enemy')[0];
        if (target) battle.attack(target.uid);
      } else {
        battle.enemyAct();
      }
      guard += 1;
    }
    expect(battle.state.winner).toBe('player');
  });
});
