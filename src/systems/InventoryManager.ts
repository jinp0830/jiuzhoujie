import { getItem } from '../data';
import type { InventorySlot, SaveData } from '../types/game';

export class InventoryManager {
  constructor(private readonly state: SaveData) {}

  list(): InventorySlot[] {
    return this.state.inventory.filter((slot) => slot.count > 0);
  }

  count(id: string): number {
    return this.state.inventory.find((slot) => slot.id === id)?.count ?? 0;
  }

  has(id: string): boolean {
    return this.count(id) > 0;
  }

  add(id: string, count = 1): void {
    const def = getItem(id);
    const existing = this.state.inventory.find((slot) => slot.id === id);
    if (existing) {
      existing.count += count;
      if (!def.stackable) existing.count = 1;
      return;
    }
    this.state.inventory.push({ id, count: def.stackable ? count : 1 });
  }

  remove(id: string, count = 1): boolean {
    const existing = this.state.inventory.find((slot) => slot.id === id);
    if (!existing || existing.count < count) return false;
    existing.count -= count;
    this.state.inventory = this.state.inventory.filter((slot) => slot.count > 0);
    return true;
  }

  equip(id: string): void {
    const def = getItem(id);
    if (!this.has(id)) return;
    if (def.type === 'weapon') this.state.equipment.weapon = id;
    if (def.type === 'armor') this.state.equipment.armor = id;
  }

  bonuses(): { atk: number; def: number } {
    const weapon = this.state.equipment.weapon ? getItem(this.state.equipment.weapon) : null;
    const armor = this.state.equipment.armor ? getItem(this.state.equipment.armor) : null;
    return {
      atk: weapon?.atkBonus ?? 0,
      def: armor?.defBonus ?? 0,
    };
  }
}
