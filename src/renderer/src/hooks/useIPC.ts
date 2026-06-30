import { useEffect, useState, useCallback } from 'react'

interface RecordingState {
  isRecording: boolean
  isProcessing: boolean
  audioLevel: number
  transcription: string
  error: string | null
}

export function useIPC() {
  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    isProcessing: false,
    audioLevel: 0,
    transcription: '',
    error: null
  })

  useEffect(() => {
    if (!window.electronAPI) return

    const cleanup = [
      window.electronAPI.onRecordingStatus((newState) => {
        setState(newState)
      }),

      window.electronAPI.onTranscriptionResult((text) => {
        setState(prev => ({ ...prev, transcription: text }))
      }),

      window.electronAPI.onAudioLevel((level) => {
        setState(prev => ({ ...prev, audioLevel: level }))
      })
    ]

    return () => {
      cleanup.forEach(fn => fn?.())
    }
  }, [])

  const startRecording = useCallback(() => {
    window.electronAPI?.startRecording()
  }, [])

  const stopRecording = useCallback(() => {
    window.electronAPI?.stopRecording()
  }, [])

  const cancelRecording = useCallback(() => {
    window.electronAPI?.cancelRecording()
    window.electronAPI?.hideHUD()
  }, [])

  const showHUD = useCallback(() => {
    window.electronAPI?.showHUD()
  }, [])

  const hideHUD = useCallback(() => {
    window.electronAPI?.hideHUD()
  }, [])

  return {
    state,
    startRecording,
    stopRecording,
    cancelRecording,
    showHUD,
    hideHUD
  }
}
