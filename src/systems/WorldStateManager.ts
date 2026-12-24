import type { SaveData, StoryRequire, TimeOfDay, WorldVars } from '../types/game';

const WORLD_KEYS: (keyof WorldVars)[] = ['justice', 'power', 'freedom', 'unity', 'truth', 'reputation'];

export function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

export class WorldStateManager {
  constructor(private readonly state: SaveData) {}

  get vars(): WorldVars {
    return this.state.world;
  }

  get timeOfDay(): TimeOfDay {
    return this.state.timeOfDay;
  }

  setTime(time: TimeOfDay): void {
    this.state.timeOfDay = time;
  }

  apply(delta: Partial<WorldVars>): void {
    for (const key of WORLD_KEYS) {
      const change = delta[key];
      if (typeof change === 'number') {
        this.state.world[key] = clamp(this.state.world[key] + change);
      }
    }
  }

  hasFlag(flag: string): boolean {
    return Boolean(this.state.flags[flag]);
  }

  setFlags(flags: Record<string, boolean>): void {
    for (const [key, value] of Object.entries(flags)) {
      this.state.flags[key] = value;
    }
  }

  matches(require?: StoryRequire): boolean {
    if (!require) return true;
    if (require.flags?.some((flag) => !this.hasFlag(flag))) return false;
    if (require.missingFlags?.some((flag) => this.hasFlag(flag))) return false;
    if (require.items?.some((id) => !this.state.inventory.some((slot) => slot.id === id && slot.count > 0))) {
      return false;
    }
    if (require.questActive) {
      const quest = this.state.quests.find((q) => q.id === require.questActive);
      if (!quest || quest.status !== 'active') return false;
    }
    if (require.questCompleted) {
      const quest = this.state.quests.find((q) => q.id === require.questCompleted);
      if (!quest || quest.status !== 'completed') return false;
    }
    return true;
  }
}
