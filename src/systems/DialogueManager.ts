import { DIALOGUE_ROUTES, getCharacter, getDialogue } from '../data';
import type { DialogueChoice, DialogueNode, SaveData, StoryEffects } from '../types/game';
import type { CharacterManager } from './CharacterManager';
import type { InventoryManager } from './InventoryManager';
import type { QuestManager } from './QuestManager';
import type { RelationshipManager } from './RelationshipManager';
import type { SkillManager } from './SkillManager';
import type { WorldStateManager } from './WorldStateManager';

export interface AppliedStory {
  battle?: string;
  scene?: string;
  ending?: string;
}

export class DialogueManager {
  current: DialogueNode | null = null;

  constructor(
    private readonly state: SaveData,
    private readonly world: WorldStateManager,
    private readonly inventory: InventoryManager,
    private readonly quests: QuestManager,
    private readonly relationships: RelationshipManager,
    private readonly skills: SkillManager,
    private readonly characters: CharacterManager,
  ) {}

  resolve(id: string): DialogueNode | null {
    const route = DIALOGUE_ROUTES[id];
    if (route) {
      for (const candidate of route) {
        const node = getDialogue(candidate);
        if (this.world.matches(node.require)) return node;
      }
    }
    try {
      const node = getDialogue(id);
      if (this.world.matches(node.require)) return node;
    } catch {
      return null;
    }
    return {
      id: `${id}_fallback`,
      speaker: '旁白',
      text: '眼下没有更多可说的。风从河面上吹过来，带着一点潮气。',
      next: null,
    };
  }

  start(id: string): DialogueNode | null {
    const node = this.resolve(id);
    if (!node) return null;
    this.current = node;
    this.markSeen(node.id);
    return node;
  }

  availableChoices(node: DialogueNode): DialogueChoice[] {
    return (node.choices ?? []).filter((choice) => this.world.matches(choice.require));
  }

  advance(): DialogueNode | null {
    if (!this.current?.next) {
      this.current = null;
      this.state.currentDialogue = null;
      return null;
    }
    return this.jump(this.current.next);
  }

  choose(index: number): DialogueNode | null {
    if (!this.current) return null;
    const choice = this.availableChoices(this.current)[index];
    if (!choice) return null;
    this.applyEffects(choice.effects);
    return this.jump(choice.next);
  }

  applyCurrentEffects(): AppliedStory {
    if (!this.current?.effects) return {};
    return this.applyEffects(this.current.effects);
  }

  applyEffects(effects?: StoryEffects): AppliedStory {
    const result: AppliedStory = {};
    if (!effects) return result;
    if (effects.flags) this.world.setFlags(effects.flags);
    if (effects.world) this.world.apply(effects.world);
    if (effects.time) this.world.setTime(effects.time);
    if (effects.items) {
      for (const item of effects.items) this.inventory.add(item.id, item.count);
    }
    if (effects.removeItems) {
      for (const id of effects.removeItems) this.inventory.remove(id, 1);
    }
    if (effects.skills) {
      for (const id of effects.skills) this.skills.learn(id);
    }
    if (effects.quests) {
      for (const quest of effects.quests) this.quests.apply(quest.id, quest.status, quest.stage);
    }
    if (effects.rel) {
      for (const [id, delta] of Object.entries(effects.rel)) this.relationships.apply(id, delta);
    }
    if (effects.partyAdd) {
      for (const id of effects.partyAdd) {
        this.characters.add(id);
        for (const skillId of getCharacter(id).skills) this.skills.learn(skillId);
      }
    }
    if (effects.healParty) this.characters.healParty();
    if (effects.scene) {
      this.state.sceneId = effects.scene;
      result.scene = effects.scene;
    }
    if (effects.battle) result.battle = effects.battle;
    if (effects.ending) result.ending = effects.ending;
    return result;
  }

  private jump(id: string): DialogueNode | null {
    const node = this.resolve(id) ?? getDialogue(id);
    this.current = node;
    this.state.currentDialogue = node.id;
    this.markSeen(node.id);
    return node;
  }

  private markSeen(id: string): void {
    if (!this.state.seenDialogues.includes(id)) this.state.seenDialogues.push(id);
  }
}
