export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export type QuestStatus = 'locked' | 'active' | 'completed' | 'failed';

export type RouteState =
  | 'unknown'
  | 'met'
  | 'familiar'
  | 'ambiguous'
  | 'trusted'
  | 'committed'
  | 'crisis'
  | 'reconciled'
  | 'parted';

export interface Stats {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
  hit: number;
  eva: number;
  crit: number;
  res: number;
}

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  age: number;
  portrait: string;
  bio: string;
  playable: boolean;
  base: Stats;
  skills: string[];
}

export interface PartyMember {
  id: string;
  hp: number;
  mp: number;
}

export interface SkillDef {
  id: string;
  name: string;
  type: string;
  desc: string;
  mpCost: number;
  power: number;
  hits: number;
  target: 'enemy' | 'ally' | 'self';
  effect?: 'damage' | 'heal' | 'restoreMp' | 'evade';
  heal?: number;
  restoreMp?: number;
  evaBonus?: number;
  unlockLevel?: number;
}

export interface LearnedSkill {
  id: string;
  level: number;
  exp: number;
}

export interface ItemDef {
  id: string;
  name: string;
  type: 'weapon' | 'armor' | 'medicine' | 'material' | 'quest';
  desc: string;
  stackable: boolean;
  usableInBattle: boolean;
  usableOutside: boolean;
  healHp?: number;
  healMp?: number;
  atkBonus?: number;
  defBonus?: number;
}

export interface InventorySlot {
  id: string;
  count: number;
}

export interface EnemyDef {
  id: string;
  name: string;
  portrait: string;
  stats: Stats;
  skills: string[];
  exp: number;
}

export interface EncounterDef {
  id: string;
  name: string;
  enemies: string[];
  canFlee: boolean;
  boss?: boolean;
  bg: string;
}

export interface WorldVars {
  justice: number;
  power: number;
  freedom: number;
  unity: number;
  truth: number;
  reputation: number;
}

export interface RelationshipState {
  id: string;
  affection: number;
  trust: number;
  ideology: number;
  bond: number;
  commitment: number;
  route_state: RouteState;
  ending: string | null;
  events: string[];
}

export interface QuestDef {
  id: string;
  name: string;
  type: 'main' | 'side' | 'character' | 'romance';
  summary: string;
  stages: { id: string; text: string }[];
}

export interface QuestProgress {
  id: string;
  status: QuestStatus;
  stage: number;
}

export interface DialogueChoice {
  text: string;
  next: string;
  important?: boolean;
  effects?: StoryEffects;
  require?: StoryRequire;
}

export interface StoryRequire {
  flags?: string[];
  missingFlags?: string[];
  items?: string[];
  questActive?: string;
  questCompleted?: string;
}

export interface StoryEffects {
  flags?: Record<string, boolean>;
  world?: Partial<WorldVars>;
  rel?: Record<string, Partial<Omit<RelationshipState, 'id' | 'events' | 'ending'>> & { event?: string }>;
  items?: InventorySlot[];
  removeItems?: string[];
  skills?: string[];
  quests?: { id: string; status?: QuestStatus; stage?: number }[];
  partyAdd?: string[];
  time?: TimeOfDay;
  scene?: string;
  battle?: string;
  ending?: string;
  healParty?: boolean;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  portrait?: string | null;
  text: string;
  next?: string | null;
  choices?: DialogueChoice[];
  effects?: StoryEffects;
  require?: StoryRequire;
}

export interface HotspotDef {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'npc' | 'exit' | 'inspect' | 'battle';
  dialogue?: string;
  targetScene?: string;
  encounter?: string;
  portrait?: string;
  require?: StoryRequire;
  hideIf?: StoryRequire;
}

export interface MapDef {
  id: string;
  name: string;
  bg: string;
  theme: string;
  hotspots: HotspotDef[];
  enterDialogue?: string;
}

export interface EndingDef {
  id: string;
  title: string;
  summary: string;
  body: string[];
}

export interface GameSettings {
  muted: boolean;
  textSpeed: 'slow' | 'normal' | 'fast';
}

export interface SaveData {
  version: 1;
  savedAt: string;
  sceneId: string;
  timeOfDay: TimeOfDay;
  flags: Record<string, boolean>;
  world: WorldVars;
  party: PartyMember[];
  inventory: InventorySlot[];
  equipment: { weapon: string | null; armor: string | null };
  skills: LearnedSkill[];
  quests: QuestProgress[];
  relationships: RelationshipState[];
  seenDialogues: string[];
  currentDialogue: string | null;
  chapterUnlocked: number;
  endingId: string | null;
  settings: GameSettings;
  playSeconds: number;
}

export interface SafeAreaInfo {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ShareData {
  title: string;
  text: string;
}
