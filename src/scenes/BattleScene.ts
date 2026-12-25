import Phaser from 'phaser';
import { getItem, getSkill } from '../data';
import { gameManager } from '../systems/GameManager';
import type { Combatant } from '../systems/BattleManager';
import { addFramedPortrait, addSlottedIcon, addVitalBar, bodyText, framedPortraitSize, makeButton, makeChronicle, makeDock, makePlaque, vitalBarHeight } from '../ui/widgets';
import { battleBackground } from '../ui/backgrounds';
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
    const bgKey = battleBackground(encounter.bg, gameManager.state.timeOfDay);
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, bgKey).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setTint(0xb0b0b0);
    makePlaque(this, GAME_WIDTH / 2, 62, 560, 118);
    this.add
      .text(GAME_WIDTH / 2, 62, encounter.name, { fontFamily: FONT, fontSize: '34px', color: COLORS.textDark })
      .setOrigin(0.5);
    makePlaque(this, GAME_WIDTH / 2, 168, 560, 136);
    this.statusText = this.add
      .text(GAME_WIDTH / 2, 168, '', {
        fontFamily: FONT,
        fontSize: '22px',
        color: COLORS.textDark,
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5);
    makeChronicle(this, GAME_WIDTH / 2, 878, 710, 236);
    this.logText = bodyText(this, 118, 808, '', 22, '#2a2118', 530);
    makeDock(this, GAME_WIDTH / 2, 1188, 742, 250);
    this.refresh();
    gameManager.audio.play(encounter.boss ? 'boss' : 'battle');
    this.time.delayedCall(300, () => this.pump());
  }

  private refresh(): void {
    const snap = gameManager.battle.state;
    const current = snap.winner ? '战斗结束' : `当前行动：${gameManager.battle.current().name}`;
    const actor = snap.winner ? null : gameManager.battle.current();
    const vitals = actor ? `气血 ${actor.stats.hp}/${actor.stats.maxHp}   内力 ${actor.stats.mp}/${actor.stats.maxMp}` : '';
    this.statusText?.setText(`${current}\n${vitals}`);
    this.logText?.setText(snap.logs.slice(-3).map((log) => log.text).join('\n'));
    this.drawActors();
  }

  private drawActors(): void {
    this.children.list
      .filter((obj) => obj.getData('actor'))
      .forEach((obj) => obj.destroy());
    const snap = gameManager.battle.state;
    const players = snap.combatants.filter((c) => c.side === 'player');
    const enemies = snap.combatants.filter((c) => c.side === 'enemy');
    const pairedPlayers = players.length > 1;
    players.forEach((c, index) => {
      const x = pairedPlayers ? 96 + index * 148 : 158;
      this.drawCombatant(c, x, pairedPlayers ? 392 : 424, pairedPlayers ? 92 : 128);
    });
    const enemySize = enemies.length > 1 ? 108 : 136;
    enemies.forEach((c, index) => {
      const x = enemies.length === 1 ? 552 : 470 + index * 176;
      this.drawCombatant(c, x, enemies.length > 1 ? 392 : 424, enemySize);
    });
  }

  private drawCombatant(c: Combatant, x: number, y: number, width: number): void {
    const height = Math.round(width * 1.33);
    const current = !gameManager.battle.state.winner && gameManager.battle.current().uid === c.uid;
    const portraitKey = this.textures.exists(`pt_${c.portrait}`)
      ? `pt_${c.portrait}`
      : `pt_${c.portrait.replace(/_b$/, '')}`;
    const parts = addFramedPortrait(this, x, y, portraitKey, width, height, current);
    parts.forEach((part) => {
      if ('setAlpha' in part) (part as Phaser.GameObjects.Image).setAlpha(c.alive ? 1 : 0.4);
      part.setData('actor', true);
    });
    const frame = framedPortraitSize(width, height);
    const hpRatio = Math.max(0, c.stats.hp / c.stats.maxHp);
    const paired = gameManager.battle.state.combatants.filter((unit) => unit.side === c.side).length > 1;
    const barW = paired ? frame.w : Math.max(156, frame.w + 8);
    const barH = vitalBarHeight(barW);
    const barY = y + frame.h / 2 + 8 + barH / 2;
    addVitalBar(this, x, barY, barW, barH, hpRatio, c.side === 'player' ? 0x6f9b72 : 0xa33b32).forEach((part) => {
      part.setData('actor', true);
    });
    const stackedLabel = paired;
    const label = stackedLabel ? `${c.name}\n${c.stats.hp}/${c.stats.maxHp}` : `${c.name}  ${c.stats.hp}/${c.stats.maxHp}`;
    const name = this.add
      .text(x, barY + barH / 2 + (stackedLabel ? 8 : 16), label, {
        fontFamily: FONT,
        fontSize: stackedLabel ? '16px' : '18px',
        color: '#f6edd8',
        stroke: '#1a120c',
        strokeThickness: 3,
        align: 'center',
        lineSpacing: 2,
      })
      .setOrigin(0.5, stackedLabel ? 0 : 0.5);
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
    const layout = this.pickerLayout(actor.skills.length);
    actor.skills.forEach((skillId, index) => {
      const skill = getSkill(skillId);
      const y = layout.start + index * layout.step;
      const btn = makeButton(this, GAME_WIDTH / 2 + 42, y, 500, layout.btnH, `${skill.name}（${skill.mpCost}）`, () => {
        if (skill.target === 'self') this.act(() => gameManager.battle.useSkill(skillId));
        else this.chooseTarget((uid) => gameManager.battle.useSkill(skillId, uid));
      }, COLORS.moss, 28);
      this.actionLayer?.add(btn);
      this.actionLayer?.add(addSlottedIcon(this, 86, y, `sk_${skillId}`, layout.icon));
    });
    this.addBackButton(actor, layout.start + actor.skills.length * layout.step);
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
    const layout = this.pickerLayout(items.length);
    items.forEach((slot, index) => {
      const item = getItem(slot.id);
      const y = layout.start + index * layout.step;
      const btn = makeButton(this, GAME_WIDTH / 2 + 42, y, 500, layout.btnH, `${item.name} ×${slot.count}`, () => {
        const target = gameManager.battle.living('player')[0];
        if (!target) return;
        if (!gameManager.inventory.remove(slot.id, 1)) return;
        this.act(() => gameManager.battle.useItem(slot.id, target.uid));
      }, COLORS.moss, 28);
      this.actionLayer?.add(btn);
      this.actionLayer?.add(addSlottedIcon(this, 86, y, `it_${slot.id}`, layout.icon));
    });
    this.addBackButton(gameManager.battle.current(), layout.start + items.length * layout.step);
  }

  private chooseTarget(apply: (uid: string) => void): void {
    this.actionLayer?.destroy(true);
    this.actionLayer = this.add.container(0, 0);
    const enemies = gameManager.battle.living('enemy');
    enemies.forEach((enemy, index) => {
      const btn = makeButton(this, GAME_WIDTH / 2, 1040 + index * 78, 560, 68, `攻击 ${enemy.name}`, () => {
        this.act(() => apply(enemy.uid));
      });
      this.actionLayer?.add(btn);
    });
    this.addBackButton(gameManager.battle.current(), 1040 + enemies.length * 78);
  }

  private pickerLayout(count: number): { start: number; step: number; icon: number; btnH: number } {
    const crowded = count >= 3;
    return {
      start: crowded ? 1096 : 1112,
      step: crowded ? 72 : 86,
      icon: crowded ? 70 : 88,
      btnH: crowded ? 62 : 70,
    };
  }

  private addBackButton(actor: Combatant, y: number): void {
    const back = makeButton(this, GAME_WIDTH / 2, Math.min(y, 1286), 220, 58, '返回', () => this.showActions(actor), 0x4a3b2c, 26);
    this.actionLayer?.add(back);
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
