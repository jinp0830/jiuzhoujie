import type { SafeAreaInfo, ShareData } from '../types/game';

export interface PlatformAdapter {
  getPlatformName(): string;
  saveData(key: string, value: string): Promise<void>;
  loadData(key: string): Promise<string | null>;
  removeData(key: string): Promise<void>;
  getSafeArea(): SafeAreaInfo;
  share?(data: ShareData): Promise<void>;
}
