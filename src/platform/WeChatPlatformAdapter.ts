import type { PlatformAdapter } from './PlatformAdapter';
import type { SafeAreaInfo, ShareData } from '../types/game';

/**
 * 微信小游戏适配层骨架。
 * P6 阶段再接入 wx.setStorage / wx.getSystemInfo / 分享与生命周期。
 * 业务系统只依赖 PlatformAdapter，不直接调用 wx。
 */
export class WeChatPlatformAdapter implements PlatformAdapter {
  getPlatformName(): string {
    return 'wechat';
  }

  async saveData(key: string, value: string): Promise<void> {
    const wxApi = getWx();
    if (!wxApi?.setStorageSync) {
      throw new Error('微信存储接口尚未接入');
    }
    wxApi.setStorageSync(key, value);
  }

  async loadData(key: string): Promise<string | null> {
    const wxApi = getWx();
    if (!wxApi?.getStorageSync) {
      throw new Error('微信存储接口尚未接入');
    }
    const value = wxApi.getStorageSync(key);
    return typeof value === 'string' ? value : null;
  }

  async removeData(key: string): Promise<void> {
    const wxApi = getWx();
    if (!wxApi?.removeStorageSync) {
      throw new Error('微信存储接口尚未接入');
    }
    wxApi.removeStorageSync(key);
  }

  getSafeArea(): SafeAreaInfo {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }

  async share(data: ShareData): Promise<void> {
    const wxApi = getWx();
    wxApi?.shareAppMessage?.({ title: data.title });
  }
}

interface WxLike {
  setStorageSync?: (key: string, value: string) => void;
  getStorageSync?: (key: string) => unknown;
  removeStorageSync?: (key: string) => void;
  shareAppMessage?: (data: { title: string }) => void;
}

function getWx(): WxLike | undefined {
  return (globalThis as { wx?: WxLike }).wx;
}

export function isWeChatRuntime(): boolean {
  return typeof (globalThis as { wx?: unknown }).wx !== 'undefined';
}
