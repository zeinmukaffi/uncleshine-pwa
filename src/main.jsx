import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Recover once if a mobile tab holds references to outdated lazy chunks after deploy
const PRELOAD_RELOAD_KEY = 'us_preload_reload'
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  try {
    if (!sessionStorage.getItem(PRELOAD_RELOAD_KEY)) {
      sessionStorage.setItem(PRELOAD_RELOAD_KEY, '1')
      window.location.reload()
    }
  } catch {
    window.location.reload()
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
