import { getCharacter } from '../data';
import { PlatformManager } from '../platform/PlatformManager';
import type { GameSettings, SaveData } from '../types/game';
import { AudioManager } from './AudioManager';
import { BattleManager } from './BattleManager';
import { CharacterManager } from './CharacterManager';
import { DialogueManager } from './DialogueManager';
import { InventoryManager } from './InventoryManager';
import { QuestManager } from './QuestManager';
import { RelationshipManager } from './RelationshipManager';
import { SaveManager } from './SaveManager';
import { SkillManager } from './SkillManager';
import { WorldStateManager } from './WorldStateManager';

export function createNewSave(settings?: GameSettings): SaveData {
  const lu = getCharacter('lu_yunzhou');
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    sceneId: 'town',
    timeOfDay: 'dawn',
    flags: {},
    world: { justice: 10, power: 10, freedom: 10, unity: 10, truth: 0, reputation: 5 },
    party: [{ id: 'lu_yunzhou', hp: lu.base.maxHp, mp: lu.base.maxMp }],
    inventory: [
      { id: 'qingfeng_jian', count: 1 },
      { id: 'buyi', count: 1 },
      { id: 'jinchuang_yao', count: 2 },
      { id: 'huiqi_san', count: 1 },
    ],
    equipment: { weapon: 'qingfeng_jian', armor: 'buyi' },
    skills: [{ id: 'liuyun_jianpu', level: 1, exp: 0 }],
    quests: [
      { id: 'mq_prologue', status: 'active', stage: 0 },
      { id: 'sq_medicine', status: 'locked', stage: 0 },
      { id: 'sq_dock', status: 'locked', stage: 0 },
    ],
    relationships: [
      {
        id: 'shen_qinghan',
        affection: 0,
        trust: 0,
        ideology: 10,
        bond: 0,
        commitment: 0,
        route_state: 'unknown',
        ending: null,
        events: [],
      },
    ],
    seenDialogues: [],
    currentDialogue: null,
    chapterUnlocked: 0,
    endingId: null,
    settings: settings ?? { muted: false, textSpeed: 'normal' },
    playSeconds: 0,
  };
}

export class GameManager {
  readonly platform = new PlatformManager();
  readonly saves: SaveManager;
  readonly audio = new AudioManager();
  readonly battle = new BattleManager();
  state: SaveData;
  world: WorldStateManager;
  inventory: InventoryManager;
  skills: SkillManager;
  characters: CharacterManager;
  quests: QuestManager;
  relationships: RelationshipManager;
  dialogue: DialogueManager;
  pendingBattle: string | null = null;
  pendingScene: string | null = null;
  lastEncounter: string | null = null;

  constructor() {
    this.saves = new SaveManager(this.platform.adapter);
    this.state = createNewSave();
    this.world = new WorldStateManager(this.state);
    this.inventory = new InventoryManager(this.state);
    this.skills = new SkillManager(this.state);
    this.characters = new CharacterManager(this.state, this.inventory);
    this.quests = new QuestManager(this.state);
    this.relationships = new RelationshipManager(this.state);
    this.dialogue = new DialogueManager(
      this.state,
      this.world,
      this.inventory,
      this.quests,
      this.relationships,
      this.skills,
      this.characters,
    );
  }

  newGame(): void {
    this.loadState(createNewSave(this.state.settings));
  }

  loadState(data: SaveData): void {
    this.state = data;
    this.world = new WorldStateManager(this.state);
    this.inventory = new InventoryManager(this.state);
    this.skills = new SkillManager(this.state);
    this.characters = new CharacterManager(this.state, this.inventory);
    this.quests = new QuestManager(this.state);
    this.relationships = new RelationshipManager(this.state);
    this.dialogue = new DialogueManager(
      this.state,
      this.world,
      this.inventory,
      this.quests,
      this.relationships,
      this.skills,
      this.characters,
    );
    this.audio.setMuted(this.state.settings.muted);
  }

  async autosave(): Promise<void> {
    await this.saves.save('auto', this.state);
  }

  async saveSlot(slot: number): Promise<void> {
    await this.saves.save(slot, this.state);
  }

  async loadSlot(slot: number | 'auto'): Promise<boolean> {
    const data = await this.saves.load(slot);
    if (!data) return false;
    this.loadState(data);
    return true;
  }

  partyForBattle() {
    return this.state.party.map((member) => ({
      id: member.id,
      hp: member.hp,
      mp: member.mp,
      skills: this.skillsFor(member.id),
      stats: this.characters.statsOf(member.id),
    }));
  }

  skillsFor(characterId: string): string[] {
    const learned = this.state.skills.map((skill) => skill.id);
    const def = getCharacter(characterId);
    return def.skills.filter((id) => learned.includes(id) || characterId !== 'lu_yunzhou').concat(
      characterId === 'lu_yunzhou' ? learned.filter((id) => !def.skills.includes(id)) : [],
    );
  }

  applyBattleResult(result: 'player' | 'enemy' | 'fled'): void {
    for (const member of this.battle.exportParty()) {
      this.characters.applyVitals(member.id, member.hp, member.mp);
    }
    if (result === 'player') {
      for (const skill of this.state.skills) this.skills.addExp(skill.id, 8);
      this.characters.restorePartial();
    }
  }

  resolveEnding(): string {
    const rel = this.relationships.get('shen_qinghan');
    const together =
      this.world.hasFlag('shared_page') &&
      (this.world.hasFlag('told_secret') || this.world.hasFlag('saved_enemy')) &&
      rel.trust >= 8;
    const endingId = together ? 'ending_together' : 'ending_alone';
    this.state.endingId = endingId;
    rel.ending = together ? '同行' : '疏离';
    rel.route_state = together ? 'familiar' : rel.trust < 6 ? 'crisis' : 'met';
    this.quests.complete('mq_prologue');
    this.state.chapterUnlocked = 1;
    return endingId;
  }
}

export const gameManager = new GameManager();
