const fs = require('fs')
let c = fs.readFileSync('/Users/huangxiao/code/SoundKey/soundkey-app/src/main/index.ts', 'utf8')

// 1. 替换 initializeASR 函数
c = c.replace(
  'async function initializeASR(): Promise<void> {\n  // 讯飞引擎无需预初始化，每次 startStream 时建立新连接\n}',
  [
    'async function getASREngine(): Promise<XunfeiRTASR> {',
    '  const config = await hotkeyManager.getConfig()',
    "  const xunfei = config.xunfei || { appId: '', accessKeyId: '', accessKeySecret: '' }",
    '  if (!xunfei.appId || !xunfei.accessKeyId || !xunfei.accessKeySecret) {',
    "    throw new Error('请先在设置中配置讯飞 AppID / AccessKeyId / AccessKeySecret')",
    '  }',
    '  return getOrCreateASREngine(xunfei)',
    '}'
  ].join('\n')
)

// 2. initializeASR 调用处改为 getASREngine + engine 变量
const old2 = [
  '    // 初始化ASR引擎（讯飞无需预初始化）',
  '    await initializeASR()',
  '',
  '    // 重置流式注入状态',
  "    injectedText = ''",
  '    injectLock = Promise.resolve()',
  '',
  '    // 切换回之前的应用（保证焦点在目标输入框）',
  '    if (previousAppBundleId) {',
  '      activateApp(previousAppBundleId)',
  '      await new Promise(resolve => setTimeout(resolve, 150))',
  '    }',
  '',
  '    // 启动讯飞实时语音转写',
  '    asrEngine.startStream'
].join('\n')

const new2 = [
  '    // 从配置获取（或重建）ASR引擎',
  '    let engine: XunfeiRTASR',
  '    try {',
  '      engine = await getASREngine()',
  '    } catch (err) {',
  '      const msg = err instanceof Error ? err.message : String(err)',
  '      console.error("[ASR] getASREngine failed:", msg)',
  '      if (hudWindow) {',
  '        hudWindow.webContents.send(IPC_CHANNELS.RECORDING_STATUS, {',
  "          isRecording: false, isProcessing: false, audioLevel: 0, transcription: '', error: msg",
  '        })',
  '      }',
  '      return',
  '    }',
  '',
  '    // 重置流式注入状态',
  "    injectedText = ''",
  '    injectLock = Promise.resolve()',
  '',
  '    // 切换回之前的应用（保证焦点在目标输入框）',
  '    if (previousAppBundleId) {',
  '      activateApp(previousAppBundleId)',
  '      await new Promise(resolve => setTimeout(resolve, 150))',
  '    }',
  '',
  '    // 启动讯飞实时语音转写',
  '    engine.startStream'
].join('\n')

if (!c.includes(old2)) { console.error('BLOCK2 NOT FOUND'); process.exit(1) }
c = c.replace(old2, new2)

// 3. stop/cancel 里 asrEngine.stopStream
c = c.split('asrEngine.stopStream()').join('asrEngine?.stopStream()')

// 4. before-quit
c = c.replace('  asrEngine.destroy()\n})', '  asrEngine?.destroy()\n})')

fs.writeFileSync('/Users/huangxiao/code/SoundKey/soundkey-app/src/main/index.ts', c)
console.log('OK')
