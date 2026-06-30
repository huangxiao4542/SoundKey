import { globalShortcut } from 'electron'
import { AppConfig } from '../shared/types'
import { DEFAULT_CONFIG } from '../shared/constants'

let store: any = null

async function getStore() {
  if (!store) {
    const Store = (await import('electron-store')).default
    store = new Store<AppConfig>({
      defaults: DEFAULT_CONFIG
    })
  }
  return store
}

export class HotkeyManager {
  private currentHotkey: string
  private callback: (() => void) | null = null

  constructor() {
    this.currentHotkey = DEFAULT_CONFIG.hotkey
  }

  async initialize(): Promise<void> {
    const store = await getStore()
    if (!store.has('hotkey')) {
      store.set('hotkey', DEFAULT_CONFIG.hotkey)
    }
    this.currentHotkey = store.get('hotkey', DEFAULT_CONFIG.hotkey)
    console.log('Initialized hotkey:', this.currentHotkey)
  }

  register(callback: () => void): boolean {
    this.callback = callback

    try {
      const success = globalShortcut.register(this.currentHotkey, () => {
        if (this.callback) {
          this.callback()
        }
      })

      if (!success) {
        console.error(`Failed to register hotkey: ${this.currentHotkey}`)
        return false
      }

      console.log('Hotkey registered:', this.currentHotkey)
      return true
    } catch (error) {
      console.error('Error registering hotkey:', error)
      return false
    }
  }

  unregister(): void {
    globalShortcut.unregister(this.currentHotkey)
    this.callback = null
  }

  async updateHotkey(newHotkey: string): Promise<boolean> {
    const cb = this.callback  // 保存旧回调
    globalShortcut.unregister(this.currentHotkey)
    this.currentHotkey = newHotkey
    const store = await getStore()
    store.set('hotkey', newHotkey)
    if (cb) {
      // 用新热键重新注册
      return this.register(cb)
    }
    return true
  }

  getHotkey(): string {
    return this.currentHotkey
  }

  async getConfig(): Promise<AppConfig> {
    const store = await getStore()
    // 用 defaults 兜底，确保新增字段（如 xunfei）不会因旧配置文件缺失而为 undefined
    const saved = store.store
    return {
      ...DEFAULT_CONFIG,
      ...saved,
      xunfei: {
        ...DEFAULT_CONFIG.xunfei,
        ...(saved.xunfei ?? {})
      }
    } as AppConfig
  }

  async updateConfig(config: Partial<AppConfig>): Promise<void> {
    const store = await getStore()
    // 逐字段 set，避免整体覆盖丢失其他字段
    for (const [key, value] of Object.entries(config)) {
      if (key === 'xunfei' && value && typeof value === 'object') {
        // 嵌套对象深合并
        const current = store.get('xunfei', DEFAULT_CONFIG.xunfei)
        store.set('xunfei', { ...current, ...value })
      } else {
        store.set(key, value)
      }
    }
  }
}
