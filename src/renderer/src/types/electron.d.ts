interface ElectronAPI {
  checkAccessibility: () => Promise<boolean>
  showHUD: () => void
  hideHUD: () => void
  startRecording: () => void
  stopRecording: () => void
  cancelRecording: () => void
  onRecordingStatus: (callback: (state: RecordingState) => void) => (() => void) | undefined
  onTranscriptionResult: (callback: (text: string) => void) => (() => void) | undefined
  onAudioLevel: (callback: (level: number) => void) => (() => void) | undefined
  getConfig: () => Promise<AppConfig>
  setConfig: (config: Partial<AppConfig>) => Promise<AppConfig>
  hudResize: (width: number) => void
}

interface RecordingState {
  isRecording: boolean
  isProcessing: boolean
  audioLevel: number
  transcription: string
  error: string | null
}

interface XunfeiConfig {
  appId: string
  accessKeyId: string
  accessKeySecret: string
}

interface AppConfig {
  hotkey: string
  inputMode: 'im' | 'writing' | 'coding'
  asrModel: 'tiny' | 'base' | 'small'
  autoPunctuation: boolean
  removeFillerWords: boolean
  vadSilenceTimeout: number
  asrProvider: 'xunfei'
  xunfei: XunfeiConfig
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI
  }
}

export {}
