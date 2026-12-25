import { getCharacter, getEncounter, getEnemy, getItem, getSkill } from '../data';
import type { EncounterDef, SkillDef, Stats } from '../types/game';

export interface Combatant {
  uid: string;
  refId: string;
  name: string;
  portrait: string;
  side: 'player' | 'enemy';
  stats: Stats;
  skills: string[];
  defending: boolean;
  evaBuff: number;
  alive: boolean;
}

export interface BattleLog {
  text: string;
  actor?: string;
  target?: string;
  damage?: number;
  heal?: number;
  miss?: boolean;
  crit?: boolean;
}

export interface BattleSnapshot {
  encounter: EncounterDef;
  combatants: Combatant[];
  order: string[];
  turnIndex: number;
  winner: 'player' | 'enemy' | 'fled' | null;
  logs: BattleLog[];
}

export type Rng = () => number;

export function calcDamage(atk: number, power: number, def: number, defending: boolean): number {
  const raw = atk * power - def * 0.55;
  const reduced = defending ? raw * 0.5 : raw;
  return Math.max(1, Math.round(reduced));
}

export class BattleManager {
  private snapshot: BattleSnapshot | null = null;
  private rng: Rng;

  constructor(rng: Rng = Math.random) {
    this.rng = rng;
  }

  start(
    encounterId: string,
    party: { id: string; hp: number; mp: number; skills: string[]; stats: Stats }[],
  ): BattleSnapshot {
    const encounter = getEncounter(encounterId);
    const players: Combatant[] = party.map((member) => {
      const def = getCharacter(member.id);
      return {
        uid: `p_${member.id}`,
        refId: member.id,
        name: def.name,
        portrait: def.portrait,
        side: 'player',
        stats: { ...member.stats, hp: member.hp, mp: member.mp },
        skills: member.skills,
        defending: false,
        evaBuff: 0,
        alive: member.hp > 0,
      };
    });
    const enemies: Combatant[] = encounter.enemies.map((enemyId, index) => {
      const def = getEnemy(enemyId);
      const copies = encounter.enemies.filter((id) => id === enemyId).length;
      const copyIndex = encounter.enemies.slice(0, index + 1).filter((id) => id === enemyId).length;
      const marks = ['甲', '乙', '丙'];
      return {
        uid: `e_${enemyId}_${index}`,
        refId: enemyId,
        name: copies > 1 ? `${def.name}·${marks[copyIndex - 1] ?? String(copyIndex)}` : def.name,
        portrait: copyIndex > 1 ? `${def.portrait}_b` : def.portrait,
        side: 'enemy',
        stats: { ...def.stats },
        skills: def.skills,
        defending: false,
        evaBuff: 0,
        alive: true,
      };
    });
    const combatants = [...players, ...enemies];
    this.snapshot = {
      encounter,
      combatants,
      order: this.buildOrder(combatants),
      turnIndex: 0,
      winner: null,
      logs: [{ text: `${encounter.name}，战斗开始。` }],
    };
    return this.snapshot;
  }

  get state(): BattleSnapshot {
    if (!this.snapshot) throw new Error('战斗尚未开始');
    return this.snapshot;
  }

  current(): Combatant {
    const snap = this.state;
    const uid = snap.order[snap.turnIndex % snap.order.length];
    const actor = snap.combatants.find((c) => c.uid === uid);
    if (!actor) throw new Error('行动者丢失');
    return actor;
  }

  living(side: 'player' | 'enemy'): Combatant[] {
    return this.state.combatants.filter((c) => c.side === side && c.alive);
  }

  attack(targetUid: string): BattleLog[] {
    return this.strike(this.current(), targetUid, 1, '普通攻击');
  }

  useSkill(skillId: string, targetUid?: string): BattleLog[] {
    const actor = this.current();
    const skill = getSkill(skillId);
    if (actor.stats.mp < skill.mpCost) {
      return this.push([{ text: `${actor.name}内力不足。` }]);
    }
    actor.stats.mp -= skill.mpCost;
    if (skill.effect === 'restoreMp') {
      const amount = skill.restoreMp ?? 0;
      actor.stats.mp = Math.min(actor.stats.maxMp, actor.stats.mp + amount);
      return this.finishAction([{ text: `${actor.name}运转${skill.name}，内力恢复 ${amount}。`, heal: amount, actor: actor.uid }]);
    }
    if (skill.effect === 'evade') {
      actor.evaBuff = skill.evaBonus ?? 0;
      return this.finishAction([{ text: `${actor.name}踏出${skill.name}，身形变得难以捉摸。`, actor: actor.uid }]);
    }
    const target = targetUid ?? this.living(actor.side === 'player' ? 'enemy' : 'player')[0]?.uid;
    if (!target) return this.finishAction([{ text: '没有可攻击的目标。' }]);
    const logs: BattleLog[] = [];
    for (let i = 0; i < skill.hits; i += 1) {
      const victim = this.state.combatants.find((c) => c.uid === target);
      if (!victim?.alive) break;
      logs.push(...this.strike(actor, target, skill.power, skill.name, false));
    }
    return this.finishAction(logs);
  }

  useItem(itemId: string, targetUid: string): BattleLog[] {
    const actor = this.current();
    const item = getItem(itemId);
    const target = this.state.combatants.find((c) => c.uid === targetUid);
    if (!target || !item.usableInBattle) {
      return this.push([{ text: '此物无法在战斗中使用。' }]);
    }
    if (item.healHp) target.stats.hp = Math.min(target.stats.maxHp, target.stats.hp + item.healHp);
    if (item.healMp) target.stats.mp = Math.min(target.stats.maxMp, target.stats.mp + item.healMp);
    target.alive = target.stats.hp > 0;
    return this.finishAction([
      {
        text: `${actor.name}对${target.name}使用${item.name}。`,
        heal: (item.healHp ?? 0) + (item.healMp ?? 0),
        target: target.uid,
      },
    ]);
  }

  defend(): BattleLog[] {
    const actor = this.current();
    actor.defending = true;
    return this.finishAction([{ text: `${actor.name}凝神防御。`, actor: actor.uid }]);
  }

  flee(): BattleLog[] {
    if (!this.state.encounter.canFlee) {
      return this.push([{ text: '这一战无法退避。' }]);
    }
    const actor = this.current();
    const chance = 0.45 + actor.stats.spd / 100;
    if (this.rng() < chance) {
      this.state.winner = 'fled';
      return this.push([{ text: `${actor.name}且战且退，离开了战场。` }]);
    }
    return this.finishAction([{ text: `${actor.name}试图脱身，却被拦住。` }]);
  }

  enemyAct(): BattleLog[] {
    const actor = this.current();
    if (actor.side !== 'enemy' || this.state.winner) return [];
    const targets = this.living('player');
    const target = [...targets].sort((a, b) => a.stats.hp - b.stats.hp)[0];
    if (!target) return [];
    const skillId = actor.skills.find((id) => {
      const skill = getSkill(id);
      return actor.stats.mp >= skill.mpCost && skill.effect === 'damage';
    });
    if (skillId && this.rng() < 0.55) {
      return this.useSkill(skillId, target.uid);
    }
    return this.finishAction(this.strike(actor, target.uid, 1, '普通攻击', false));
  }

  exportParty(): { id: string; hp: number; mp: number }[] {
    return this.state.combatants
      .filter((c) => c.side === 'player')
      .map((c) => ({ id: c.refId, hp: Math.max(1, c.stats.hp), mp: c.stats.mp }));
  }

  private strike(
    actor: Combatant,
    targetUid: string,
    power: number,
    label: string,
    advance = true,
  ): BattleLog[] {
    const target = this.state.combatants.find((c) => c.uid === targetUid);
    if (!target?.alive) return [{ text: '目标已经倒下。' }];
    const hitChance = (actor.stats.hit - (target.stats.eva + target.evaBuff)) / 100;
    if (this.rng() > hitChance) {
      const logs = [{ text: `${actor.name}的${label}被${target.name}避开。`, miss: true, actor: actor.uid, target: target.uid }];
      return advance ? this.finishAction(logs) : logs;
    }
    const crit = this.rng() < actor.stats.crit / 100;
    let damage = calcDamage(actor.stats.atk, power, target.stats.def, target.defending);
    if (crit) damage = Math.round(damage * 1.5);
    target.stats.hp = Math.max(0, target.stats.hp - damage);
    target.alive = target.stats.hp > 0;
    const logs: BattleLog[] = [
      {
        text: `${actor.name}以${label}击中${target.name}，造成 ${damage} 点伤害${crit ? '（暴击）' : ''}。`,
        damage,
        crit,
        actor: actor.uid,
        target: target.uid,
      },
    ];
    if (!target.alive) logs.push({ text: `${target.name}倒下了。` });
    return advance ? this.finishAction(logs) : logs;
  }

  private finishAction(logs: BattleLog[]): BattleLog[] {
    this.push(logs);
    this.checkEnd();
    if (!this.state.winner) this.advanceTurn();
    return logs;
  }

  private advanceTurn(): void {
    const snap = this.state;
    for (let i = 0; i < snap.order.length; i += 1) {
      snap.turnIndex = (snap.turnIndex + 1) % snap.order.length;
      const actor = this.current();
      if (actor.alive) {
        actor.defending = false;
        return;
      }
    }
  }

  private checkEnd(): void {
    if (this.living('enemy').length === 0) this.state.winner = 'player';
    if (this.living('player').length === 0) this.state.winner = 'enemy';
  }

  private buildOrder(combatants: Combatant[]): string[] {
    return [...combatants]
      .sort((a, b) => b.stats.spd - a.stats.spd || (a.side === 'player' ? -1 : 1))
      .map((c) => c.uid);
  }

  private push(logs: BattleLog[]): BattleLog[] {
    this.state.logs.push(...logs);
    return logs;
  }
}

export function skillNeedsTarget(skill: SkillDef): boolean {
  return skill.target === 'enemy' || skill.target === 'ally';
}
