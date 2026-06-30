export interface ASROptions {
  language?: 'zh' | 'en' | 'auto'
  task?: 'transcribe' | 'translate'
  temperature?: number
}

export interface ASREngine {
  transcribe(audioBuffer: Buffer, options?: ASROptions): Promise<string>
  isReady(): boolean
  destroy(): void
}

export type InputMode = 'im' | 'writing' | 'coding'
export type ASRProvider = 'xunfei'

export interface XunfeiConfig {
  appId: string
  accessKeyId: string
  accessKeySecret: string
}

export interface AppConfig {
  hotkey: string
  inputMode: InputMode
  asrModel: 'tiny' | 'base' | 'small'
  autoPunctuation: boolean
  removeFillerWords: boolean
  vadSilenceTimeout: number
  // ASR 服务商配置
  asrProvider: ASRProvider
  xunfei: XunfeiConfig
}

export interface RecordingState {
  isRecording: boolean
  isProcessing: boolean
  audioLevel: number
  transcription: string
  error: string | null
}

export type IPCChannel =
  | 'start-recording'
  | 'stop-recording'
  | 'cancel-recording'
  | 'recording-status'
  | 'transcription-result'
  | 'audio-level'
  | 'show-hud'
  | 'hide-hud'
  | 'get-config'
  | 'set-config'
  | 'check-accessibility'
