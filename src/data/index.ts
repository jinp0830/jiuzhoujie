import characters from './characters.json';
import skills from './skills.json';
import items from './items.json';
import enemies from './enemies.json';
import encounters from './encounters.json';
import quests from './quests.json';
import endings from './endings.json';
import maps from './maps.json';
import dialogues from './dialogues.json';
import type {
  CharacterDef,
  DialogueNode,
  EncounterDef,
  EndingDef,
  EnemyDef,
  ItemDef,
  MapDef,
  QuestDef,
  SkillDef,
} from '../types/game';

export const CHARACTERS = characters as CharacterDef[];
export const SKILLS = skills as SkillDef[];
export const ITEMS = items as ItemDef[];
export const ENEMIES = enemies as EnemyDef[];
export const ENCOUNTERS = encounters as EncounterDef[];
export const QUESTS = quests as QuestDef[];
export const ENDINGS = endings as EndingDef[];
export const MAPS = maps as MapDef[];
export const DIALOGUES = dialogues as DialogueNode[];

export const DIALOGUE_ROUTES: Record<string, string[]> = {
  enter_town: ['enter_town', 'enter_town_again'],
  enter_clinic: ['clinic_rescue', 'enter_clinic'],
  enter_manor: ['enter_manor', 'enter_manor_after'],
  inspect_dock: ['inspect_dock_done', 'inspect_dock_again', 'inspect_dock', 'inspect_dock_idle'],
  inspect_cargo: ['inspect_dock_fight', 'inspect_cargo_done', 'inspect_cargo'],
  inspect_yaoxiang: ['inspect_yaoxiang', 'inspect_yaoxiang_early'],
  npc_zhao: ['npc_zhao_turnin', 'npc_zhao', 'npc_zhao_after', 'npc_zhao_idle'],
  npc_popo: ['npc_popo_turnin', 'npc_popo', 'npc_popo_early', 'npc_popo_idle'],
  npc_shen: ['npc_shen_page', 'npc_shen_ready', 'npc_shen_end', 'npc_shen', 'npc_shen_first'],
};

export function getCharacter(id: string): CharacterDef {
  const found = CHARACTERS.find((c) => c.id === id);
  if (!found) throw new Error(`未知角色: ${id}`);
  return found;
}

export function getSkill(id: string): SkillDef {
  const found = SKILLS.find((s) => s.id === id);
  if (!found) throw new Error(`未知武学: ${id}`);
  return found;
}

export function getItem(id: string): ItemDef {
  const found = ITEMS.find((i) => i.id === id);
  if (!found) throw new Error(`未知物品: ${id}`);
  return found;
}

export function getEnemy(id: string): EnemyDef {
  const found = ENEMIES.find((e) => e.id === id);
  if (!found) throw new Error(`未知敌人: ${id}`);
  return found;
}

export function getEncounter(id: string): EncounterDef {
  const found = ENCOUNTERS.find((e) => e.id === id);
  if (!found) throw new Error(`未知遭遇: ${id}`);
  return found;
}

export function getQuest(id: string): QuestDef {
  const found = QUESTS.find((q) => q.id === id);
  if (!found) throw new Error(`未知任务: ${id}`);
  return found;
}

export function getMap(id: string): MapDef {
  const found = MAPS.find((m) => m.id === id);
  if (!found) throw new Error(`未知地图: ${id}`);
  return found;
}

export function getDialogue(id: string): DialogueNode {
  const found = DIALOGUES.find((d) => d.id === id);
  if (!found) throw new Error(`未知对话: ${id}`);
  return found;
}

export function getEnding(id: string): EndingDef {
  const found = ENDINGS.find((e) => e.id === id);
  if (!found) throw new Error(`未知结局: ${id}`);
  return found;
}
