import Phaser from 'phaser';
import { getItem, getSkill } from '../data';
import { gameManager } from '../systems/GameManager';
import type { Combatant } from '../systems/BattleManager';
import { bodyText, makeButton, makePanel } from '../ui/widgets';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

export class BattleScene extends Phaser.Scene {
  private encounterId = '';
  private logText?: Phaser.GameObjects.Text;
  private statusText?: Phaser.GameObjects.Text;
  private actionLayer?: Phaser.GameObjects.Container;
  private busy = false;

  constructor() {
    super('battle');
  }

  create(data: { encounterId: string }): void {
    this.encounterId = data.encounterId;
    this.busy = false;
    const snapshot = gameManager.battle.start(this.encounterId, gameManager.partyForBattle());
    const encounter = snapshot.encounter;
    const bgKey = encounter.bg === 'dungeon' ? 'bg_dungeon' : encounter.bg === 'wild' ? 'bg_wild' : encounter.bg === 'manor' ? 'bg_manor' : 'bg_town';
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, bgKey).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setTint(0xb0b0b0);
    this.add.rectangle(GAME_WIDTH / 2, 150, GAME_WIDTH, 300, 0x120e0b, 0.55);
    this.add
      .text(GAME_WIDTH / 2, 48, encounter.name, { fontFamily: FONT, fontSize: '40px', color: '#f3e6c8' })
      .setOrigin(0.5);
    this.statusText = bodyText(this, 36, 84, '', 22, COLORS.text, 680);
    makePanel(this, GAME_WIDTH / 2, 900, 710, 150);
    this.logText = bodyText(this, 40, 840, '', 22, COLORS.muted, 670);
    this.refresh();
    gameManager.audio.play(encounter.boss ? 'boss' : 'battle');
    this.time.delayedCall(300, () => this.pump());
  }

  private refresh(): void {
    const snap = gameManager.battle.state;
    const current = snap.winner ? '战斗结束' : `当前行动：${gameManager.battle.current().name}`;
    const actor = snap.winner ? null : gameManager.battle.current();
    const vitals = actor ? `HP ${actor.stats.hp}/${actor.stats.maxHp}   MP ${actor.stats.mp}/${actor.stats.maxMp}` : '';
    this.statusText?.setText(`${current}\n${vitals}`);
    this.logText?.setText(snap.logs.slice(-4).map((log) => log.text).join('\n'));
    this.drawActors();
  }

  private drawActors(): void {
    this.children.list
      .filter((obj) => obj.getData('actor'))
      .forEach((obj) => obj.destroy());
    const snap = gameManager.battle.state;
    const players = snap.combatants.filter((c) => c.side === 'player');
    const enemies = snap.combatants.filter((c) => c.side === 'enemy');
    players.forEach((c, index) => this.drawCombatant(c, 150, 430 + index * 210));
    enemies.forEach((c, index) => this.drawCombatant(c, 590, 360 + index * 200));
  }

  private drawCombatant(c: Combatant, x: number, y: number): void {
    const img = this.add.image(x, y, `pt_${c.portrait}`).setDisplaySize(132, 176).setAlpha(c.alive ? 1 : 0.35);
    const frame = this.add.rectangle(x, y, 138, 182).setStrokeStyle(3, c.side === 'player' ? 0xc6a15b : 0xa33b32, 0.9);
    const hpRatio = Math.max(0, c.stats.hp / c.stats.maxHp);
    const barBg = this.add.rectangle(x, y + 100, 120, 10, 0x2a2118);
    const bar = this.add.rectangle(x - 60, y + 100, 120 * hpRatio, 8, c.side === 'player' ? 0x6f9b72 : 0xa33b32).setOrigin(0, 0.5);
    const name = this.add
      .text(x, y + 118, c.name, { fontFamily: FONT, fontSize: '20px', color: '#f6edd8' })
      .setOrigin(0.5);
    img.setData('actor', true);
    frame.setData('actor', true);
    barBg.setData('actor', true);
    bar.setData('actor', true);
    name.setData('actor', true);
  }

  private pump(): void {
    const snap = gameManager.battle.state;
    if (snap.winner) {
      this.finish(snap.winner);
      return;
    }
    const actor = gameManager.battle.current();
    if (actor.side === 'enemy') {
      this.busy = true;
      this.time.delayedCall(450, () => {
        gameManager.battle.enemyAct();
        this.busy = false;
        this.refresh();
        this.pump();
      });
      return;
    }
    this.showActions(actor);
  }

  private showActions(actor: Combatant): void {
    this.actionLayer?.destroy(true);
    this.actionLayer = this.add.container(0, 0);
    const actions: [string, () => void][] = [
      ['攻击', () => this.chooseTarget((uid) => gameManager.battle.attack(uid))],
      ['武学', () => this.chooseSkill(actor)],
      ['物品', () => this.chooseItem()],
      ['防御', () => this.act(() => gameManager.battle.defend())],
      ['逃跑', () => this.act(() => gameManager.battle.flee())],
    ];
    actions.forEach(([label, fn], index) => {
      const btn = makeButton(this, 110 + (index % 3) * 220, 1120 + Math.floor(index / 3) * 90, 190, 74, label, fn);
      this.actionLayer?.add(btn);
    });
  }

  private chooseSkill(actor: Combatant): void {
    this.actionLayer?.destroy(true);
    this.actionLayer = this.add.container(0, 0);
    actor.skills.forEach((skillId, index) => {
      const skill = getSkill(skillId);
      const btn = makeButton(this, GAME_WIDTH / 2, 1040 + index * 78, 560, 68, `${skill.name}（${skill.mpCost}）`, () => {
        if (skill.target === 'self') this.act(() => gameManager.battle.useSkill(skillId));
        else this.chooseTarget((uid) => gameManager.battle.useSkill(skillId, uid));
      }, COLORS.moss);
      this.actionLayer?.add(btn);
    });
  }

  private chooseItem(): void {
    this.actionLayer?.destroy(true);
    this.actionLayer = this.add.container(0, 0);
    const items = gameManager.inventory.list().filter((slot) => getItem(slot.id).usableInBattle);
    if (items.length === 0) {
      this.flash('没有可用药品');
      this.pump();
      return;
    }
    items.forEach((slot, index) => {
      const item = getItem(slot.id);
      const btn = makeButton(this, GAME_WIDTH / 2, 1040 + index * 78, 560, 68, `${item.name} ×${slot.count}`, () => {
        const target = gameManager.battle.living('player')[0];
        if (!target) return;
        if (!gameManager.inventory.remove(slot.id, 1)) return;
        this.act(() => gameManager.battle.useItem(slot.id, target.uid));
      }, COLORS.moss);
      this.actionLayer?.add(btn);
    });
  }

  private chooseTarget(apply: (uid: string) => void): void {
    this.actionLayer?.destroy(true);
    this.actionLayer = this.add.container(0, 0);
    gameManager.battle.living('enemy').forEach((enemy, index) => {
      const btn = makeButton(this, GAME_WIDTH / 2, 1040 + index * 78, 560, 68, `攻击 ${enemy.name}`, () => {
        this.act(() => apply(enemy.uid));
      });
      this.actionLayer?.add(btn);
    });
  }

  private act(fn: () => void): void {
    if (this.busy) return;
    this.busy = true;
    fn();
    gameManager.audio.beep(620);
    this.actionLayer?.destroy(true);
    this.refresh();
    this.cameras.main.shake(120, 0.004);
    this.busy = false;
    this.pump();
  }

  private finish(result: 'player' | 'enemy' | 'fled'): void {
    gameManager.applyBattleResult(result);
    this.time.delayedCall(700, () => {
      this.scene.start('explore', { battleResult: result, encounterId: this.encounterId });
    });
  }

  private flash(message: string): void {
    const tip = this.add
      .text(GAME_WIDTH / 2, 980, message, { fontFamily: FONT, fontSize: '26px', color: '#f3e6c8' })
      .setOrigin(0.5);
    this.time.delayedCall(900, () => tip.destroy());
  }
}
