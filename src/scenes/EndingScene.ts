import Phaser from 'phaser';
import { getEnding } from '../data';
import { gameManager } from '../systems/GameManager';
import { bodyText, makeButton, makePanel } from '../ui/widgets';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

export class EndingScene extends Phaser.Scene {
  constructor() {
    super('ending');
  }

  create(data: { endingId?: string }): void {
    const endingId = data.endingId ?? gameManager.state.endingId ?? 'ending_alone';
    const ending = getEnding(endingId);
    const bgKey = endingId === 'ending_together' ? 'bg_ending_together' : 'bg_ending_alone';
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, bgKey).setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
    this.add.rectangle(GAME_WIDTH / 2, 118, GAME_WIDTH, 236, 0x0b0d10, 0.42);
    this.add
      .text(GAME_WIDTH / 2, 64, ending.title, {
        fontFamily: FONT,
        fontSize: '46px',
        color: '#f3e6c8',
        stroke: '#1a1410',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, 118, ending.summary, {
        fontFamily: FONT,
        fontSize: '22px',
        color: '#f3e6c8',
        stroke: '#1a1410',
        strokeThickness: 4,
        align: 'center',
        wordWrap: { width: 640 },
      })
      .setOrigin(0.5);
    makePanel(this, GAME_WIDTH / 2, 918, 690, 560);
    this.add
      .text(118, 728, ending.body.join('\n'), {
        fontFamily: FONT,
        fontSize: '22px',
        color: COLORS.textDark,
        wordWrap: { width: 514, useAdvancedWrap: true },
        lineSpacing: 6,
      });
    const rel = gameManager.relationships.get('shen_qinghan');
    bodyText(
      this,
      118,
      1088,
      `沈清寒 · 好感 ${rel.affection} · 信任 ${rel.trust} · ${gameManager.relationships.routeLabel(rel.route_state)}\n真相 ${gameManager.world.vars.truth} · 声望 ${gameManager.world.vars.reputation}`,
      20,
      COLORS.paperMuted,
      514,
    );
    makeButton(this, GAME_WIDTH / 2, 1242, 340, 62, '返回主菜单', () => this.scene.start('menu'));
    makeButton(this, GAME_WIDTH / 2, 1304, 340, 56, '再走一遭', () => {
      gameManager.newGame();
      localStorage.removeItem('jiuzhoujie:town');
      this.scene.start('town', { fresh: true });
    }, COLORS.moss);
    void gameManager.autosave();
    gameManager.audio.play(endingId === 'ending_together' ? 'shen' : 'menu');
  }
}
