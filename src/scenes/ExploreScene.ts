import Phaser from 'phaser';
import { getItem, getMap, getQuest, getSkill } from '../data';
import { gameManager } from '../systems/GameManager';
import type { DialogueNode, HotspotDef } from '../types/game';
import { bodyText, makeButton, makePanel } from '../ui/widgets';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH, TIME_LABEL, TIME_TINT } from '../ui/theme';

interface ExploreData {
  battleResult?: 'player' | 'enemy' | 'fled';
  encounterId?: string;
}

export class ExploreScene extends Phaser.Scene {
  private hotspotLayer?: Phaser.GameObjects.Container;
  private hud?: Phaser.GameObjects.Container;
  private dialogueBox?: Phaser.GameObjects.Container;
  private panel?: Phaser.GameObjects.Container;
  private typing?: Phaser.Time.TimerEvent;
  private fullText = '';
  private busy = false;

  constructor() {
    super('explore');
  }

  create(data: ExploreData): void {
    this.busy = false;
    const battleResult = data.battleResult;
    const encounterId = data.encounterId;
    this.scene.settings.data = {};
    this.cameras.main.fadeIn(240, 18, 14, 10);
    this.drawWorld();
    this.drawHud();
    gameManager.audio.play(this.theme());
    void gameManager.autosave();

    if (battleResult) {
      this.handleBattleReturn({ battleResult, encounterId });
      return;
    }
    const map = getMap(gameManager.state.sceneId);
    if (map.enterDialogue && !gameManager.dialogue.current) {
      const node = gameManager.dialogue.resolve(map.enterDialogue);
      if (node && node.id !== `${map.enterDialogue}_fallback` && !gameManager.state.seenDialogues.includes(node.id)) {
        this.openDialogue(map.enterDialogue);
      }
    }
  }

  private theme(): 'town' | 'clinic' | 'wild' {
    const id = gameManager.state.sceneId;
    if (id === 'clinic') return 'clinic';
    if (id === 'wild' || id === 'dungeon' || id === 'manor') return 'wild';
    return 'town';
  }

  private drawWorld(): void {
    const map = getMap(gameManager.state.sceneId);
    const bgKey =
      map.id === 'manor' && gameManager.world.hasFlag('raid_started') ? 'bg_manor_burned' : `bg_${map.bg}`;
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, bgKey).setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
    bg.setTint(TIME_TINT[gameManager.state.timeOfDay] ?? 0xffffff);
    this.hotspotLayer = this.add.container(0, 0);
    for (const spot of map.hotspots) {
      if (!this.visible(spot)) continue;
      const cx = spot.x + spot.w / 2;
      const cy = spot.y + spot.h / 2;
      const hit = this.add
        .rectangle(cx, cy, spot.w, spot.h, 0x000000, 0.001)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.onHotspot(spot));
      this.hotspotLayer.add(hit);
      if (spot.portrait && this.textures.exists(`pt_${spot.portrait}`)) {
        const portrait = this.add
          .image(cx, cy - 18, `pt_${spot.portrait}`)
          .setDisplaySize(108, 144)
          .setInteractive({ useHandCursor: true });
        portrait.on('pointerup', () => this.onHotspot(spot));
        const frame = this.add.rectangle(cx, cy - 18, 114, 150).setStrokeStyle(3, COLORS.gold, 0.9);
        this.hotspotLayer.add([portrait, frame]);
      } else {
        const marker = this.add.circle(cx, cy - 8, 10, COLORS.gold, 0.85).setStrokeStyle(2, 0x2a2118, 0.8);
        this.hotspotLayer.add(marker);
      }
      const label = this.add
        .text(cx, spot.portrait ? cy + 68 : cy + 16, spot.label, {
          fontFamily: FONT,
          fontSize: '22px',
          color: '#f6edd8',
          backgroundColor: 'rgba(26,20,16,0.72)',
          padding: { x: 8, y: 4 },
        })
        .setOrigin(0.5, 0);
      this.hotspotLayer.add(label);
    }
  }

  private visible(spot: HotspotDef): boolean {
    if (!gameManager.world.matches(spot.require)) return false;
    if (spot.hideIf && gameManager.world.matches(spot.hideIf)) return false;
    return true;
  }

  private drawHud(): void {
    this.hud?.destroy(true);
    const map = getMap(gameManager.state.sceneId);
    const top = makePanel(this, GAME_WIDTH / 2, 70, 710, 110);
    const title = this.add.text(40, 30, `${map.name} · ${TIME_LABEL[gameManager.state.timeOfDay]}`, {
      fontFamily: FONT,
      fontSize: '28px',
      color: COLORS.text,
    });
    const quest = this.add.text(40, 70, gameManager.quests.currentMainText(), {
      fontFamily: FONT,
      fontSize: '22px',
      color: COLORS.muted,
      wordWrap: { width: 660 },
    });
    const bar = makePanel(this, GAME_WIDTH / 2, 1260, 730, 120);
    this.hud = this.add.container(0, 0, [top, title, quest, bar]);
    const labels: [string, () => void][] = [
      ['任务', () => this.openQuestPanel()],
      ['人物', () => this.openPeoplePanel()],
      ['背包', () => this.openBagPanel()],
      ['武学', () => this.openSkillPanel()],
      ['存档', () => this.openSavePanel()],
    ];
    labels.forEach(([label, fn], index) => {
      const btn = makeButton(this, 90 + index * 142, 1260, 128, 72, label, fn, 0x3d4c63);
      this.hud?.add(btn);
    });
  }

  private onHotspot(spot: HotspotDef): void {
    if (this.busy || this.dialogueBox || this.panel) return;
    gameManager.audio.beep(440);
    if (spot.kind === 'exit' && spot.targetScene) {
      if (spot.dialogue) {
        const node = gameManager.dialogue.resolve(spot.dialogue);
        if (node && !node.id.endsWith('_fallback') && gameManager.world.matches(node.require)) {
          this.openDialogue(spot.dialogue);
          return;
        }
      }
      this.changeScene(spot.targetScene);
      return;
    }
    if (spot.dialogue) this.openDialogue(spot.dialogue);
  }

  private changeScene(sceneId: string): void {
    gameManager.state.sceneId = sceneId;
    this.scene.restart({});
  }

  private openDialogue(id: string): void {
    const node = gameManager.dialogue.start(id);
    if (!node) return;
    this.renderDialogue(node);
    const applied = gameManager.dialogue.applyCurrentEffects();
    this.afterEffects(applied);
  }

  private renderDialogue(node: DialogueNode): void {
    this.dialogueBox?.destroy(true);
    this.typing?.remove(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.28);
    const panel = this.add.image(GAME_WIDTH / 2, 1000, 'ui_panel').setDisplaySize(730, 470);
    const portraitKey = node.portrait ? `pt_${node.portrait}` : '';
    const portrait =
      portraitKey && this.textures.exists(portraitKey)
        ? this.add.image(128, 860, portraitKey).setDisplaySize(150, 200)
        : this.add.rectangle(128, 860, 10, 10, 0x000000, 0);
    const name = this.add
      .text(node.portrait ? 236 : 78, 812, node.speaker, {
        fontFamily: FONT,
        fontSize: '30px',
        color: '#6b2a22',
      })
      .setOrigin(0, 0.5);
    const text = bodyText(this, node.portrait ? 236 : 78, 846, '', 26, '#2a2118', node.portrait ? 440 : 590);
    this.fullText = node.text;
    this.dialogueBox = this.add.container(0, 0, [dim, panel, portrait, name, text]);
    this.typeText(text, node);
  }

  private typeText(target: Phaser.GameObjects.Text, node: DialogueNode): void {
    const speed = gameManager.state.settings.textSpeed;
    const delay = speed === 'slow' ? 36 : speed === 'fast' ? 8 : 18;
    let i = 0;
    target.setText('');
    this.typing = this.time.addEvent({
      delay,
      loop: true,
      callback: () => {
        i += 1;
        target.setText(this.fullText.slice(0, i));
        if (i >= this.fullText.length) {
          this.typing?.remove(false);
          this.showDialogueControls(node);
        }
      },
    });
    this.input.once('pointerup', () => {
      if (!this.dialogueBox) return;
      this.typing?.remove(false);
      target.setText(this.fullText);
      this.showDialogueControls(node);
    });
  }

  private showDialogueControls(node: DialogueNode): void {
    if (!this.dialogueBox) return;
    const choices = gameManager.dialogue.availableChoices(node);
    if (choices.length > 0) {
      choices.forEach((choice, index) => {
        const btn = makeButton(
          this,
          GAME_WIDTH / 2,
          1068 + index * 78,
          640,
          68,
          choice.text,
          () => this.pickChoice(index),
          choice.important ? COLORS.cinnabar : 0x3d4c63,
        );
        this.dialogueBox?.add(btn);
      });
      const hint = this.add
        .text(GAME_WIDTH / 2, 1024, '重要抉择', {
          fontFamily: FONT,
          fontSize: '22px',
          color: '#6b2a22',
        })
        .setOrigin(0.5);
      if (choices.some((c) => c.important)) this.dialogueBox.add(hint);
      else hint.destroy();
      return;
    }
    const next = makeButton(this, 560, 1120, 200, 68, '继续', () => this.continueDialogue(), COLORS.moss);
    this.dialogueBox.add(next);
  }

  private pickChoice(index: number): void {
    const next = gameManager.dialogue.choose(index);
    if (!next) {
      this.closeDialogue();
      return;
    }
    this.renderDialogue(next);
    const applied = gameManager.dialogue.applyCurrentEffects();
    this.afterEffects(applied);
  }

  private continueDialogue(): void {
    const next = gameManager.dialogue.advance();
    if (!next) {
      this.closeDialogue();
      return;
    }
    this.renderDialogue(next);
    const applied = gameManager.dialogue.applyCurrentEffects();
    this.afterEffects(applied);
  }

  private afterEffects(applied: { battle?: string; scene?: string; ending?: string }): void {
    if (applied.battle) gameManager.pendingBattle = applied.battle;
    if (applied.scene) gameManager.pendingScene = applied.scene;
    if (applied.ending) {
      const endingId = applied.ending === 'auto' ? gameManager.resolveEnding() : applied.ending;
      this.scene.start('ending', { endingId });
    }
  }

  private closeDialogue(): void {
    this.dialogueBox?.destroy(true);
    this.dialogueBox = undefined;
    if (gameManager.pendingBattle) {
      const encounterId = gameManager.pendingBattle;
      gameManager.pendingBattle = null;
      this.startBattle(encounterId);
      return;
    }
    if (gameManager.pendingScene) {
      const sceneId = gameManager.pendingScene;
      gameManager.pendingScene = null;
      this.changeScene(sceneId);
      return;
    }
    this.scene.restart({});
  }

  private startBattle(encounterId: string): void {
    gameManager.lastEncounter = encounterId;
    this.scene.start('battle', { encounterId });
  }

  private handleBattleReturn(data: ExploreData): void {
    const encounterId = data.encounterId ?? gameManager.lastEncounter;
    if (data.battleResult === 'enemy') {
      this.openDefeat();
      return;
    }
    if (data.battleResult === 'fled') {
      this.scene.restart({});
      return;
    }
    const follow: Record<string, string> = {
      battle_escape: 'after_escape',
      battle_reeds: 'reeds_win',
      battle_dock: 'dock_after',
      battle_cellar: 'cellar_win',
      battle_boss: 'boss_win',
    };
    const next = encounterId ? follow[encounterId] : undefined;
    if (next) this.openDialogue(next);
  }

  private openDefeat(): void {
    this.panel = this.add.container(0, 0);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.6);
    const panel = makePanel(this, GAME_WIDTH / 2, 640, 600, 360);
    const text = bodyText(this, 120, 520, '力有未逮。可以再战，或读取自动存档。', 30, COLORS.text, 500);
    const retry = makeButton(this, GAME_WIDTH / 2, 640, 320, 72, '再战', () => {
      gameManager.characters.healParty();
      if (gameManager.lastEncounter) this.startBattle(gameManager.lastEncounter);
    });
    const load = makeButton(this, GAME_WIDTH / 2, 730, 320, 72, '读取自动存档', () => {
      void gameManager.loadSlot('auto').then(() => this.scene.restart({}));
    }, COLORS.moss);
    this.panel.add([dim, panel, text, retry, load]);
  }

  private openQuestPanel(): void {
    this.openPanel('任务', (box) => {
      const lines = gameManager.quests.list().map((quest) => {
        const def = getQuest(quest.id);
        const stage = def.stages[quest.stage]?.text ?? def.summary;
        return `${def.name}〔${quest.status}〕\n${stage}`;
      });
      box.add(bodyText(this, -280, -160, lines.join('\n\n'), 26, COLORS.text, 560));
    });
  }

  private openPeoplePanel(): void {
    this.openPanel('人物关系', (box) => {
      const rel = gameManager.relationships.get('shen_qinghan');
      const portrait = this.add.image(-180, -20, 'pt_shen').setDisplaySize(150, 200);
      const info = bodyText(
        this,
        -60,
        -160,
        `沈清寒\n医馆传人，二十三岁。\n好感 ${rel.affection}  信任 ${rel.trust}\n理念 ${rel.ideology}  羁绊 ${rel.bond}\n阶段：${gameManager.relationships.routeLabel(rel.route_state)}\n事件：${rel.events.join('、') || '尚未展开'}`,
        26,
        COLORS.text,
        340,
      );
      box.add(portrait);
      box.add(info);
    });
  }

  private openBagPanel(): void {
    this.openPanel('背包', (box) => {
      const lines = gameManager.inventory.list().map((slot) => {
        const item = getItem(slot.id);
        return `${item.name} ×${slot.count}  ${item.desc}`;
      });
      box.add(bodyText(this, -280, -170, lines.join('\n') || '行囊空空。', 24, COLORS.text, 560));
    });
  }

  private openSkillPanel(): void {
    this.openPanel('武学', (box) => {
      const lines = gameManager.skills.list().map((skill) => {
        const def = getSkill(skill.id);
        return `${def.name} · ${def.type} · ${gameManager.skills.rankName(skill.level)}\n${def.desc}`;
      });
      box.add(bodyText(this, -280, -170, lines.join('\n\n'), 24, COLORS.text, 560));
    });
  }

  private openSavePanel(): void {
    this.openPanel('存档', (box) => {
      box.add(makeButton(this, 0, -80, 360, 68, '保存到槽位 1', () => void this.saveAndHint(1)));
      box.add(makeButton(this, 0, 0, 360, 68, '保存到槽位 2', () => void this.saveAndHint(2), COLORS.moss));
      box.add(makeButton(this, 0, 80, 360, 68, '保存到槽位 3', () => void this.saveAndHint(3), 0x3d4c63));
      box.add(
        makeButton(this, 0, 160, 360, 68, '读取自动存档', () => {
          void gameManager.loadSlot('auto').then((ok) => {
            if (ok) this.scene.restart({});
          });
        }, 0x4a3b2c),
      );
    });
  }

  private async saveAndHint(slot: number): Promise<void> {
    await gameManager.saveSlot(slot);
    this.flash(`已写入槽位 ${slot}`);
  }

  private openPanel(title: string, fill: (box: Phaser.GameObjects.Container) => void): void {
    if (this.dialogueBox) return;
    this.closePanel();
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.5);
    const panel = makePanel(this, 0, 0, 660, 620);
    const heading = this.add.text(0, -270, title, { fontFamily: FONT, fontSize: '34px', color: COLORS.text }).setOrigin(0.5);
    const close = makeButton(this, 0, 260, 220, 64, '关闭', () => this.closePanel(), COLORS.moss);
    const box = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2, [panel, heading, close]);
    fill(box);
    this.panel = this.add.container(0, 0, [dim, box]);
  }

  private closePanel(): void {
    this.panel?.destroy(true);
    this.panel = undefined;
  }

  private flash(message: string): void {
    const tip = this.add
      .text(GAME_WIDTH / 2, 200, message, { fontFamily: FONT, fontSize: '26px', color: '#f3e6c8' })
      .setOrigin(0.5);
    this.time.delayedCall(1000, () => tip.destroy());
  }
}
