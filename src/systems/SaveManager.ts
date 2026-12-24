import type { PlatformAdapter } from '../platform/PlatformAdapter';
import type { SaveData } from '../types/game';

export const SAVE_VERSION = 1;
export const SLOT_COUNT = 3;

export class SaveManager {
  constructor(private readonly platform: PlatformAdapter) {}

  slotKey(slot: number | 'auto'): string {
    return slot === 'auto' ? 'jiuzhoujie:auto' : `jiuzhoujie:slot:${slot}`;
  }

  async save(slot: number | 'auto', data: SaveData): Promise<void> {
    const payload: SaveData = { ...data, version: 1, savedAt: new Date().toISOString() };
    await this.platform.saveData(this.slotKey(slot), JSON.stringify(payload));
  }

  async load(slot: number | 'auto'): Promise<SaveData | null> {
    const raw = await this.platform.loadData(this.slotKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveData;
    if (parsed.version !== SAVE_VERSION) return null;
    return parsed;
  }

  async has(slot: number | 'auto'): Promise<boolean> {
    return (await this.load(slot)) !== null;
  }

  async clear(slot: number | 'auto'): Promise<void> {
    await this.platform.removeData(this.slotKey(slot));
  }

  async listSlots(): Promise<{ slot: number | 'auto'; data: SaveData | null }[]> {
    const autosave = await this.load('auto');
    const manuals = await Promise.all(
      Array.from({ length: SLOT_COUNT }, async (_, index) => ({
        slot: (index + 1) as number,
        data: await this.load(index + 1),
      })),
    );
    return [{ slot: 'auto', data: autosave }, ...manuals];
  }
}
