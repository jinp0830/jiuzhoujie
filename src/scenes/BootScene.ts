import Phaser from 'phaser';
import { FONT, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

const ASSETS: [string, string][] = [
  ['bg_menu', 'assets/bg_menu.jpg'],
  ['bg_town', 'assets/bg_town.jpg'],
  ['bg_clinic', 'assets/bg_clinic.jpg'],
  ['bg_wild', 'assets/bg_wild.jpg'],
  ['bg_manor', 'assets/bg_manor.jpg'],
  ['bg_manor_burned', 'assets/bg_manor_burned.jpg'],
  ['bg_dungeon', 'assets/bg_dungeon.jpg'],
  ['pt_lu', 'assets/pt_lu.jpg'],
  ['pt_shen', 'assets/pt_shen.jpg'],
  ['pt_zhao', 'assets/pt_zhao.jpg'],
  ['pt_popo', 'assets/pt_popo.jpg'],
  ['pt_assassin', 'assets/pt_assassin.jpg'],
  ['pt_scout', 'assets/pt_scout.jpg'],
  ['pt_thug', 'assets/pt_thug.jpg'],
  ['pt_boss', 'assets/pt_boss.jpg'],
  ['ui_panel', 'assets/ui_panel.jpg'],
];

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    this.cameras.main.setBackgroundColor('#120e0b');
    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40, '九州劫', {
        fontFamily: FONT,
        fontSize: '56px',
        color: '#f3e6c8',
      })
      .setOrigin(0.5);
    const tip = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 30, '正在展开画卷…', {
        fontFamily: FONT,
        fontSize: '26px',
        color: '#cbb892',
      })
      .setOrigin(0.5);
    const barBg = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 90, 420, 16, 0x2a2118);
    const bar = this.add.rectangle(GAME_WIDTH / 2 - 210, GAME_HEIGHT / 2 + 90, 0, 12, 0xc6a15b).setOrigin(0, 0.5);
    this.load.on('progress', (value: number) => {
      bar.width = 420 * value;
    });
    this.load.on('complete', () => {
      title.destroy();
      tip.destroy();
      barBg.destroy();
      bar.destroy();
    });
    for (const [key, path] of ASSETS) {
      this.load.image(key, path);
    }
  }

  create(): void {
    this.scene.start('menu');
  }
}
