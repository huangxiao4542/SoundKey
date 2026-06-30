import { clipboard, nativeImage } from 'electron'

export class InputInjector {
  private platform: string

  constructor() {
    this.platform = process.platform
  }

  async injectText(text: string): Promise<boolean> {
    try {
      // 方法1: 使用robotjs模拟键盘输入（首选）
      const success = await this.injectWithRobotjs(text)
      if (success) {
        return true
      }

      // 方法2: 使用剪贴板粘贴（降级方案）
      return await this.injectWithClipboard(text)
    } catch (error) {
      console.error('Text injection failed:', error)
      return false
    }
  }

  private async injectWithRobotjs(text: string): Promise<boolean> {
    try {
      // 动态导入robotjs（避免在不需要时加载）
      const robot = require('robotjs')

      // 对于长文本，使用剪贴板方式
      if (text.length > 100) {
        return await this.injectWithClipboard(text)
      }

      // 逐字符模拟键盘输入
      for (const char of text) {
        if (this.platform === 'darwin') {
          // macOS: 处理中文输入
          robot.typeString(char)
        } else {
          // Windows: 直接输入
          robot.typeString(char)
        }
      }

      return true
    } catch (error) {
      console.log('Robotjs not available, falling back to clipboard')
      return false
    }
  }

  private async injectWithClipboard(text: string): Promise<boolean> {
    try {
      // 保存当前剪贴板内容
      const previousClipboard = clipboard.readText()
      const previousImage = clipboard.readImage()

      // 将文本写入剪贴板
      clipboard.writeText(text)

      // 模拟粘贴快捷键
      await this.simulatePaste()

      // 等待一小段时间确保粘贴完成
      await new Promise(resolve => setTimeout(resolve, 100))

      // 恢复原剪贴板内容
      if (previousClipboard) {
        clipboard.writeText(previousClipboard)
      } else if (!previousImage.isEmpty()) {
        clipboard.writeImage(previousImage)
      }

      return true
    } catch (error) {
      console.error('Clipboard injection failed:', error)
      return false
    }
  }

  private async simulatePaste(): Promise<void> {
    try {
      const robot = require('robotjs')

      if (this.platform === 'darwin') {
        // macOS: Cmd+V
        robot.keyTap('v', 'command')
      } else {
        // Windows/Linux: Ctrl+V
        robot.keyTap('v', 'control')
      }
    } catch (error) {
      console.error('Failed to simulate paste:', error)
      throw error
    }
  }

  async checkAccessibility(): Promise<boolean> {
    if (this.platform === 'darwin') {
      const { systemPreferences } = require('electron')
      return systemPreferences.isTrustedAccessibilityClient(true)
    }
    return true
  }

  async deleteChars(count: number): Promise<void> {
    try {
      const robot = require('robotjs')
      for (let i = 0; i < count; i++) {
        robot.keyTap('backspace')
      }
    } catch {
      // robotjs 不可用时忽略
    }
  }

  getPlatform(): string {
    return this.platform
  }
}
