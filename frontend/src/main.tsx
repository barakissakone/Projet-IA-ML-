import '@fontsource-variable/instrument-sans'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { wakeApi } from './api'
import { ESTIMATION_READY, MARKET_READY, MODELS_READY } from './config'
import './styles/base.css'
import './styles/home.css'
import './styles/estimation.css'
import './styles/dashboard.css'
import './styles/performance.css'

if (ESTIMATION_READY || MARKET_READY || MODELS_READY) wakeApi()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
