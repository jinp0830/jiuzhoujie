import Phaser from 'phaser';
import { COLORS, FONT } from './theme';

export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onClick: () => void,
  fill = COLORS.cinnabar,
): Phaser.GameObjects.Container {
  const bg = scene.add.rectangle(0, 0, w, h, fill, 0.94).setStrokeStyle(2, COLORS.gold, 0.8);
  const text = scene.add
    .text(0, 0, label, {
      fontFamily: FONT,
      fontSize: '30px',
      color: COLORS.text,
    })
    .setOrigin(0.5);
  const container = scene.add.container(x, y, [bg, text]);
  bg.setInteractive({ useHandCursor: true });
  bg.on('pointerdown', () => {
    bg.setScale(0.98);
  });
  bg.on('pointerup', () => {
    bg.setScale(1);
    onClick();
  });
  bg.on('pointerout', () => bg.setScale(1));
  container.setSize(w, h);
  return container;
}

export function makePanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Rectangle {
  return scene.add.rectangle(x, y, w, h, COLORS.ink, 0.88).setStrokeStyle(2, COLORS.gold, 0.7);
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
  return scene.add.text(x, y, content, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    wordWrap: { width, useAdvancedWrap: true },
    lineSpacing: 8,
  });
}
