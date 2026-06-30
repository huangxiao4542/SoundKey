export const IPC_CHANNELS = {
  START_RECORDING: 'start-recording',
  STOP_RECORDING: 'stop-recording',
  CANCEL_RECORDING: 'cancel-recording',
  RECORDING_STATUS: 'recording-status',
  TRANSCRIPTION_RESULT: 'transcription-result',
  AUDIO_LEVEL: 'audio-level',
  SHOW_HUD: 'show-hud',
  HIDE_HUD: 'hide-hud',
  GET_CONFIG: 'get-config',
  SET_CONFIG: 'set-config',
  CHECK_ACCESSIBILITY: 'check-accessibility'
} as const
