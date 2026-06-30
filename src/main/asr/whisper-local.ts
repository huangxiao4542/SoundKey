import { EventEmitter } from 'events'
import { existsSync } from 'fs'
import { spawn, ChildProcess } from 'child_process'

export class WhisperLocalEngine extends EventEmitter {
  private isInitialized = false
  private modelPath: string
  private streamProcess: ChildProcess | null = null
  private lastText = ''
  private currentUtterance = ''  // 当前识别段落（用最新结果替换，不累积）

  constructor(modelPath: string) {
    super()
    this.modelPath = modelPath
  }

  async initialize(): Promise<void> {
    if (!existsSync(this.modelPath)) {
      throw new Error(`Model file not found: ${this.modelPath}`)
    }
    this.isInitialized = true
    console.log('WhisperLocalEngine initialized with model:', this.modelPath)
  }

  isReady(): boolean {
    return this.isInitialized
  }

  startStream(options: { language?: string }, onData: (text: string) => void): void {
    if (this.streamProcess) {
      this.stopStream()
    }

    const lang = options.language || 'zh'
    const args = [
      '-m', this.modelPath,
      '-l', lang,
      '--step', '3000',   // 3s步进，给Whisper足够上下文
      '--length', '10000', // 10s窗口，提升长句准确率
      '--keep', '500',    // 500ms重叠，避免切断音节
      '-c', '-1',
      '-t', '4',
      '-vth', '0.3'       // 降低VAD阈值，减少漏检
    ]

    const whisperCmd = '/opt/homebrew/bin/whisper-stream'
    console.log('Starting whisper-stream:', whisperCmd, args.join(' '))

    this.streamProcess = spawn(whisperCmd, args, {
      stdio: ['ignore', 'pipe', 'pipe']
    })

    this.lastText = ''
    this.currentUtterance = ''

    let buffer = ''

    this.streamProcess.stdout!.on('data', (data: Buffer) => {
      const chunk = data.toString()
      buffer += chunk

      // 按行处理
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        if (!line.trim()) continue

        // 清理ANSI转义码
        const ansiCleaned = line.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')

        // whisper-stream 用 \r 覆写同一行（终端滚动刷新），取最后一段即最新内容
        const parts = ansiCleaned.split('\r')
        const cleaned = parts[parts.length - 1].trim()

        if (!cleaned) continue

        console.log('whisper output:', cleaned)

        // 提取文本内容
        const text = this.extractText(cleaned)
        if (text && text !== this.lastText) {
          this.lastText = text
          // 用最新识别结果替换当前段落（whisper滚动窗口会产生越来越完整的版本）
          this.currentUtterance = text
          console.log('Transcription:', text)
          onData(text)
        }
      }
    })

    this.streamProcess.stderr!.on('data', (data: Buffer) => {
      // 忽略stderr
    })

    this.streamProcess.on('close', (code) => {
      console.log('whisper-stream closed, code:', code)
      this.streamProcess = null
    })

    this.streamProcess.on('error', (err) => {
      console.error('whisper-stream error:', err)
      this.streamProcess = null
    })
  }

  private extractText(line: string): string {
    // 跳过初始化信息
    if (line.includes('init:') || line.includes('main:') || line.includes('whisper_') ||
        line.includes('load_backend') || line.includes('ggml_') || line.includes('[Start')) {
      return ''
    }

    // 跳过所有括号内容（低置信度/幻觉，如 (Music) (Applause) (再次) 等）
    if (line.startsWith('(') && line.endsWith(')')) {
      return ''
    }

    // 直接文本（不以括号或方括号开头）
    if (!line.startsWith('(') && !line.startsWith('[') && line.length > 0) {
      return line
    }

    return ''
  }

  stopStream(): string {
    if (this.streamProcess) {
      this.streamProcess.kill('SIGTERM')
      this.streamProcess = null
    }

    // 返回最后一次完整的识别结果（不累积中间产物）
    const finalText = this.currentUtterance
    this.lastText = ''
    this.currentUtterance = ''
    return finalText
  }

  getLastText(): string {
    return this.lastText
  }

  destroy(): void {
    this.stopStream()
    this.isInitialized = false
    console.log('WhisperLocalEngine destroyed')
  }
}
