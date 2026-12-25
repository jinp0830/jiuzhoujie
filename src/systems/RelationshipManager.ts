import type { RelationshipState, RouteState, SaveData } from '../types/game';
import { clamp } from './WorldStateManager';

const ROUTE_ORDER: RouteState[] = [
  'unknown',
  'met',
  'familiar',
  'ambiguous',
  'trusted',
  'committed',
  'crisis',
  'reconciled',
  'parted',
];

export class RelationshipManager {
  constructor(private readonly state: SaveData) {}

  get(id: string): RelationshipState {
    const found = this.state.relationships.find((rel) => rel.id === id);
    if (!found) throw new Error(`未知关系: ${id}`);
    return found;
  }

  apply(
    id: string,
    delta: Partial<Omit<RelationshipState, 'id' | 'events' | 'ending'>> & { event?: string },
  ): void {
    const rel = this.get(id);
    if (typeof delta.affection === 'number') rel.affection = clamp(rel.affection + delta.affection);
    if (typeof delta.trust === 'number') rel.trust = clamp(rel.trust + delta.trust);
    if (typeof delta.ideology === 'number') rel.ideology = clamp(rel.ideology + delta.ideology);
    if (typeof delta.bond === 'number') rel.bond = clamp(rel.bond + delta.bond);
    if (typeof delta.commitment === 'number') rel.commitment = clamp(rel.commitment + delta.commitment);
    if (delta.route_state) rel.route_state = delta.route_state;
    if (delta.event && !rel.events.includes(delta.event)) rel.events.push(delta.event);
    this.refreshRoute(id);
  }

  refreshRoute(id: string): void {
    const rel = this.get(id);
    if (rel.route_state === 'unknown' && rel.events.includes('S01')) rel.route_state = 'met';
    if (rel.route_state === 'met' && rel.affection >= 12) rel.route_state = 'familiar';
    if (rel.trust < 4 && rel.events.includes('S01')) rel.route_state = 'crisis';
    if (rel.trust >= 18 && rel.affection >= 16 && rel.route_state !== 'crisis') rel.route_state = 'trusted';
  }

  routeLabel(state: RouteState): string {
    const labels: Record<RouteState, string> = {
      unknown: '未相识',
      met: '初识',
      familiar: '熟悉',
      ambiguous: '暧昧',
      trusted: '相知',
      committed: '正式恋爱',
      crisis: '信任危机',
      reconciled: '和解',
      parted: '分离',
    };
    return labels[state] ?? '未明';
  }

  routeIndex(state: RouteState): number {
    return ROUTE_ORDER.indexOf(state);
  }
}
