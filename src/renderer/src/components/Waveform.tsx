import React, { useEffect, useRef } from 'react'

interface WaveformProps {
  audioLevel: number
}

function Waveform({ audioLevel }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>(0)
  const barsRef = useRef<number[]>(new Array(32).fill(0))

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const draw = () => {
      const width = canvas.width
      const height = canvas.height
      const barCount = 32
      const barWidth = width / barCount - 2

      ctx.clearRect(0, 0, width, height)

      barsRef.current = barsRef.current.map((bar, i) => {
        const target = audioLevel * (0.5 + Math.random() * 0.5)
        return bar + (target - bar) * 0.3
      })

      barsRef.current.forEach((bar, i) => {
        const x = i * (barWidth + 2)
        const barHeight = Math.max(4, bar * height * 0.8)
        const y = (height - barHeight) / 2

        const gradient = ctx.createLinearGradient(x, y, x, y + barHeight)
        gradient.addColorStop(0, '#3B82F6')
        gradient.addColorStop(0.5, '#60A5FA')
        gradient.addColorStop(1, '#3B82F6')

        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.roundRect(x, y, barWidth, barHeight, 2)
        ctx.fill()
      })

      animationRef.current = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      cancelAnimationFrame(animationRef.current)
    }
  }, [audioLevel])

  return (
    <canvas
      ref={canvasRef}
      width={448}
      height={60}
      className="w-full h-15 rounded-lg"
    />
  )
}

export default Waveform
