import { app, BrowserWindow, ipcMain, systemPreferences } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { IPC_CHANNELS } from '../shared/ipc-channels'
import { HotkeyManager } from './hotkey'
import { TrayManager } from './tray'
import { XunfeiRTASR } from './asr/xunfei-rtasr'
import { TextProcessor } from './textProcessor'
import { InputInjector } from './inputInjector'

// 增大 HTTP header 缓冲区，解决讯飞 API "Response overflow" 问题
app.commandLine.appendSwitch('max-http-header-size', '65536')

// 单实例锁：防止多开，第二个实例直接退出
if (!app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

let mainWindow: BrowserWindow | null = null
let hudWindow: BrowserWindow | null = null
const hotkeyManager = new HotkeyManager()
const trayManager = new TrayManager()
const textProcessor = new TextProcessor()
const inputInjector = new InputInjector()

// ASR 引擎（从配置读凭证，延迟初始化）
let asrEngine: XunfeiRTASR | null = null
let asrEngineCreds = ''  // 凭证指纹，用于变更检测

function getOrCreateASREngine(xunfei: { appId: string; accessKeyId: string; accessKeySecret: string }): XunfeiRTASR {
  const creds = xunfei.appId + ':' + xunfei.accessKeyId + ':' + xunfei.accessKeySecret
  if (asrEngine && asrEngineCreds === creds) {
    return asrEngine
  }
  if (asrEngine) asrEngine.destroy()
  asrEngine = new XunfeiRTASR(xunfei.appId, xunfei.accessKeyId, xunfei.accessKeySecret)
  asrEngineCreds = creds
  return asrEngine
}

// 记住之前的应用，用于注入文本
let previousAppBundleId: string | null = null

// 流式注入状态
let injectedText: string = ''   // 已注入的完整文本（含标点）
let injectLock: Promise<void> = Promise.resolve()

// 去掉句首标点，用于对比是否只是加了句首标点
const LEADING_PUNCT_RE = /^[。，！？、；：,.!?;:]+/
function trimLeadingPunct(s: string): string {
  return s.replace(LEADING_PUNCT_RE, '')
}

// 获取当前活动应用的bundleId
function getActiveAppBundleId(): string | null {
  try {
    const { execSync } = require('child_process')
    if (process.platform === 'darwin') {
      // 使用AppleScript获取当前活动应用
      const result = execSync('osascript -e "tell application \\"System Events\\" to get bundle identifier of first application process whose frontmost is true"', { encoding: 'utf8' })
      return result.trim()
    }
  } catch (error) {
    console.error('Failed to get active app:', error)
  }
  return null
}

// 激活指定的应用
function activateApp(bundleId: string): void {
  try {
    const { execSync } = require('child_process')
    if (process.platform === 'darwin') {
      execSync(`osascript -e "tell application id \\"${bundleId}\\" to activate"`)
    }
  } catch (error) {
    console.error('Failed to activate app:', error)
  }
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  // 关闭时只隐藏，不销毁，保证 mainWindow 对象始终有效
  mainWindow.on('close', (e) => {
    e.preventDefault()
    mainWindow?.hide()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function createHUDWindow(): void {
  hudWindow = new BrowserWindow({
    width: 480,
    height: 56,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    focusable: false,
    show: false,
    hasShadow: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  // 设置最高置顶级别，能浮在全屏应用之上
  hudWindow.setAlwaysOnTop(true, 'screen-saver')
  hudWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    hudWindow.loadURL(process.env['ELECTRON_RENDERER_URL'] + '/hud.html')
  } else {
    hudWindow.loadFile(join(__dirname, '../renderer/hud.html'))
  }

  hudWindow.once('ready-to-show', () => {
    console.log('HUD window ready to show')
  })
}

function checkAccessibility(): boolean {
  if (process.platform === 'darwin') {
    return systemPreferences.isTrustedAccessibilityClient(true)
  }
  return true
}

async function initializeASR(): Promise<void> {
  // 讯飞引擎无需预初始化，每次 startStream 时建立新连接
}

function setupRecordingHandlers(): void {
  // 不再需要，whisper-stream直接处理麦克风
}

async function handleStartRecording(): Promise<void> {
  try {
    // 检查辅助功能权限
    const hasAccessibility = await inputInjector.checkAccessibility()
    if (!hasAccessibility) {
      if (hudWindow) {
        hudWindow.webContents.send(IPC_CHANNELS.RECORDING_STATUS, {
          isRecording: false,
          isProcessing: false,
          audioLevel: 0,
          transcription: '',
          error: '需要开启辅助功能权限才能输入文本'
        })
      }
      return
    }

    // 记录当前活动应用
    previousAppBundleId = getActiveAppBundleId()
    console.log('Previous app:', previousAppBundleId)

    // 从配置读凭证
    const cfg = await hotkeyManager.getConfig()
    const { appId, accessKeyId, accessKeySecret } = cfg.xunfei ?? {}

    if (!appId || !accessKeyId || !accessKeySecret) {
      // 凭证未配置，提示用户打开设置
      if (hudWindow) {
        hudWindow.webContents.send(IPC_CHANNELS.RECORDING_STATUS, {
          isRecording: false, isProcessing: false, audioLevel: 0,
          transcription: '', error: '请先在设置中填写讯飞 API 凭证'
        })
      }
      // 打开设置窗口
      if (mainWindow) { mainWindow.show(); mainWindow.focus() }
      return
    }

    const engine = getOrCreateASREngine(cfg.xunfei)

    // 重置流式注入状态
    injectedText = ''
    injectLock = Promise.resolve()

    // 切换回之前的应用（保证焦点在目标输入框）
    if (previousAppBundleId) {
      activateApp(previousAppBundleId)
      await new Promise(resolve => setTimeout(resolve, 150))
    }

    // 启动讯飞实时语音转写
    engine.startStream((text: string, isFinal: boolean) => {
      // HUD 始终显示最新文本（含标点）
      if (hudWindow) {
        hudWindow.webContents.send(IPC_CHANNELS.TRANSCRIPTION_RESULT, text)
      }

      injectLock = injectLock.then(async () => {
        if (text.startsWith(injectedText)) {
          // 正常追加：注入含标点的增量
          const delta = text.slice(injectedText.length)
          if (delta) {
            await inputInjector.injectText(delta)
            injectedText = text
          }
          return
        }

        // text 不以 injectedText 开头 —— 发生了修正
        // 判断是否只是句首加了标点：去掉 text 句首标点后，是否以 injectedText 开头
        const textNoLeading = trimLeadingPunct(text)
        if (textNoLeading.startsWith(injectedText)) {
          // 仅句首加了标点（如 "我叫黄" → "，我叫黄潇"）
          // 句首标点光标在末尾插不进去，直接跳过，只追加尾部新增
          const delta = textNoLeading.slice(injectedText.length)
          if (delta) {
            await inputInjector.injectText(delta)
          }
          injectedText = text
          return
        }

        // 真正的内容修正（只在 final 时处理，pending 不确定先跳过）
        if (!isFinal) return

        // 找公共前缀，最小退格
        let i = 0
        while (i < injectedText.length && i < text.length && injectedText[i] === text[i]) i++
        // 再从 textNoLeading 找，取更长的公共前缀
        let j = 0
        while (j < injectedText.length && j < textNoLeading.length && injectedText[j] === textNoLeading[j]) j++

        if (j > i) {
          // 去掉头部标点后公共前缀更长，用 textNoLeading 做对比
          const toDelete = injectedText.length - j
          const toInsert = textNoLeading.slice(j)
          console.warn(`[Stream] correction(no-leading): delete=${toDelete} insert="${toInsert}"`)
          if (toDelete > 0) await inputInjector.deleteChars(toDelete)
          if (toInsert) await inputInjector.injectText(toInsert)
        } else {
          const toDelete = injectedText.length - i
          const toInsert = text.slice(i)
          console.warn(`[Stream] correction: delete=${toDelete} insert="${toInsert}"`)
          if (toDelete > 0) await inputInjector.deleteChars(toDelete)
          if (toInsert) await inputInjector.injectText(toInsert)
        }
        injectedText = text
      }).catch(err => console.error('[Stream] inject error:', err))
    })

    // 更新HUD状态
    if (hudWindow) {
      hudWindow.webContents.send(IPC_CHANNELS.RECORDING_STATUS, {
        isRecording: true,
        isProcessing: false,
        audioLevel: 0,
        transcription: '',
        error: null
      })
    }

    console.log('Recording started')
  } catch (error) {
    console.error('Failed to start recording:', error)

    if (hudWindow) {
      hudWindow.webContents.send(IPC_CHANNELS.RECORDING_STATUS, {
        isRecording: false,
        isProcessing: false,
        audioLevel: 0,
        transcription: '',
        error: `录音启动失败: ${error instanceof Error ? error.message : '未知错误'}`
      })
    }
  }
}

async function handleStopRecording(): Promise<void> {
  try {
    asrEngine?.stopStream()
    injectedText = ''
    if (hudWindow) hudWindow.hide()
    console.log('Recording stopped')
  } catch (error) {
    console.error('Failed to stop recording:', error)
  }
}

function handleCancelRecording(): void {
  try {
    asrEngine?.stopStream()
    injectedText = ''
    if (hudWindow) hudWindow.hide()
    console.log('Recording cancelled')
  } catch (error) {
    console.error('Failed to cancel recording:', error)
  }
}

function setupIPC(): void {
  ipcMain.handle(IPC_CHANNELS.CHECK_ACCESSIBILITY, () => {
    return checkAccessibility()
  })

  // HUD 通知主进程调整窗口宽度并重新定位
  ipcMain.on('hud-resize', (_e, _width: number) => {
    // 窗口固定宽度，忽略
  })

  ipcMain.handle(IPC_CHANNELS.GET_CONFIG, async () => {
    return await hotkeyManager.getConfig()
  })

  ipcMain.handle(IPC_CHANNELS.SET_CONFIG, async (_, config) => {
    await hotkeyManager.updateConfig(config)
    if (config.hotkey) {
      await hotkeyManager.updateHotkey(config.hotkey)
    }
    return await hotkeyManager.getConfig()
  })

  ipcMain.on(IPC_CHANNELS.SHOW_HUD, () => {
    if (hudWindow) {
      hudWindow.show()
      hudWindow.focus()
    }
  })

  ipcMain.on(IPC_CHANNELS.HIDE_HUD, () => {
    if (hudWindow) {
      hudWindow.hide()
    }
  })

  ipcMain.on(IPC_CHANNELS.START_RECORDING, async () => {
    await handleStartRecording()
  })

  ipcMain.on(IPC_CHANNELS.STOP_RECORDING, async () => {
    await handleStopRecording()
  })

  ipcMain.on(IPC_CHANNELS.CANCEL_RECORDING, () => {
    handleCancelRecording()
  })
}

// 第二个实例尝试启动时，聚焦已有窗口
app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
})

app.whenReady().then(async () => {
  createMainWindow()
  createHUDWindow()
  setupIPC()
  setupRecordingHandlers()

  // 初始化热键管理器
  await hotkeyManager.initialize()

  // 注册全局快捷键（切换模式）
  let isRecording = false

  hotkeyManager.register(() => {
    if (!isRecording) {
      // 开始录音
      console.log('Toggle: starting recording')
      isRecording = true
      trayManager.setRecordingState(true)

      // 记录当前活动应用（必须在显示HUD之前，否则焦点已变）
      previousAppBundleId = getActiveAppBundleId()
      console.log('Previous app:', previousAppBundleId)

      // 显示HUD（不抢焦点），先定位到屏幕底部中央
      if (hudWindow) {
        const { screen } = require('electron')
        const display = screen.getPrimaryDisplay()
        const { width: sw, height: sh } = display.workAreaSize
        const winW = 480
        const winH = 56
        hudWindow.setBounds({
          x: Math.round((sw - winW) / 2),
          y: sh - winH - 24,
          width: winW,
          height: winH
        }, false)
        hudWindow.showInactive()
      }

      // 直接调用handler
      handleStartRecording()
    } else {
      // 停止录音
      console.log('Toggle: stopping recording')
      isRecording = false
      trayManager.setRecordingState(false)

      handleStopRecording()
    }
  })

  // macOS: ready 后再隐藏 Dock，确保 Tray 能正常注册
  // 创建系统托盘
  const cfg = await hotkeyManager.getConfig()
  trayManager.create(
    () => {
      if (mainWindow) {
        mainWindow.show()
        mainWindow.focus()
      }
    },
    () => {
      app.quit()
    }
  )
  trayManager.setRecordingState(false, cfg.hotkey)

  // 常驻状态栏工具：托盘创建成功后隐藏 Dock 图标
  // 必须在 Tray 注册之后调用，否则可能影响 Tray 注册
  if (process.platform === 'darwin' && app.dock) {
    app.dock.hide()
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  // 退出时移除 close 拦截，让窗口正常销毁
  if (mainWindow) mainWindow.removeAllListeners('close')
  hotkeyManager.unregister()
  trayManager.destroy()
  asrEngine?.destroy()
})
