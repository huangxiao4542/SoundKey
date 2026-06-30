import { EventEmitter } from 'events'
import { DEFAULT_CONFIG } from '../shared/constants'

export interface VADEvents {
  speechStart: () => void
  speechEnd: () => void
  silence: () => void
}

export class VoiceActivityDetector extends EventEmitter {
  private isSpeaking = false
  private silenceTimeout: NodeJS.Timeout | null = null
  private silenceDuration = DEFAULT_CONFIG.vadSilenceTimeout
  private threshold = 0.1 // 音量阈值

  constructor(options?: { silenceDuration?: number; threshold?: number }) {
    super()
    if (options?.silenceDuration) {
      this.silenceDuration = options.silenceDuration
    }
    if (options?.threshold) {
      this.threshold = options.threshold
    }
  }

  processAudioLevel(level: number): void {
    if (level > this.threshold) {
      this.onSpeechDetected()
    } else {
      this.onSilenceDetected()
    }
  }

  private onSpeechDetected(): void {
    if (!this.isSpeaking) {
      this.isSpeaking = true
      this.emit('speechStart')
    }

    // 重置静音计时器
    if (this.silenceTimeout) {
      clearTimeout(this.silenceTimeout)
      this.silenceTimeout = null
    }
  }

  private onSilenceDetected(): void {
    if (this.isSpeaking && !this.silenceTimeout) {
      this.silenceTimeout = setTimeout(() => {
        this.isSpeaking = false
        this.silenceTimeout = null
        this.emit('speechEnd')
      }, this.silenceDuration)
    }
  }

  reset(): void {
    this.isSpeaking = false
    if (this.silenceTimeout) {
      clearTimeout(this.silenceTimeout)
      this.silenceTimeout = null
    }
  }

  isSpeechActive(): boolean {
    return this.isSpeaking
  }

  setThreshold(threshold: number): void {
    this.threshold = Math.max(0, Math.min(1, threshold))
  }

  setSilenceDuration(duration: number): void {
    this.silenceDuration = duration
  }
}
