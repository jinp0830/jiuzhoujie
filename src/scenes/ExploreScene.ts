import Phaser from 'phaser';
import { getItem, getMap, getQuest, getSkill } from '../data';
import { gameManager } from '../systems/GameManager';
import type { DialogueNode, HotspotDef } from '../types/game';
import { addFramedPortrait, addSlottedIcon, bodyText, framedPortraitSize, makeButton, makeChronicle, makeDock, makeNameplate, makePanel, makePlaque, setDialogueText } from '../ui/widgets';
import { backgroundTint, exploreBackground } from '../ui/backgrounds';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH, TIME_LABEL } from '../ui/theme';

function bagPanelSize(count: number): { w: number; h: number } {
  const rows = Math.max(1, Math.ceil(count / 2));
  return { w: 680, h: rows > 2 ? 1080 : 840 };
}

function skillPanelSize(count: number): { w: number; h: number } {
  if (count > 3) return { w: 680, h: 980 };
  return { w: 680, h: Math.max(640, 300 + count * 176) };
}

function balanceBagDesc(text: string, maxChars = 16): string {
  if (text.length <= maxChars) return text;
  const marks = new Set(['。', '，', '、', '；', '：']);
  let breakAt = -1;
  for (let i = 0; i < text.length - 1; i++) {
    const head = i + 1;
    const tail = text.length - head;
    if (marks.has(text[i] ?? '') && head >= 6 && tail >= 4 && head <= maxChars + 2 && tail <= maxChars + 2) {
      breakAt = head;
    }
  }
  if (breakAt > 0) return `${text.slice(0, breakAt)}\n${text.slice(breakAt)}`;
  const mid = Math.ceil(text.length / 2);
  return `${text.slice(0, mid)}\n${text.slice(mid)}`;
}

interface ExploreData {
  battleResult?: 'player' | 'enemy' | 'fled';
  encounterId?: string;
}

export class ExploreScene extends Phaser.Scene {
  private hotspotLayer?: Phaser.GameObjects.Container;
  private hud?: Phaser.GameObjects.Container;
  private menuBar?: Phaser.GameObjects.Container;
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

  private backgroundKey(mapId: string, bg: string): string {
    return exploreBackground(mapId, bg, gameManager.state.timeOfDay, gameManager.world.hasFlag('raid_started'));
  }

  private theme(): 'town' | 'clinic' | 'wild' {
    const id = gameManager.state.sceneId;
    if (id === 'clinic') return 'clinic';
    if (id === 'wild' || id === 'dungeon' || id === 'manor') return 'wild';
    return 'town';
  }

  private drawWorld(): void {
    const map = getMap(gameManager.state.sceneId);
    const bgKey = this.backgroundKey(map.id, map.bg);
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, bgKey).setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
    bg.setTint(backgroundTint(bgKey, gameManager.state.timeOfDay));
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
        const portraitY = cy - 28;
        const parts = addFramedPortrait(this, cx, portraitY, `pt_${spot.portrait}`, 96, 128);
        for (const part of parts) {
          if ('setInteractive' in part) {
            (part as Phaser.GameObjects.Image).setInteractive({ useHandCursor: true });
            part.on('pointerup', () => this.onHotspot(spot));
          }
        }
        this.hotspotLayer.add(parts);
      } else {
        const markerKey = spot.kind === 'exit' ? 'mk_exit' : spot.kind === 'battle' ? 'mk_battle' : 'mk_inspect';
        const marker = this.add
          .image(cx, cy - 18, markerKey)
          .setDisplaySize(62, 62)
          .setInteractive({ useHandCursor: true });
        marker.on('pointerup', () => this.onHotspot(spot));
        const baseScale = marker.scaleX;
        this.tweens.add({
          targets: marker,
          scaleX: baseScale * 1.08,
          scaleY: baseScale * 1.08,
          duration: 900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.hotspotLayer.add(marker);
      }
      const frameH = framedPortraitSize(96, 128).h;
      const labelY = spot.portrait ? cy - 28 + frameH / 2 + 22 : cy + 28;
      this.hotspotLayer.add(makeNameplate(this, cx, labelY, spot.label));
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
    const top = makePlaque(this, GAME_WIDTH / 2, 96, 718, 164);
    const title = this.add.text(70, 52, `${map.name} · ${TIME_LABEL[gameManager.state.timeOfDay]}`, {
      fontFamily: FONT,
      fontSize: '28px',
      color: COLORS.textDark,
    });
    const quest = this.add.text(70, 92, gameManager.quests.currentMainText(), {
      fontFamily: FONT,
      fontSize: '22px',
      color: COLORS.paperMuted,
      wordWrap: { width: 610, useAdvancedWrap: true },
    });
    const bar = makeDock(this, GAME_WIDTH / 2, 1262, 742, 128);
    this.hud = this.add.container(0, 0, [top, title, quest]);
    this.menuBar = this.add.container(0, 0, [bar]);
    const labels: [string, () => void][] = [
      ['任务', () => this.openQuestPanel()],
      ['人物', () => this.openPeoplePanel()],
      ['背包', () => this.openBagPanel()],
      ['武学', () => this.openSkillPanel()],
      ['存档', () => this.openSavePanel()],
    ];
    labels.forEach(([label, fn], index) => {
      const btn = makeButton(this, 90 + index * 142, 1262, 128, 72, label, fn, 0x3d4c63, 26);
      this.menuBar?.add(btn);
    });
    this.menuBar.setVisible(!this.dialogueBox && !this.panel);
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
    this.hotspotLayer?.setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.28);
    const panel = this.add.image(GAME_WIDTH / 2, 1000, 'ui_panel').setDisplaySize(730, 470);
    const portraitKey = node.portrait ? `pt_${node.portrait}` : node.speaker === '旁白' ? 'pt_narrator' : '';
    const hasPortrait = Boolean(portraitKey && this.textures.exists(portraitKey));
    const portraitParts = hasPortrait
      ? addFramedPortrait(this, 132, 848, portraitKey, 132, 176)
      : [this.add.rectangle(132, 848, 10, 10, 0x000000, 0)];
    const name = this.add
      .text(hasPortrait ? 236 : 72, 808, node.speaker, {
        fontFamily: FONT,
        fontSize: '30px',
        color: '#6b2a22',
      })
      .setOrigin(0, 0.5);
    const text = bodyText(this, hasPortrait ? 236 : 72, 842, '', 26, '#2a2118', hasPortrait ? 420 : 580);
    this.fullText = node.text;
    this.dialogueBox = this.add.container(0, 0, [dim, panel, ...portraitParts, name, text]);
    this.menuBar?.setVisible(false);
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
        setDialogueText(target, this.fullText.slice(0, i));
        if (i >= this.fullText.length) {
          this.typing?.remove(false);
          this.showDialogueControls(node);
        }
      },
    });
    this.input.once('pointerup', () => {
      if (!this.dialogueBox) return;
      this.typing?.remove(false);
      setDialogueText(target, this.fullText);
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
    const panel = makeChronicle(this, GAME_WIDTH / 2, 640, 640, 400);
    const text = bodyText(this, 118, 500, '力有未逮。可以再战，或读取自动存档。', 30, COLORS.textDark, 514);
    const retry = makeButton(this, GAME_WIDTH / 2, 640, 320, 72, '再战', () => {
      gameManager.characters.healParty();
      if (gameManager.lastEncounter) this.startBattle(gameManager.lastEncounter);
    });
    const load = makeButton(this, GAME_WIDTH / 2, 730, 320, 72, '读取自动存档', () => {
      void gameManager.loadSlot('auto').then(() => this.scene.restart({}));
    }, COLORS.moss);
    this.panel.add([dim, panel, text, retry, load]);
    this.hotspotLayer?.setVisible(false);
    this.menuBar?.setVisible(false);
  }

  private openQuestPanel(): void {
    this.openPanel('任务', (box) => {
      const lines = gameManager.quests.list().map((quest) => {
        const def = getQuest(quest.id);
        const stage = def.stages[quest.stage]?.text ?? def.summary;
        const status = { locked: '未开启', active: '进行中', completed: '已完成', failed: '已失败' }[quest.status];
        return `${def.name}〔${status}〕\n${stage}`;
      });
      box.add(bodyText(this, -188, -168, lines.join('\n\n'), 26, COLORS.textDark, 400));
    });
  }

  private openPeoplePanel(): void {
    this.openPanel('人物关系', (box) => {
      const lu = gameManager.characters.statsOf('lu_yunzhou');
      const shen = gameManager.characters.statsOf('shen_qinghan');
      const rel = gameManager.relationships.get('shen_qinghan');
      box.add(addFramedPortrait(this, -188, -156, 'pt_lu', 108, 144));
      box.add(
        bodyText(
          this,
          -96,
          -214,
          `陆云舟 · 柳溪陆氏后人\n气血 ${lu.hp}/${lu.maxHp}  内力 ${lu.mp}/${lu.maxMp}\n攻击 ${lu.atk}  防御 ${lu.def}`,
          22,
          COLORS.textDark,
          320,
        ),
      );
      box.add(addFramedPortrait(this, -188, 62, 'pt_shen', 108, 144));
      const joined = gameManager.state.party.some((member) => member.id === 'shen_qinghan');
      box.add(
        bodyText(
          this,
          -96,
          2,
          joined
            ? `沈清寒 · 青禾医馆传人\n好感 ${rel.affection}  信任 ${rel.trust}  羁绊 ${rel.bond}\n${gameManager.relationships.routeLabel(rel.route_state)}\n气血 ${shen.hp}/${shen.maxHp}  内力 ${shen.mp}/${shen.maxMp}`
            : '沈清寒 · 青禾医馆传人\n尚未同行。旧宅之后，或可在医馆相见。',
          22,
          COLORS.textDark,
          320,
        ),
      );
    });
  }

  private openBagPanel(): void {
    this.openPanel('背包', (box) => {
      const slots = gameManager.inventory.list();
      if (slots.length === 0) {
        box.add(bodyText(this, -188, -40, '行囊空空。', 26, COLORS.textDark, 400));
        return;
      }
      const size = bagPanelSize(slots.length);
      const row = size.h > 900 ? 208 : 220;
      const top = -size.h / 2 + 168;
      slots.forEach((slot, index) => {
        const item = getItem(slot.id);
        const x = index % 2 === 0 ? -158 : 158;
        const y = top + Math.floor(index / 2) * row;
        box.add(addSlottedIcon(this, x, y, `it_${slot.id}`, 128));
        box.add(
          this.add
            .text(x, y + 74, `${item.name} ×${slot.count}`, {
              fontFamily: FONT,
              fontSize: '22px',
              color: COLORS.textDark,
              align: 'center',
            })
            .setOrigin(0.5, 0),
        );
        box.add(
          this.add
            .text(x, y + 104, balanceBagDesc(item.desc), {
              fontFamily: FONT,
              fontSize: '17px',
              color: COLORS.paperMuted,
              align: 'center',
            })
            .setOrigin(0.5, 0),
        );
      });
    }, bagPanelSize(gameManager.inventory.list().length));
  }

  private openSkillPanel(): void {
    const skills = gameManager.skills.list();
    const crowded = skills.length > 3;
    const size = skillPanelSize(skills.length);
    this.openPanel('武学', (box) => {
      skills.forEach((skill, index) => {
        const def = getSkill(skill.id);
        const row = crowded ? 148 : 176;
        const block = (skills.length - 1) * row;
        const y = skills.length <= 2 ? -block / 2 - 12 + index * row : -size.h / 2 + 176 + index * row;
        box.add(addSlottedIcon(this, -188, y, `sk_${skill.id}`, crowded ? 112 : 148));
        box.add(bodyText(this, -100, y - 42, `${def.name} · ${def.type} · ${gameManager.skills.rankName(skill.level)}`, 26, COLORS.textDark, 360));
        box.add(bodyText(this, -100, y + 2, def.desc, 20, COLORS.paperMuted, 360));
      });
    }, size);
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

  private openPanel(
    title: string,
    fill: (box: Phaser.GameObjects.Container) => void,
    size: { w: number; h: number } = { w: 680, h: 680 },
  ): void {
    if (this.dialogueBox) return;
    this.closePanel();
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.5);
    const panel = makePanel(this, 0, 0, size.w, size.h);
    const heading = this.add
      .text(0, -size.h / 2 + 54, title, { fontFamily: FONT, fontSize: '34px', color: COLORS.textDark })
      .setOrigin(0.5);
    const close = makeButton(this, 0, size.h / 2 - 48, 220, 64, '关闭', () => this.closePanel(), COLORS.moss);
    const box = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2, [panel, heading, close]);
    fill(box);
    this.panel = this.add.container(0, 0, [dim, box]);
    this.hotspotLayer?.setVisible(false);
    this.menuBar?.setVisible(false);
  }

  private closePanel(): void {
    this.panel?.destroy(true);
    this.panel = undefined;
    this.hotspotLayer?.setVisible(!this.dialogueBox);
    this.menuBar?.setVisible(!this.dialogueBox);
  }

  private flash(message: string): void {
    const tip = this.add
      .text(GAME_WIDTH / 2, 200, message, { fontFamily: FONT, fontSize: '26px', color: '#f3e6c8' })
      .setOrigin(0.5);
    this.time.delayedCall(1000, () => tip.destroy());
  }
}
