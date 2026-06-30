import React from 'react'
import ReactDOM from 'react-dom/client'
import HUD from './components/HUD'
import './styles/index.css'

ReactDOM.createRoot(document.getElementById('hud-root')!).render(
  <React.StrictMode>
    <HUD />
  </React.StrictMode>
)
