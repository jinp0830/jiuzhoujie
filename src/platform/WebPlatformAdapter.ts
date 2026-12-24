import type { PlatformAdapter } from './PlatformAdapter';
import type { SafeAreaInfo, ShareData } from '../types/game';

export class WebPlatformAdapter implements PlatformAdapter {
  getPlatformName(): string {
    return 'web';
  }

  async saveData(key: string, value: string): Promise<void> {
    localStorage.setItem(key, value);
  }

  async loadData(key: string): Promise<string | null> {
    return localStorage.getItem(key);
  }

  async removeData(key: string): Promise<void> {
    localStorage.removeItem(key);
  }

  getSafeArea(): SafeAreaInfo {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string) => Number.parseFloat(style.getPropertyValue(name) || '0') || 0;
    return {
      top: read('env(safe-area-inset-top)'),
      right: read('env(safe-area-inset-right)'),
      bottom: read('env(safe-area-inset-bottom)'),
      left: read('env(safe-area-inset-left)'),
    };
  }

  async share(data: ShareData): Promise<void> {
    if (navigator.share) {
      await navigator.share({ title: data.title, text: data.text });
    }
  }
}
