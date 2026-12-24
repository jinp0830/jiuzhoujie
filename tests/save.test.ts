import { describe, expect, it } from 'vitest';
import { WebPlatformAdapter } from '../src/platform/WebPlatformAdapter';
import { SaveManager } from '../src/systems/SaveManager';
import { createNewSave } from '../src/systems/GameManager';

class MemoryPlatform extends WebPlatformAdapter {
  private store = new Map<string, string>();

  override async saveData(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }

  override async loadData(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  override async removeData(key: string): Promise<void> {
    this.store.delete(key);
  }
}

describe('存档', () => {
  it('可以写入并读回进度', async () => {
    const saves = new SaveManager(new MemoryPlatform());
    const data = createNewSave();
    data.flags.seen_town = true;
    data.sceneId = 'clinic';
    await saves.save(1, data);
    const loaded = await saves.load(1);
    expect(loaded?.sceneId).toBe('clinic');
    expect(loaded?.flags.seen_town).toBe(true);
  });
});
