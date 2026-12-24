import Phaser from 'phaser';

export class ResourceManager {
  constructor(private readonly scene: Phaser.Scene) {}

  release(keys: string[]): void {
    for (const key of keys) {
      if (this.scene.textures.exists(key)) {
        this.scene.textures.remove(key);
      }
    }
  }
}
