import Phaser from 'phaser';
import { COLORS, FONT } from './theme';

const BUTTON_TEXTURE: Record<number, string> = {
  [COLORS.cinnabar]: 'ui_btn_red',
  [COLORS.moss]: 'ui_btn_green',
  [0x3d4c63]: 'ui_btn_slate',
  [0x4a3b2c]: 'ui_btn_wood',
};

export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onClick: () => void,
  fill = COLORS.cinnabar,
  fontSize = 30,
): Phaser.GameObjects.Container {
  const key = BUTTON_TEXTURE[fill] ?? 'ui_btn_red';
  const bg = scene.textures.exists(key)
    ? scene.add.nineslice(0, 0, key, undefined, w, h, 30, 30, 26, 26)
    : scene.add.rectangle(0, 0, w, h, fill, 0.94).setStrokeStyle(2, COLORS.gold, 0.8);
  const text = scene.add
    .text(0, 0, label, {
      fontFamily: FONT,
      fontSize: `${fontSize}px`,
      color: COLORS.text,
      stroke: '#1a120c',
      strokeThickness: 3,
    })
    .setOrigin(0.5);
  const container = scene.add.container(x, y, [bg, text]);
  bg.setInteractive({ useHandCursor: true });
  bg.on('pointerdown', () => {
    container.setScale(0.98);
  });
  bg.on('pointerup', () => {
    container.setScale(1);
    onClick();
  });
  bg.on('pointerout', () => container.setScale(1));
  container.setSize(w, h);
  return container;
}

export function makePanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
): Phaser.GameObjects.NineSlice | Phaser.GameObjects.Rectangle {
  if (scene.textures.exists('ui_scroll')) {
    return scene.add.nineslice(x, y, 'ui_scroll', undefined, w, h, 128, 128, 148, 168);
  }
  return scene.add.rectangle(x, y, w, h, COLORS.ink, 0.88).setStrokeStyle(2, COLORS.gold, 0.7);
}

export function makePlaque(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
): Phaser.GameObjects.NineSlice | Phaser.GameObjects.Rectangle {
  if (scene.textures.exists('ui_plaque')) {
    return scene.add.nineslice(x, y, 'ui_plaque', undefined, w, h, 42, 42, 40, 38);
  }
  return scene.add.rectangle(x, y, w, h, COLORS.ink, 0.88).setStrokeStyle(2, COLORS.gold, 0.7);
}

export function makeChronicle(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
): Phaser.GameObjects.NineSlice | Phaser.GameObjects.Rectangle {
  if (scene.textures.exists('ui_log')) {
    return scene.add.nineslice(x, y, 'ui_log', undefined, w, h, 108, 108, 86, 86);
  }
  return scene.add.rectangle(x, y, w, h, COLORS.paper, 0.96).setStrokeStyle(3, COLORS.gold, 0.9);
}

export function makeNameplate(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
): Phaser.GameObjects.Container {
  const text = scene.add
    .text(0, 0, label, {
      fontFamily: FONT,
      fontSize: '22px',
      color: '#f6edd8',
    })
    .setOrigin(0.5);
  const w = Math.max(108, Math.ceil(text.width) + 36);
  const h = 40;
  const bg = scene.textures.exists('ui_nametag')
    ? scene.add.nineslice(0, 0, 'ui_nametag', undefined, w, h, 52, 52, 16, 16)
    : scene.add.rectangle(0, 0, w, h, 0x1a1410, 0.86).setStrokeStyle(2, COLORS.gold, 0.85);
  return scene.add.container(x, y, [bg, text]);
}

export function makeDock(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
): Phaser.GameObjects.NineSlice | Phaser.GameObjects.Rectangle {
  if (scene.textures.exists('ui_dock')) {
    return scene.add.nineslice(x, y, 'ui_dock', undefined, w, h, 78, 78, 36, 36);
  }
  return scene.add.rectangle(x, y, w, h, COLORS.ink, 0.88).setStrokeStyle(2, COLORS.gold, 0.7);
}

const FRAME_TEX = { w: 512, h: 700, openW: 359, openH: 537 };
const SLOT_OPEN = 205 / 256;
const BAR_TEX = { w: 768, h: 317 };
const BAR_INSET = { x: 0.09, y: 0.155 };

export function vitalBarHeight(width: number): number {
  return Math.max(28, Math.round((width * BAR_TEX.h) / BAR_TEX.w));
}

export function framedPortraitSize(width: number, height: number): { w: number; h: number } {
  return {
    w: (width * FRAME_TEX.w) / FRAME_TEX.openW,
    h: (height * FRAME_TEX.h) / FRAME_TEX.openH,
  };
}

export function addFramedPortrait(
  scene: Phaser.Scene,
  x: number,
  y: number,
  key: string,
  width: number,
  height: number,
  highlight = false,
): Phaser.GameObjects.GameObject[] {
  const portrait = scene.add.image(x, y, key).setDisplaySize(width, height);
  if (!scene.textures.exists('ui_frame')) {
    const frame = scene.add.rectangle(x, y, width + 8, height + 8).setStrokeStyle(highlight ? 4 : 3, highlight ? 0xf0d48a : COLORS.gold, 0.95);
    return [portrait, frame];
  }
  const size = framedPortraitSize(width, height);
  const frame = scene.add.image(x, y, 'ui_frame').setDisplaySize(size.w, size.h);
  if (highlight) frame.setTint(0xffe6b0);
  return [portrait, frame];
}

export function addSlottedIcon(
  scene: Phaser.Scene,
  x: number,
  y: number,
  key: string,
  size: number,
): Phaser.GameObjects.GameObject[] {
  const parts: Phaser.GameObjects.GameObject[] = [];
  if (scene.textures.exists(key)) {
    const icon = size * SLOT_OPEN * 0.96;
    parts.push(scene.add.image(x, y, key).setDisplaySize(icon, icon));
  }
  if (scene.textures.exists('ui_slot')) {
    parts.push(scene.add.image(x, y, 'ui_slot').setDisplaySize(size, size));
  }
  return parts;
}

export function addVitalBar(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  ratio: number,
  color: number,
): Phaser.GameObjects.GameObject[] {
  const insetX = width * BAR_INSET.x;
  const insetY = height * BAR_INSET.y;
  const innerW = Math.max(4, width - insetX * 2);
  const innerH = Math.max(4, height - insetY * 2);
  const clamped = Math.max(0, Math.min(1, ratio));
  const track = scene.add.rectangle(x, y, innerW, innerH, 0x140e0a, 0.95);
  const fill = scene.add
    .rectangle(x - innerW / 2, y, Math.max(0, innerW * clamped), Math.max(2, innerH - 2), color, 1)
    .setOrigin(0, 0.5);
  const frame = scene.textures.exists('ui_hpbar')
    ? scene.add.image(x, y, 'ui_hpbar').setDisplaySize(width, height)
    : scene.add.rectangle(x, y, width, height).setStrokeStyle(2, COLORS.gold, 0.9);
  return [track, fill, frame];
}

export function bodyText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  content: string,
  size = 28,
  color = COLORS.text,
  width = 640,
): Phaser.GameObjects.Text {
  const text = scene.add.text(x, y, content, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    wordWrap: { width, useAdvancedWrap: true },
    lineSpacing: 8,
  });
  text.setData('wrapWidth', width);
  return text;
}

const LINE_START_PUNCT = /^[，。！？、；：）》」』”’…,.!?;:]/;

export function setDialogueText(target: Phaser.GameObjects.Text, content: string): void {
  const wrapWidth = Number(target.getData('wrapWidth') ?? target.style.wordWrapWidth ?? 0);
  if (wrapWidth > 0) target.setWordWrapWidth(wrapWidth, true);
  target.setText(content);
  const lines = target.getWrappedText(content);
  const flowed: string[] = [];
  for (const raw of lines) {
    let line = raw;
    while (flowed.length > 0 && line.length > 0 && LINE_START_PUNCT.test(line)) {
      const prev = flowed[flowed.length - 1];
      const mark = line[0];
      if (prev === undefined || mark === undefined) break;
      flowed[flowed.length - 1] = prev + mark;
      line = line.slice(1);
    }
    if (line.length > 0 || flowed.length === 0) flowed.push(line);
  }
  // Phaser wraps again after setText. Keep the manual line breaks so punctuation
  // does not jump back to the start of the next line.
  target.setWordWrapWidth(null);
  target.setText(flowed.join('\n'));
}
