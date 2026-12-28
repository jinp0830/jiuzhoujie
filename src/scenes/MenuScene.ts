import Phaser from 'phaser';
import { gameManager } from '../systems/GameManager';
import { TOWN_SAVE_KEY, hasTownSave } from '../systems/TownRules';
import { bodyText, makeButton, makePanel } from '../ui/widgets';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

export class MenuScene extends Phaser.Scene {
  private overlay?: Phaser.GameObjects.Container;

  constructor() {
    super('menu');
  }

  create(): void {
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_menu').setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
    this.add.rectangle(GAME_WIDTH / 2, 980, GAME_WIDTH, 700, 0x0b0d10, 0.42);
    this.add.image(GAME_WIDTH / 2 - 18, 150, 'ui_title').setDisplaySize(548, 217);
    this.add.image(668, 228, 'ui_seal').setDisplaySize(70, 78);
    this.add
      .text(GAME_WIDTH / 2, 286, '柳溪镇 · 可以自己走的序章', {
        fontFamily: FONT,
        fontSize: '30px',
        color: COLORS.muted,
      })
      .setOrigin(0.5);

    const startY = 620;
    makeButton(this, GAME_WIDTH / 2, startY, 420, 84, '开始游戏', () => this.beginNew());
    makeButton(this, GAME_WIDTH / 2, startY + 110, 420, 84, '继续游戏', () => void this.continueGame(), COLORS.moss);
    makeButton(this, GAME_WIDTH / 2, startY + 220, 420, 84, '章节选择', () => this.showChapters(), 0x3d4c63);
    makeButton(this, GAME_WIDTH / 2, startY + 330, 420, 84, '设置', () => this.showSettings(), 0x4a3b2c);
    makeButton(this, GAME_WIDTH / 2, startY + 440, 420, 84, '关于游戏', () => this.showAbout(), 0x4a3b2c);

    this.input.once('pointerdown', () => gameManager.audio.play('menu'));
    gameManager.audio.setMuted(gameManager.state.settings.muted);
  }

  private beginNew(): void {
    gameManager.audio.unlock();
    gameManager.newGame();
    localStorage.removeItem(TOWN_SAVE_KEY);
    this.scene.start('town', { fresh: true });
  }

  private async continueGame(): Promise<void> {
    gameManager.audio.unlock();
    if (hasTownSave()) {
      this.scene.start('town');
      return;
    }
    const loaded = (await gameManager.loadSlot('auto')) || (await gameManager.loadSlot(1));
    if (!loaded) {
      this.flash('尚无存档');
      return;
    }
    if (gameManager.state.endingId) {
      this.scene.start('ending', { endingId: gameManager.state.endingId });
      return;
    }
    this.scene.start('explore');
  }

  private showChapters(): void {
    this.openOverlay('章节选择', (box) => {
      box.add(bodyText(this, -188, -150, '柳溪镇可以自己走动。序章旧章仍按原来的点击剧情推进。', 26, COLORS.textDark, 400));
      box.add(makeButton(this, 0, 20, 320, 70, '柳溪镇', () => this.scene.start('town'), COLORS.cinnabar, 28));
      box.add(
        makeButton(this, 0, 110, 320, 70, '序章旧章', () => {
          gameManager.newGame();
          this.scene.start('explore');
        }, 0x3d4c63, 28),
      );
      box.add(makeButton(this, 0, 210, 240, 64, '关闭', () => this.closeOverlay(), COLORS.moss));
    });
  }

  private showSettings(): void {
    this.openOverlay('设置', (box) => {
      const muted = gameManager.state.settings.muted;
      box.add(
        makeButton(this, 0, -40, 360, 72, muted ? '音效：关' : '音效：开', () => {
          gameManager.state.settings.muted = !gameManager.state.settings.muted;
          gameManager.audio.setMuted(gameManager.state.settings.muted);
          this.closeOverlay();
          this.showSettings();
        }),
      );
      const speedLabel = { slow: '慢', normal: '常', fast: '快' }[gameManager.state.settings.textSpeed];
      box.add(
        makeButton(this, 0, 60, 360, 72, `文字速度：${speedLabel}`, () => {
          const order = ['slow', 'normal', 'fast'] as const;
          const idx = order.indexOf(gameManager.state.settings.textSpeed);
          gameManager.state.settings.textSpeed = order[(idx + 1) % order.length] ?? 'normal';
          this.closeOverlay();
          this.showSettings();
        }, COLORS.moss),
      );
      box.add(makeButton(this, 0, 170, 240, 70, '关闭', () => this.closeOverlay(), 0x4a3b2c));
    });
  }

  private showAbout(): void {
    this.openOverlay('关于游戏', (box) => {
      box.add(
        bodyText(
          this,
          -188,
          -120,
          '《九州劫》是原创东方武侠游戏。\n现在可以在柳溪镇自己走动、接活、出手。\n角色、门派与剧情均为原创。\n当前版本：可逛的柳溪镇。',
          28,
          COLORS.textDark,
          400,
        ),
      );
      box.add(makeButton(this, 0, 180, 240, 70, '关闭', () => this.closeOverlay(), COLORS.moss));
    });
  }

  private openOverlay(title: string, fill: (box: Phaser.GameObjects.Container) => void): void {
    this.closeOverlay();
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.78).setInteractive();
    const panel = makePanel(this, 0, 0, 660, 560);
    const heading = this.add.text(0, -220, title, { fontFamily: FONT, fontSize: '36px', color: COLORS.textDark }).setOrigin(0.5);
    const box = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2, [panel, heading]);
    fill(box);
    this.overlay = this.add.container(0, 0, [dim, box]);
  }

  private closeOverlay(): void {
    this.overlay?.destroy(true);
    this.overlay = undefined;
  }

  private flash(message: string): void {
    const tip = this.add
      .text(GAME_WIDTH / 2, 540, message, { fontFamily: FONT, fontSize: '28px', color: '#f3e6c8' })
      .setOrigin(0.5);
    this.time.delayedCall(1200, () => tip.destroy());
  }
}
