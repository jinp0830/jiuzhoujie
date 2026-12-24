import Phaser from 'phaser';

export class SceneManager {
  constructor(private readonly game: Phaser.Game) {}

  start(key: string, data?: object): void {
    this.game.scene.start(key, data);
  }

  launch(from: string, key: string, data?: object): void {
    this.game.scene.start(key, data);
    this.game.scene.pause(from);
  }

  stop(key: string, resume?: string): void {
    this.game.scene.stop(key);
    if (resume) this.game.scene.start(resume);
  }
}
