import Phaser from 'phaser';
import { getEnding } from '../data';
import { gameManager } from '../systems/GameManager';
import { bodyText, makeButton } from '../ui/widgets';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

export class EndingScene extends Phaser.Scene {
  constructor() {
    super('ending');
  }

  create(data: { endingId?: string }): void {
    const endingId = data.endingId ?? gameManager.state.endingId ?? 'ending_alone';
    const ending = getEnding(endingId);
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_menu').setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b0d10, 0.45);
    this.add
      .text(GAME_WIDTH / 2, 180, ending.title, { fontFamily: FONT, fontSize: '56px', color: '#f3e6c8' })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, 250, ending.summary, { fontFamily: FONT, fontSize: '28px', color: COLORS.muted })
      .setOrigin(0.5);
    bodyText(this, 70, 320, ending.body.join('\n\n'), 30, COLORS.text, 610);
    const rel = gameManager.relationships.get('shen_qinghan');
    bodyText(
      this,
      70,
      860,
      `沈清寒 · 好感 ${rel.affection} · 信任 ${rel.trust} · ${gameManager.relationships.routeLabel(rel.route_state)}\n真相 ${gameManager.world.vars.truth} · 声望 ${gameManager.world.vars.reputation}`,
      26,
      COLORS.muted,
      610,
    );
    makeButton(this, GAME_WIDTH / 2, 1120, 360, 80, '返回主菜单', () => this.scene.start('menu'));
    makeButton(this, GAME_WIDTH / 2, 1220, 360, 80, '再走一遭', () => {
      gameManager.newGame();
      this.scene.start('explore');
    }, COLORS.moss);
    void gameManager.autosave();
    gameManager.audio.play(endingId === 'ending_together' ? 'shen' : 'menu');
  }
}
