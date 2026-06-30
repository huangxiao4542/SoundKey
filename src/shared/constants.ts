export const FILLER_WORDS = ['嗯', '啊', '那个', '就是', '然后', '就是说', '这个', '那个']

export const DEFAULT_CONFIG = {
  hotkey: 'Alt+Space',
  inputMode: 'im' as const,
  asrModel: 'base' as const,
  autoPunctuation: true,
  removeFillerWords: true,
  vadSilenceTimeout: 2000,
  asrProvider: 'xunfei' as const,
  xunfei: {
    appId: '',
    accessKeyId: '',
    accessKeySecret: ''
  }
}
