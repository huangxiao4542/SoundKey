import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/ipc-channels'
import { AppConfig, RecordingState } from '../shared/types'

const electronAPI = {
  checkAccessibility: () => ipcRenderer.invoke(IPC_CHANNELS.CHECK_ACCESSIBILITY),

  showHUD: () => ipcRenderer.send(IPC_CHANNELS.SHOW_HUD),
  hideHUD: () => ipcRenderer.send(IPC_CHANNELS.HIDE_HUD),

  startRecording: () => ipcRenderer.send(IPC_CHANNELS.START_RECORDING),
  stopRecording: () => ipcRenderer.send(IPC_CHANNELS.STOP_RECORDING),
  cancelRecording: () => ipcRenderer.send(IPC_CHANNELS.CANCEL_RECORDING),

  onRecordingStatus: (callback: (state: RecordingState) => void) => {
    const handler = (_: unknown, state: RecordingState) => callback(state)
    ipcRenderer.on(IPC_CHANNELS.RECORDING_STATUS, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.RECORDING_STATUS, handler)
  },

  onTranscriptionResult: (callback: (text: string) => void) => {
    const handler = (_: unknown, text: string) => callback(text)
    ipcRenderer.on(IPC_CHANNELS.TRANSCRIPTION_RESULT, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.TRANSCRIPTION_RESULT, handler)
  },

  onAudioLevel: (callback: (level: number) => void) => {
    const handler = (_: unknown, level: number) => callback(level)
    ipcRenderer.on(IPC_CHANNELS.AUDIO_LEVEL, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AUDIO_LEVEL, handler)
  },

  getConfig: () => ipcRenderer.invoke(IPC_CHANNELS.GET_CONFIG),
  setConfig: (config: Partial<AppConfig>) => ipcRenderer.invoke(IPC_CHANNELS.SET_CONFIG, config),

  hudResize: (width: number) => ipcRenderer.send('hud-resize', width)
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)

export type ElectronAPI = typeof electronAPI
