import React, { useState, useEffect, useRef } from 'react'
import { AppConfig } from '../../../shared/types'

// ── 图标 ──────────────────────────────────────────────────────────────────
const IconMic = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>
  </svg>
)
const IconKey = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
  </svg>
)
const IconCheck = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
)
const IconWarn = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
    <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
  </svg>
)
const IconEye = ({ off }: { off?: boolean }) => off ? (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>
  </svg>
) : (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
  </svg>
)

// ── 将 KeyboardEvent 转为 Electron Accelerator ────────────────────────────
function keyEventToAccelerator(e: KeyboardEvent): string | null {
  const parts: string[] = []
  if (e.ctrlKey) parts.push('Ctrl')
  if (e.metaKey) parts.push('Command')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey) parts.push('Shift')
  const ignore = new Set(['Control', 'Meta', 'Alt', 'Shift'])
  if (ignore.has(e.key)) return null
  let key = e.key
  if (key === ' ') key = 'Space'
  else if (key.length === 1) key = key.toUpperCase()
  else {
    const map: Record<string, string> = {
      ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
      Backspace: 'Backspace', Delete: 'Delete', Tab: 'Tab', Escape: 'Escape',
      Enter: 'Return', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
    }
    key = map[key] ?? key
  }
  parts.push(key)
  return parts.join('+')
}

// ── 通用组件 ──────────────────────────────────────────────────────────────
function Toggle({ value, onChange }: { value: boolean; onChange: () => void }) {
  return (
    <button
      role="switch" aria-checked={value} onClick={onChange}
      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        value ? 'bg-blue-500' : 'bg-gray-200'
      }`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
        value ? 'translate-x-4' : 'translate-x-0.5'
      }`} />
    </button>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-3">{children}</h3>
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden ${className}`}>
      {children}
    </div>
  )
}

function Row({ label, sub, children, last }: { label: string; sub?: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div className={`flex items-center justify-between px-4 py-3 ${!last ? 'border-b border-gray-50' : ''}`}>
      <div className="min-w-0 mr-4">
        <div className="text-sm font-medium text-gray-800">{label}</div>
        {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  )
}

// ── 主组件 ────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { id: 'shortcut', label: '快捷键', icon: <IconKey /> },
  { id: 'asr',      label: '语音识别', icon: <IconMic /> },
]

export default function Settings() {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [activeSection, setActiveSection] = useState('shortcut')
  const [recordingHotkey, setRecordingHotkey] = useState(false)
  const [hotkeyDisplay, setHotkeyDisplay] = useState('')
  const [xunfeiDraft, setXunfeiDraft] = useState({ appId: '', accessKeyId: '', accessKeySecret: '' })
  const [showSecret, setShowSecret] = useState(false)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => { loadConfig() }, [])

  const loadConfig = async () => {
    try {
      if (window.electronAPI) {
        const c = await window.electronAPI.getConfig()
        setConfig(c)
        setHotkeyDisplay(c.hotkey || 'Alt+Space')
        setXunfeiDraft(c.xunfei ?? { appId: '', accessKeyId: '', accessKeySecret: '' })
      }
    } finally {
      setIsLoading(false)
    }
  }

  const saveConfig = async (updates: Partial<AppConfig>) => {
    if (!window.electronAPI) return
    const newConfig = await window.electronAPI.setConfig(updates)
    setConfig(newConfig)
  }

  // 热键录制
  useEffect(() => {
    if (!recordingHotkey) return
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation()
      if (e.key === 'Escape') { setRecordingHotkey(false); return }
      const acc = keyEventToAccelerator(e)
      if (acc) {
        setHotkeyDisplay(acc)
        setRecordingHotkey(false)
        saveConfig({ hotkey: acc })
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [recordingHotkey])

  // 讯飞凭证防抖保存
  const handleXunfeiChange = (field: keyof typeof xunfeiDraft, value: string) => {
    const next = { ...xunfeiDraft, [field]: value }
    setXunfeiDraft(next)
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => saveConfig({ xunfei: next }), 600)
  }

  if (isLoading) return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <div className="w-5 h-5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
    </div>
  )

  if (!config) return null

  const xunfeiComplete = !!(xunfeiDraft.appId && xunfeiDraft.accessKeyId && xunfeiDraft.accessKeySecret)

  return (
    <div className="flex h-screen bg-gray-50 font-sans select-none">
      {/* ── 左侧导航 ── */}
      <nav className="w-44 bg-gray-100/80 border-r border-gray-200 flex flex-col pt-10 pb-4 px-2 shrink-0">
        <div className="px-3 mb-6">
          <div className="text-base font-semibold text-gray-800">声键</div>
          <div className="text-xs text-gray-400">SoundKey</div>
        </div>
        <div className="space-y-0.5 flex-1">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors duration-150 cursor-pointer ${
                activeSection === item.id
                  ? 'bg-white shadow-sm text-gray-900 font-medium'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/60'
              }`}
            >
              <span className={activeSection === item.id ? 'text-blue-500' : 'text-gray-400'}>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>
        <div className="px-3 text-[10px] text-gray-300">v1.0.0</div>
      </nav>

      {/* ── 右侧内容 ── */}
      <main className="flex-1 overflow-y-auto px-8 py-10">
        {/* 快捷键 */}
        {activeSection === 'shortcut' && (
          <div className="max-w-lg">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">快捷键</h2>
            <p className="text-sm text-gray-400 mb-6">按下快捷键开始/停止语音输入</p>

            <SectionTitle>全局快捷键</SectionTitle>
            <Card>
              <div className="px-4 py-4">
                <div className="flex items-center gap-3">
                  <div
                    onClick={() => setRecordingHotkey(true)}
                    className={`flex-1 px-4 py-2.5 rounded-lg border text-sm font-mono cursor-pointer transition-all duration-150 ${
                      recordingHotkey
                        ? 'border-blue-400 bg-blue-50 text-blue-600 ring-2 ring-blue-200'
                        : 'border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    {recordingHotkey ? '请按下组合键...' : hotkeyDisplay}
                  </div>
                  <button
                    onClick={() => setRecordingHotkey(true)}
                    className="px-4 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    {recordingHotkey ? '等待...' : '重新录制'}
                  </button>
                </div>
                <p className="mt-2.5 text-xs text-gray-400">点击输入框或「重新录制」后按下任意组合键；按 Esc 取消</p>
              </div>
            </Card>

            <div className="mt-6">
              <SectionTitle>输入模式</SectionTitle>
              <Card>
                {([
                  { value: 'im',      label: 'IM 模式',  sub: '短句优先，低延迟' },
                  { value: 'writing', label: '写作模式',  sub: '长文本优化，自动分段' },
                  { value: 'coding',  label: '编程模式',  sub: '保留英文与符号' },
                ] as const).map(({ value, label, sub }, i, arr) => (
                  <div
                    key={value}
                    onClick={() => saveConfig({ inputMode: value })}
                    className={`flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors duration-100 ${
                      i < arr.length - 1 ? 'border-b border-gray-50' : ''
                    }`}
                  >
                    <div>
                      <div className="text-sm font-medium text-gray-800">{label}</div>
                      <div className="text-xs text-gray-400">{sub}</div>
                    </div>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                      config.inputMode === value ? 'border-blue-500 bg-blue-500' : 'border-gray-300'
                    }`}>
                      {config.inputMode === value && <span className="w-2 h-2 rounded-full bg-white block" />}
                    </div>
                  </div>
                ))}
              </Card>
            </div>
          </div>
        )}

        {/* 语音识别 */}
        {activeSection === 'asr' && (
          <div className="max-w-lg">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">语音识别</h2>
            <p className="text-sm text-gray-400 mb-6">配置 ASR 引擎和 API 凭证</p>

            <SectionTitle>服务商</SectionTitle>
            <Card className="mb-6">
              <div className="flex items-center justify-between px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-gray-800">讯飞实时语音转写</div>
                  <div className="text-xs text-gray-400">大模型版 · 流式识别 · 自动加标点</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-green-600 bg-green-50 border border-green-100 px-2 py-0.5 rounded-full">推荐</span>
                  <div className="w-5 h-5 rounded-full border-2 border-blue-500 bg-blue-500 flex items-center justify-center">
                    <span className="w-2 h-2 rounded-full bg-white block" />
                  </div>
                </div>
              </div>
            </Card>

            <SectionTitle>讯飞 API 凭证</SectionTitle>
            <Card>
              {([
                { field: 'appId' as const,           label: 'App ID',           placeholder: '例如: 1016cg79', secret: false },
                { field: 'accessKeyId' as const,     label: 'Access Key ID',    placeholder: '32位字符串',     secret: false },
                { field: 'accessKeySecret' as const, label: 'Access Key Secret',placeholder: '32位字符串',     secret: true  },
              ]).map(({ field, label, placeholder, secret }, i, arr) => (
                <div key={field} className={i < arr.length - 1 ? 'border-b border-gray-50' : ''}>
                  <div className="px-4 pt-3 pb-2">
                    <label className="block text-xs font-medium text-gray-500 mb-1.5">{label}</label>
                    <div className="relative">
                      <input
                        type={secret && !showSecret ? 'password' : 'text'}
                        value={xunfeiDraft[field]}
                        onChange={e => handleXunfeiChange(field, e.target.value)}
                        placeholder={placeholder}
                        autoComplete="off"
                        className="w-full text-sm font-mono text-gray-800 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent pr-8 transition-all"
                      />
                      {secret && (
                        <button
                          type="button"
                          onClick={() => setShowSecret(v => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                        >
                          <IconEye off={!showSecret} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {/* 状态提示 */}
              <div className={`px-4 py-3 flex items-center gap-2 text-xs font-medium ${
                xunfeiComplete ? 'text-green-600 bg-green-50/60' : 'text-amber-600 bg-amber-50/60'
              }`}>
                {xunfeiComplete ? <IconCheck /> : <IconWarn />}
                {xunfeiComplete
                  ? '凭证已配置，下次录音时生效'
                  : '请填写完整的 App ID、Access Key ID 和 Secret'}
              </div>
            </Card>

            <p className="mt-3 text-xs text-gray-400 px-1">
              前往讯飞开放平台 → 控制台 → 实时语音转写（大模型版）获取凭证
            </p>

            {/* 文本处理 */}
            <div className="mt-6">
              <SectionTitle>文本处理</SectionTitle>
              <Card>
                <Row label="自动标点" sub="自动在文字中插入标点符号">
                  <Toggle value={config.autoPunctuation} onChange={() => saveConfig({ autoPunctuation: !config.autoPunctuation })} />
                </Row>
                <Row label="去除口头语" sub="过滤「嗯」「那个」等口头语" last>
                  <Toggle value={config.removeFillerWords} onChange={() => saveConfig({ removeFillerWords: !config.removeFillerWords })} />
                </Row>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
