import Phaser from 'phaser';
import { FONT, GAME_HEIGHT, GAME_WIDTH } from '../ui/theme';

const ASSETS: [string, string][] = [
  ['ui_title', 'assets/ui_title.png'],
  ['ui_seal', 'assets/ui_seal.png'],
  ['ui_loadbar', 'assets/ui_loadbar.png'],
  ['bg_menu', 'assets/bg_menu.jpg'],
  ['bg_town', 'assets/bg_town.jpg'],
  ['bg_town_dawn', 'assets/bg_town_dawn.jpg'],
  ['bg_town_dusk', 'assets/bg_town_dusk.jpg'],
  ['bg_town_night', 'assets/bg_town_night.jpg'],
  ['bg_dock', 'assets/bg_dock.jpg'],
  ['bg_dock_dawn', 'assets/bg_dock_dawn.jpg'],
  ['bg_dock_dusk', 'assets/bg_dock_dusk.jpg'],
  ['bg_dock_night', 'assets/bg_dock_night.jpg'],
  ['bg_clinic', 'assets/bg_clinic.jpg'],
  ['bg_clinic_dawn', 'assets/bg_clinic_dawn.jpg'],
  ['bg_clinic_dusk', 'assets/bg_clinic_dusk.jpg'],
  ['bg_clinic_night', 'assets/bg_clinic_night.jpg'],
  ['bg_wild', 'assets/bg_wild.jpg'],
  ['bg_wild_dusk', 'assets/bg_wild_dusk.jpg'],
  ['bg_manor', 'assets/bg_manor.jpg'],
  ['bg_manor_dawn', 'assets/bg_manor_dawn.jpg'],
  ['bg_manor_burned', 'assets/bg_manor_burned.jpg'],
  ['bg_manor_burned_day', 'assets/bg_manor_burned_day.jpg'],
  ['bg_manor_burned_night', 'assets/bg_manor_burned_night.jpg'],
  ['bg_dungeon', 'assets/bg_dungeon.jpg'],
  ['bg_ending_together', 'assets/bg_ending_together.jpg'],
  ['bg_ending_alone', 'assets/bg_ending_alone.jpg'],
  ['pt_lu', 'assets/pt_lu.jpg'],
  ['pt_shen', 'assets/pt_shen.jpg'],
  ['pt_zhao', 'assets/pt_zhao.jpg'],
  ['pt_popo', 'assets/pt_popo.jpg'],
  ['pt_assassin', 'assets/pt_assassin.jpg'],
  ['pt_assassin_b', 'assets/pt_assassin_b.jpg'],
  ['pt_scout', 'assets/pt_scout.jpg'],
  ['pt_thug', 'assets/pt_thug.jpg'],
  ['pt_thug_b', 'assets/pt_thug_b.jpg'],
  ['pt_boss', 'assets/pt_boss.jpg'],
  ['pt_narrator', 'assets/pt_narrator.jpg'],
  ['ui_panel', 'assets/ui_panel.jpg'],
  ['ui_scroll', 'assets/ui_scroll.jpg'],
  ['ui_log', 'assets/ui_log.jpg'],
  ['ui_nametag', 'assets/ui_nametag.jpg'],
  ['ui_plaque', 'assets/ui_plaque.jpg'],
  ['ui_dock', 'assets/ui_dock.jpg'],
  ['ui_btn_red', 'assets/ui_btn_red.jpg'],
  ['ui_btn_green', 'assets/ui_btn_green.jpg'],
  ['ui_btn_wood', 'assets/ui_btn_wood.jpg'],
  ['ui_btn_slate', 'assets/ui_btn_slate.jpg'],
  ['ui_frame', 'assets/ui_frame.png'],
  ['ui_slot', 'assets/ui_slot.png'],
  ['ui_hpbar', 'assets/ui_hpbar.png'],
  ['mk_inspect', 'assets/mk_inspect.png'],
  ['mk_exit', 'assets/mk_exit.png'],
  ['mk_battle', 'assets/mk_battle.png'],
  ['it_qingfeng_jian', 'assets/it_qingfeng_jian.jpg'],
  ['it_buyi', 'assets/it_buyi.jpg'],
  ['it_jinchuang_yao', 'assets/it_jinchuang_yao.jpg'],
  ['it_huiqi_san', 'assets/it_huiqi_san.jpg'],
  ['it_yaoxiang', 'assets/it_yaoxiang.jpg'],
  ['it_matou_zhangce', 'assets/it_matou_zhangce.jpg'],
  ['it_yipu_canye', 'assets/it_yipu_canye.jpg'],
  ['it_xuanmen_ling', 'assets/it_xuanmen_ling.jpg'],
  ['sk_liuyun_jianpu', 'assets/sk_liuyun_jianpu.jpg'],
  ['sk_poyue_shisanshi', 'assets/sk_poyue_shisanshi.jpg'],
  ['sk_huifeng_mianzhang', 'assets/sk_huifeng_mianzhang.jpg'],
  ['sk_xuanyang_guiyuan', 'assets/sk_xuanyang_guiyuan.jpg'],
  ['sk_xingyi_bu', 'assets/sk_xingyi_bu.jpg'],
  ['map_liuxi', 'assets/map_liuxi.jpg'],
  ['bg_jail', 'assets/bg_jail.jpg'],
  ['sp_lu', 'assets/sp_lu.png'],
  ['sp_guard', 'assets/sp_guard.png'],
  ['sp_thug', 'assets/sp_thug.png'],
  ['sp_vendor', 'assets/sp_vendor.png'],
  ['sp_shen', 'assets/sp_shen.png'],
  ['sp_zhao', 'assets/sp_zhao.png'],
  ['sp_popo', 'assets/sp_popo.png'],
  ['sp_folk', 'assets/sp_folk.png'],
  ['sp_rickshaw', 'assets/sp_rickshaw.png'],
  ['sp_horse', 'assets/sp_horse.png'],
  ['sp_crate', 'assets/sp_crate.png'],
  ['ui_stick', 'assets/ui_stick.png'],
];

const LOADBAR = { w: 1217, h: 222, left: 146, top: 74, right: 1071, bottom: 156 };

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    this.cameras.main.setBackgroundColor('#120e0b');
    const fallbackTitle = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 70, '九州劫', {
        fontFamily: FONT,
        fontSize: '56px',
        color: '#f3e6c8',
      })
      .setOrigin(0.5);
    const tip = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 86, '正在展开画卷…', {
        fontFamily: FONT,
        fontSize: '26px',
        color: '#cbb892',
      })
      .setOrigin(0.5);
    const fallbackTrack = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 24, 420, 16, 0x2a2118);
    const fallbackFill = this.add
      .rectangle(GAME_WIDTH / 2 - 210, GAME_HEIGHT / 2 + 24, 0, 12, 0xc6a15b)
      .setOrigin(0, 0.5);

    const barW = 560;
    const barH = Math.round((barW * LOADBAR.h) / LOADBAR.w);
    const barX = GAME_WIDTH / 2;
    const barY = GAME_HEIGHT / 2 + 24;
    const innerX = barX - barW / 2 + (barW * LOADBAR.left) / LOADBAR.w;
    const innerW = (barW * (LOADBAR.right - LOADBAR.left)) / LOADBAR.w;
    const innerH = Math.max(8, (barH * (LOADBAR.bottom - LOADBAR.top)) / LOADBAR.h);
    const ornateFill = this.add.rectangle(innerX, barY, 0, innerH - 4, 0xc45a3a).setOrigin(0, 0.5).setVisible(false);
    let ornateFrame: Phaser.GameObjects.Image | undefined;
    let titleImage: Phaser.GameObjects.Image | undefined;
    let sealImage: Phaser.GameObjects.Image | undefined;

    const paint = (value: number) => {
      fallbackFill.width = 420 * value;
      ornateFill.width = innerW * value;
    };

    this.load.on('filecomplete', (key: string) => {
      if (key === 'ui_title' && !titleImage) {
        fallbackTitle.setVisible(false);
        titleImage = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 78, 'ui_title').setDisplaySize(560, 221);
      }
      if (key === 'ui_seal' && !sealImage) {
        sealImage = this.add.image(GAME_WIDTH / 2 + 214, GAME_HEIGHT / 2 - 8, 'ui_seal').setDisplaySize(72, 80);
      }
      if (key === 'ui_loadbar' && !ornateFrame) {
        fallbackTrack.setVisible(false);
        fallbackFill.setVisible(false);
        ornateFill.setVisible(true);
        ornateFrame = this.add.image(barX, barY, 'ui_loadbar').setDisplaySize(barW, barH);
      }
    });
    this.load.on('progress', paint);
    this.load.on('complete', () => {
      fallbackTitle.destroy();
      tip.destroy();
      fallbackTrack.destroy();
      fallbackFill.destroy();
      ornateFill.destroy();
      ornateFrame?.destroy();
      titleImage?.destroy();
      sealImage?.destroy();
    });
    for (const [key, path] of ASSETS) {
      this.load.image(key, path);
    }
  }

  create(): void {
    this.scene.start('menu');
  }
}
