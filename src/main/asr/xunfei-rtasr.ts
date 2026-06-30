/**
 * 讯飞实时语音转写大模型版
 * 使用原始 TLS socket 实现 WebSocket，绕过 Node.js HTTP 解析器
 * （服务器返回非标准 HTTP 状态码 35001，ws 库无法处理）
 */
import { EventEmitter } from 'events'
import * as crypto from 'crypto'
import * as tls from 'tls'
import { spawn, ChildProcess } from 'child_process'

const HOST = 'office-api-ast-dx.iflyaisol.com'
const PORT = 443
const PATH = '/ast/communicate/v1'
const FRAME_SIZE = 1280
const FRAME_INTERVAL_MS = 40

// WebSocket opcodes
const WS_OPCODE_TEXT = 0x1
const WS_OPCODE_BINARY = 0x2
const WS_OPCODE_CLOSE = 0x8

export class XunfeiRTASR extends EventEmitter {
  private appId: string
  private accessKeyId: string
  private accessKeySecret: string
  private sock: tls.TLSSocket | null = null
  private recorder: ChildProcess | null = null
  private sendTimer: NodeJS.Timeout | null = null
  private audioBuffer: Buffer = Buffer.alloc(0)
  private isRunning = false
  private sessionId = ''
  private wsHandshakeDone = false
  private wsRecvBuffer = Buffer.alloc(0)

  private confirmedText = ''
  private pendingText = ''

  constructor(appId: string, accessKeyId: string, accessKeySecret: string) {
    super()
    this.appId = appId
    this.accessKeyId = accessKeyId
    this.accessKeySecret = accessKeySecret
  }

  private buildQuery(): string {
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const tzOffset = -now.getTimezoneOffset()
    const tzSign = tzOffset >= 0 ? '+' : '-'
    const tzAbs = Math.abs(tzOffset)
    const tzStr = `${tzSign}${pad(Math.floor(tzAbs / 60))}${pad(tzAbs % 60)}`
    const utc = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` +
      `T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}${tzStr}`
    const uuid = crypto.randomUUID()

    const params: Record<string, string> = {
      accessKeyId: this.accessKeyId,
      appId: this.appId,
      audio_encode: 'pcm_s16le',
      lang: 'autodialect',
      samplerate: '16000',
      utc,
      uuid,
    }

    const sortedKeys = Object.keys(params).sort()
    const baseString = sortedKeys
      .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
      .join('&')

    const signature = crypto
      .createHmac('sha1', this.accessKeySecret)
      .update(baseString)
      .digest('base64')

    return `${baseString}&signature=${encodeURIComponent(signature)}`
  }

  /** 构造 WebSocket 帧（带掩码，客户端必须mask） */
  private buildWsFrame(opcode: number, payload: Buffer): Buffer {
    const mask = crypto.randomBytes(4)
    const payloadLen = payload.length
    let header: Buffer

    if (payloadLen <= 125) {
      header = Buffer.alloc(6)
      header[0] = 0x80 | opcode
      header[1] = 0x80 | payloadLen
      mask.copy(header, 2)
    } else if (payloadLen <= 65535) {
      header = Buffer.alloc(8)
      header[0] = 0x80 | opcode
      header[1] = 0x80 | 126
      header.writeUInt16BE(payloadLen, 2)
      mask.copy(header, 4)
    } else {
      header = Buffer.alloc(14)
      header[0] = 0x80 | opcode
      header[1] = 0x80 | 127
      header.writeUInt32BE(0, 2)
      header.writeUInt32BE(payloadLen, 6)
      mask.copy(header, 10)
    }

    const masked = Buffer.alloc(payloadLen)
    for (let i = 0; i < payloadLen; i++) {
      masked[i] = payload[i] ^ mask[i % 4]
    }

    return Buffer.concat([header, masked])
  }

  /** 解析收到的 WebSocket 帧，返回所有完整帧的 payload */
  private parseWsFrames(data: Buffer): Buffer[] {
    this.wsRecvBuffer = Buffer.concat([this.wsRecvBuffer, data])
    const messages: Buffer[] = []

    while (this.wsRecvBuffer.length >= 2) {
      const b0 = this.wsRecvBuffer[0]
      const b1 = this.wsRecvBuffer[1]
      // const fin = (b0 & 0x80) !== 0
      const opcode = b0 & 0x0f
      const masked = (b1 & 0x80) !== 0
      let payloadLen = b1 & 0x7f
      let offset = 2

      if (opcode === WS_OPCODE_CLOSE) {
        this.wsRecvBuffer = Buffer.alloc(0)
        break
      }

      if (payloadLen === 126) {
        if (this.wsRecvBuffer.length < 4) break
        payloadLen = this.wsRecvBuffer.readUInt16BE(2)
        offset = 4
      } else if (payloadLen === 127) {
        if (this.wsRecvBuffer.length < 10) break
        payloadLen = this.wsRecvBuffer.readUInt32BE(6)
        offset = 10
      }

      if (masked) offset += 4

      if (this.wsRecvBuffer.length < offset + payloadLen) break

      const payload = this.wsRecvBuffer.slice(offset, offset + payloadLen)
      this.wsRecvBuffer = this.wsRecvBuffer.slice(offset + payloadLen)
      messages.push(payload)
    }

    return messages
  }

  private parseResult(dataStr: string): { text: string; isFinal: boolean } {
    try {
      const data = JSON.parse(dataStr)
      const st = data?.cn?.st
      if (!st) return { text: '', isFinal: false }

      const isFinal = st.type === '0'
      const words: string[] = []
      for (const rt of (st.rt || [])) {
        for (const ws of (rt.ws || [])) {
          for (const cw of (ws.cw || [])) {
            if (cw.w) words.push(cw.w)
          }
        }
      }
      return { text: words.join(''), isFinal }
    } catch {
      return { text: '', isFinal: false }
    }
  }

  startStream(onData: (text: string, isFinal: boolean) => void): void {
    if (this.isRunning) this.stopStream()

    this.isRunning = true
    this.confirmedText = ''
    this.pendingText = ''
    this.audioBuffer = Buffer.alloc(0)
    this.sessionId = ''
    this.wsHandshakeDone = false
    this.wsRecvBuffer = Buffer.alloc(0)

    const query = this.buildQuery()
    const wsKey = crypto.randomBytes(16).toString('base64')

    const handshake = [
      `GET ${PATH}?${query} HTTP/1.1`,
      `Host: ${HOST}`,
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Key: ${wsKey}`,
      'Sec-WebSocket-Version: 13',
      '', ''
    ].join('\r\n')

    console.log('[XunfeiRTASR] Connecting via raw TLS...')

    this.sock = tls.connect({
      host: HOST,
      port: PORT,
      rejectUnauthorized: false,  // 服务器使用自签名证书
    })

    this.sock.on('secureConnect', () => {
      console.log('[XunfeiRTASR] TLS connected')
      this.sock!.write(handshake)
    })

    let httpHeaderBuf = ''

    this.sock.on('data', (chunk: Buffer) => {
      if (!this.wsHandshakeDone) {
        // 还在 HTTP 握手阶段，收集响应头
        httpHeaderBuf += chunk.toString('binary')
        const headerEnd = httpHeaderBuf.indexOf('\r\n\r\n')
        if (headerEnd === -1) return

        const headerStr = httpHeaderBuf.slice(0, headerEnd)
        const statusLine = headerStr.split('\r\n')[0]
        console.log('[XunfeiRTASR] HTTP response:', statusLine)

        // 讯飞返回非标准状态码（如 35001），只要包含 101 或有 Upgrade 头就认为握手成功
        // 如果是错误直接报
        if (statusLine.includes('101')) {
          this.wsHandshakeDone = true
          console.log('[XunfeiRTASR] WebSocket handshake OK, starting mic')
          // 处理握手头之后可能已经有的 WebSocket 数据
          const sep = Buffer.from('\r\n\r\n')
          const sepIdx = chunk.indexOf(sep)
          if (sepIdx !== -1 && chunk.length > sepIdx + 4) {
            this.handleWsData(chunk.slice(sepIdx + 4), onData)
          }
          this.startMic()
        } else {
          // 鉴权失败或其他错误
          const errMatch = headerStr.match(/error:\s*(.+)/i)
          const errMsg = errMatch ? errMatch[1] : statusLine
          console.error('[XunfeiRTASR] Handshake failed:', errMsg)
          this.emit('error', new Error(errMsg))
          this.sock!.destroy()
        }
        return
      }

      // WebSocket 数据帧
      this.handleWsData(chunk, onData)
    })

    this.sock.on('error', (err: Error) => {
      console.error('[XunfeiRTASR] Socket error:', err.message)
      this.emit('error', err)
    })

    this.sock.on('close', () => {
      console.log('[XunfeiRTASR] Socket closed')
      this.isRunning = false
    })
  }

  private handleWsData(chunk: Buffer, onData: (text: string, isFinal: boolean) => void): void {
    // 已停止则忽略所有后续数据（避免停止后服务端残留帧触发重复注入）
    if (!this.isRunning) return

    const messages = this.parseWsFrames(chunk)
    for (const payload of messages) {
      try {
        const msg = JSON.parse(payload.toString('utf8'))

        if (msg.sessionId && !this.sessionId) {
          this.sessionId = msg.sessionId
          console.log('[XunfeiRTASR] Session:', this.sessionId)
        }

        if (msg.action === 'error' || (msg.code && msg.code !== '0')) {
          console.error('[XunfeiRTASR] Server error:', msg.code, msg.desc || msg.message)
          this.emit('error', new Error(`${msg.code}: ${msg.desc || msg.message}`))
          return
        }

        if (msg.data) {
          const dataStr = typeof msg.data === 'string' ? msg.data : JSON.stringify(msg.data)
          const { text, isFinal } = this.parseResult(dataStr)
          if (!text) return

          if (isFinal) {
            this.confirmedText += text
            this.pendingText = ''
          } else {
            this.pendingText = text
          }

          onData(this.confirmedText + this.pendingText, isFinal)
        }
      } catch (e) {
        // 可能是二进制帧，忽略
      }
    }
  }

  private startMic(): void {
    this.recorder = spawn('sox', [
      '-d', '-r', '16000', '-c', '1', '-b', '16', '-e', 'signed-integer', '-t', 'raw', '-'
    ], { stdio: ['ignore', 'pipe', 'ignore'] })

    this.recorder.stdout!.on('data', (chunk: Buffer) => {
      this.audioBuffer = Buffer.concat([this.audioBuffer, chunk])
    })

    this.recorder.on('error', (err) => {
      console.error('[XunfeiRTASR] sox error:', err)
    })

    this.sendTimer = setInterval(() => {
      this.flushAudioBuffer()
    }, FRAME_INTERVAL_MS)
  }

  private flushAudioBuffer(): void {
    if (!this.sock || !this.wsHandshakeDone) return

    while (this.audioBuffer.length >= FRAME_SIZE) {
      const frame = this.audioBuffer.slice(0, FRAME_SIZE)
      this.audioBuffer = this.audioBuffer.slice(FRAME_SIZE)
      const wsFrame = this.buildWsFrame(WS_OPCODE_BINARY, frame)
      this.sock.write(wsFrame)
    }
  }

  stopStream(): string {
    this.isRunning = false

    if (this.sendTimer) {
      clearInterval(this.sendTimer)
      this.sendTimer = null
    }

    if (this.recorder) {
      this.recorder.kill('SIGTERM')
      this.recorder = null
    }

    if (this.sock && this.wsHandshakeDone) {
      // 发剩余音频
      if (this.audioBuffer.length > 0) {
        const wsFrame = this.buildWsFrame(WS_OPCODE_BINARY, this.audioBuffer)
        this.sock.write(wsFrame)
        this.audioBuffer = Buffer.alloc(0)
      }
      // 发结束帧
      const endPayload = Buffer.from(JSON.stringify({
        end: true,
        ...(this.sessionId ? { sessionId: this.sessionId } : {})
      }))
      this.sock.write(this.buildWsFrame(WS_OPCODE_TEXT, endPayload))

      setTimeout(() => {
        if (this.sock) {
          this.sock.destroy()
          this.sock = null
        }
      }, 600)
    } else if (this.sock) {
      this.sock.destroy()
      this.sock = null
    }

    const result = this.confirmedText + this.pendingText
    return result
  }

  destroy(): void {
    this.stopStream()
    this.removeAllListeners()
  }
}
