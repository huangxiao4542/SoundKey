import { ASREngine, ASROptions } from '../../shared/types'

export abstract class BaseASREngine implements ASREngine {
  protected isInitialized = false
  protected modelPath: string

  constructor(modelPath: string) {
    this.modelPath = modelPath
  }

  abstract initialize(): Promise<void>
  abstract transcribe(audioBuffer: Buffer, options?: ASROptions): Promise<string>
  abstract destroy(): void

  isReady(): boolean {
    return this.isInitialized
  }

  protected validateAudioBuffer(buffer: Buffer): boolean {
    // 检查音频缓冲区是否有效
    return buffer.length > 0 && buffer.length < 100 * 1024 * 1024 // 100MB限制
  }

  protected prepareAudioOptions(options?: ASROptions): Required<ASROptions> {
    return {
      language: options?.language || 'auto',
      task: options?.task || 'transcribe',
      temperature: options?.temperature || 0
    }
  }
}
