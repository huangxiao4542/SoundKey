import React, { useEffect, useRef, useState } from 'react'
import { useIPC } from '../hooks/useIPC'

// 麦克风波形动画：3根跳动的竖线
function MicWave({ active }: { active: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, height: 20 }}>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            width: 3,
            borderRadius: 2,
            background: active ? '#ff3b30' : 'rgba(255,255,255,0.3)',
            height: active ? undefined : 8,
            animation: active ? `wave ${0.6 + i * 0.15}s ease-in-out infinite alternate` : 'none',
            animationDelay: `${i * 0.1}s`,
          }}
        />
      ))}
    </div>
  )
}

export default function HUD() {
  const { state } = useIPC()
  const textRef = useRef<HTMLSpanElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [displayText, setDisplayText] = useState('')

  // 文字更新
  useEffect(() => {
    setDisplayText(state.transcription || '')
  }, [state.transcription])

  // 文字变化时滚动到最右，让最新内容可见
  useEffect(() => {
    if (!scrollRef.current) return
    scrollRef.current.scrollLeft = scrollRef.current.scrollWidth
  }, [displayText])

  const isRecording = state.isRecording

  return (
    <>
      <style>{`
        @keyframes wave {
          from { height: 4px; }
          to   { height: 18px; }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0; }
        }
        .hud-root {
          position: fixed;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
        }
        .hud-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 40px;
          padding: 0 16px;
          border-radius: 20px;
          background: rgba(28, 28, 30, 0.88);
          backdrop-filter: blur(20px) saturate(180%);
          -webkit-backdrop-filter: blur(20px) saturate(180%);
          box-shadow:
            0 4px 24px rgba(0,0,0,0.35),
            0 1px 0 rgba(255,255,255,0.06) inset;
          border: 1px solid rgba(255,255,255,0.10);
          white-space: nowrap;
          overflow: hidden;
          max-width: calc(100vw - 32px);
        }
        .hud-text-scroll {
          overflow-x: auto;
          overflow-y: hidden;
          max-width: 360px;
          flex: 1;
          /* 隐藏滚动条（所有浏览器） */
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .hud-text-scroll::-webkit-scrollbar {
          display: none;
        }
        .hud-text {
          font-size: 15px;
          font-weight: 400;
          color: rgba(255,255,255,0.92);
          letter-spacing: 0.01em;
          white-space: nowrap;
          display: block;
        }
        .hud-placeholder {
          font-size: 14px;
          color: rgba(255,255,255,0.35);
          font-weight: 400;
        }
        .hud-cursor {
          display: inline-block;
          width: 2px;
          height: 16px;
          background: rgba(255,255,255,0.7);
          border-radius: 1px;
          animation: blink 1s step-end infinite;
          flex-shrink: 0;
        }
        .hud-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #ff3b30;
          flex-shrink: 0;
          box-shadow: 0 0 0 0 rgba(255,59,48,0.4);
          animation: pulse-dot 1.2s ease-in-out infinite;
        }
        @keyframes pulse-dot {
          0%   { box-shadow: 0 0 0 0   rgba(255,59,48,0.5); }
          70%  { box-shadow: 0 0 0 6px rgba(255,59,48,0);   }
          100% { box-shadow: 0 0 0 0   rgba(255,59,48,0);   }
        }
      `}</style>

      <div className="hud-root">
        <div className="hud-pill">
          {/* 左侧：录音状态指示 */}
          {isRecording ? (
            <div className="hud-dot" />
          ) : (
            <MicWave active={false} />
          )}

          {/* 文字区域：固定宽度，内容向右滚动 */}
          {displayText ? (
            <>
              <div className="hud-text-scroll" ref={scrollRef}>
                <span className="hud-text" ref={textRef}>{displayText}</span>
              </div>
              <span className="hud-cursor" />
            </>
          ) : (
            <span className="hud-placeholder">
              {isRecording ? '正在聆听…' : '准备就绪'}
            </span>
          )}
        </div>
      </div>
    </>
  )
}
