import { EventEmitter } from 'events'

export class AudioRecorder extends EventEmitter {
  private isRecording = false

  constructor() {
    super()
  }

  async start(): Promise<void> {
    if (this.isRecording) return
    this.isRecording = true
    this.emit('start')
    console.log('Recorder started (using whisper-stream for audio capture)')
  }

  stop(): Buffer {
    if (!this.isRecording) return Buffer.alloc(0)
    this.isRecording = false
    this.emit('stop', Buffer.alloc(0))
    console.log('Recorder stopped')
    return Buffer.alloc(0)
  }

  cancel(): void {
    this.isRecording = false
    console.log('Recorder cancelled')
  }

  isActive(): boolean {
    return this.isRecording
  }
}
