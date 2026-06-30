import { Tray, Menu, nativeImage } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

// 模块级变量防止 GC（Electron macOS 官方要求）
let _tray: Tray | null = null

export class TrayManager {
  private onSettingsClick: (() => void) | null = null
  private onQuitClick: (() => void) | null = null
  private isRecording = false
  private hotkey = 'Alt+Space'

  create(onSettingsClick: () => void, onQuitClick: () => void): void {
    if (_tray) return

    this.onSettingsClick = onSettingsClick
    this.onQuitClick = onQuitClick

    // macOS 状态栏彩色图标（22x22 + @2x 44x44），使用品牌 logo
    // Electron 会自动加载同名的 @2x 高清版本
    // 开发时: out/main/../../resources/trayColor.png
    // 打包后: process.resourcesPath/trayColor.png (extraResources 复制进来的)
    const iconPath = is.dev
      ? join(__dirname, '..', '..', 'resources', 'trayColor.png')
      : join(process.resourcesPath, 'trayColor.png')
    console.log('[Tray] absolute icon path:', iconPath)

    const { existsSync } = require('fs')
    console.log('[Tray] icon exists:', existsSync(iconPath))

    const image = nativeImage.createFromPath(iconPath)
    // 彩色 logo 图标：不使用 Template 模式（否则会被强制染成单色）
    // setTemplateImage 保持 false（默认）

    _tray = new Tray(image)
    _tray.setToolTip('SoundKey')
    _tray.setContextMenu(this.buildMenu())
    console.log('[Tray] created, isDestroyed:', _tray.isDestroyed())
  }

  setRecordingState(isRecording: boolean, hotkey?: string): void {
    this.isRecording = isRecording
    if (hotkey) this.hotkey = hotkey
    if (_tray && !_tray.isDestroyed()) {
      // 平时只显示图标；录音时在图标右侧显示红点文字提示
      _tray.setTitle(isRecording ? ' ● REC' : '')
      _tray.setContextMenu(this.buildMenu())
    }
  }

  private buildMenu(): Electron.Menu {
    const statusLabel = this.isRecording ? 'Recording...' : 'Ready'
    return Menu.buildFromTemplate([
      { label: `SoundKey - ${statusLabel}`, enabled: false },
      { label: `Hotkey: ${this.hotkey}`, enabled: false },
      { type: 'separator' },
      { label: 'Settings', click: () => this.onSettingsClick?.() },
      { type: 'separator' },
      { label: 'Quit', click: () => this.onQuitClick?.() }
    ])
  }

  destroy(): void {
    if (_tray && !_tray.isDestroyed()) {
      _tray.destroy()
    }
    _tray = null
  }
}
