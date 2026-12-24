import { getCharacter } from '../data';
import type { PartyMember, SaveData, Stats } from '../types/game';
import type { InventoryManager } from './InventoryManager';

export class CharacterManager {
  constructor(
    private readonly state: SaveData,
    private readonly inventory: InventoryManager,
  ) {}

  party(): PartyMember[] {
    return this.state.party;
  }

  get(id: string): PartyMember | undefined {
    return this.state.party.find((member) => member.id === id);
  }

  add(id: string): void {
    if (this.get(id)) return;
    const def = getCharacter(id);
    this.state.party.push({ id, hp: def.base.maxHp, mp: def.base.maxMp });
  }

  statsOf(id: string): Stats {
    const def = getCharacter(id);
    const member = this.get(id);
    const bonus = id === 'lu_yunzhou' ? this.inventory.bonuses() : { atk: 0, def: 0 };
    return {
      ...def.base,
      hp: member?.hp ?? def.base.hp,
      mp: member?.mp ?? def.base.mp,
      atk: def.base.atk + bonus.atk,
      def: def.base.def + bonus.def,
    };
  }

  applyVitals(id: string, hp: number, mp: number): void {
    const member = this.get(id);
    const def = getCharacter(id);
    if (!member) return;
    member.hp = Math.max(0, Math.min(def.base.maxHp, hp));
    member.mp = Math.max(0, Math.min(def.base.maxMp, mp));
  }

  healParty(): void {
    for (const member of this.state.party) {
      const def = getCharacter(member.id);
      member.hp = def.base.maxHp;
      member.mp = def.base.maxMp;
    }
  }

  restorePartial(): void {
    for (const member of this.state.party) {
      const def = getCharacter(member.id);
      member.hp = Math.min(def.base.maxHp, member.hp + Math.round(def.base.maxHp * 0.35));
      member.mp = Math.min(def.base.maxMp, member.mp + Math.round(def.base.maxMp * 0.35));
    }
  }
}
