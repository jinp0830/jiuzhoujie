import { getSkill } from '../data';
import type { LearnedSkill, SaveData, SkillDef } from '../types/game';

export const SKILL_RANKS = ['入门', '熟练', '精通', '大成', '化境'] as const;

export class SkillManager {
  constructor(private readonly state: SaveData) {}

  list(): LearnedSkill[] {
    return this.state.skills;
  }

  has(id: string): boolean {
    return this.state.skills.some((skill) => skill.id === id);
  }

  learn(id: string): boolean {
    getSkill(id);
    if (this.has(id)) return false;
    this.state.skills.push({ id, level: 1, exp: 0 });
    return true;
  }

  addExp(id: string, amount: number): void {
    const skill = this.state.skills.find((entry) => entry.id === id);
    if (!skill) return;
    skill.exp += amount;
    while (skill.level < 5 && skill.exp >= skill.level * 20) {
      skill.exp -= skill.level * 20;
      skill.level += 1;
    }
  }

  rankName(level: number): string {
    return SKILL_RANKS[Math.max(0, Math.min(4, level - 1))] ?? '入门';
  }

  powerMultiplier(id: string): number {
    const skill = this.state.skills.find((entry) => entry.id === id);
    const level = skill?.level ?? 1;
    return 1 + (level - 1) * 0.08;
  }

  describe(id: string): SkillDef {
    return getSkill(id);
  }
}
