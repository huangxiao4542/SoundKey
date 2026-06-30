import { BaseASREngine } from './engine'
import { ASROptions } from '../../shared/types'

export class WhisperCloudEngine extends BaseASREngine {
  private apiKey: string
  private apiUrl: string

  constructor(apiKey: string, apiUrl?: string) {
    super('')
    this.apiKey = apiKey
    this.apiUrl = apiUrl || 'https://api.openai.com/v1/audio/transcriptions'
  }

  async initialize(): Promise<void> {
    if (!this.apiKey) {
      throw new Error('API key is required for cloud ASR')
    }

    // 验证API连接
    try {
      console.log('Initializing WhisperCloudEngine...')
      this.isInitialized = true
      console.log('WhisperCloudEngine initialized successfully')
    } catch (error) {
      console.error('Failed to initialize WhisperCloudEngine:', error)
      throw error
    }
  }

  async transcribe(audioBuffer: Buffer, options?: ASROptions): Promise<string> {
    if (!this.isInitialized) {
      throw new Error('Engine not initialized')
    }

    if (!this.validateAudioBuffer(audioBuffer)) {
      throw new Error('Invalid audio buffer')
    }

    const opts = this.prepareAudioOptions(options)

    try {
      console.log(`Transcribing audio via cloud API: ${audioBuffer.length} bytes`)

      // 准备FormData
      const formData = new FormData()
      const audioUint8Array = new Uint8Array(audioBuffer)
      const audioBlob = new Blob([audioUint8Array], { type: 'audio/wav' })
      formData.append('file', audioBlob, 'audio.wav')
      formData.append('model', 'whisper-1')
      
      if (opts.language !== 'auto') {
        formData.append('language', opts.language)
      }
      
      if (opts.task === 'translate') {
        formData.append('response_format', 'text')
      }

      // 发送请求到OpenAI API
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: formData
      })

      if (!response.ok) {
        const errorData = await response.text()
        throw new Error(`API request failed: ${response.status} - ${errorData}`)
      }

      const result = await response.json()
      return result.text || ''
    } catch (error) {
      console.error('Cloud transcription failed:', error)
      throw error
    }
  }

  destroy(): void {
    this.isInitialized = false
    console.log('WhisperCloudEngine destroyed')
  }

  setApiKey(apiKey: string): void {
    this.apiKey = apiKey
  }

  getApiUrl(): string {
    return this.apiUrl
  }
}
