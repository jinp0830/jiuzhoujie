import type { PlatformAdapter } from './PlatformAdapter';
import { WebPlatformAdapter } from './WebPlatformAdapter';
import { WeChatPlatformAdapter, isWeChatRuntime } from './WeChatPlatformAdapter';

export class PlatformManager {
  readonly adapter: PlatformAdapter;

  constructor(adapter?: PlatformAdapter) {
    this.adapter = adapter ?? (isWeChatRuntime() ? new WeChatPlatformAdapter() : new WebPlatformAdapter());
  }

  getPlatformName(): string {
    return this.adapter.getPlatformName();
  }
}
