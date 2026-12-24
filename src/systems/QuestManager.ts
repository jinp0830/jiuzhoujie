import { getQuest } from '../data';
import type { QuestProgress, QuestStatus, SaveData } from '../types/game';

export class QuestManager {
  constructor(private readonly state: SaveData) {}

  list(): QuestProgress[] {
    return this.state.quests;
  }

  get(id: string): QuestProgress | undefined {
    return this.state.quests.find((quest) => quest.id === id);
  }

  start(id: string): void {
    const quest = this.get(id);
    if (!quest || quest.status === 'completed') return;
    quest.status = 'active';
  }

  setStage(id: string, stage: number): void {
    const quest = this.get(id);
    if (!quest) return;
    if (quest.status === 'locked') quest.status = 'active';
    quest.stage = stage;
  }

  complete(id: string): void {
    const quest = this.get(id);
    if (!quest) return;
    quest.status = 'completed';
    quest.stage = Math.max(quest.stage, getQuest(id).stages.length - 1);
  }

  apply(id: string, status?: QuestStatus, stage?: number): void {
    const quest = this.get(id);
    if (!quest) return;
    if (status) quest.status = status;
    if (typeof stage === 'number') quest.stage = stage;
    if (status === 'completed') this.complete(id);
  }

  currentMainText(): string {
    const main = this.get('mq_prologue');
    if (!main) return '';
    const def = getQuest('mq_prologue');
    return def.stages[main.stage]?.text ?? def.summary;
  }
}
