import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Each deploy renames the built files, so a tab left open can ask for one that's gone.
// Reload to get the new version, at most once every 10 seconds.
window.addEventListener('vite:preloadError', () => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('reloaded') ?? 0) < 10_000) return
    sessionStorage.setItem('reloaded', String(Date.now()))
    window.location.reload()
  } catch { /* no storage: a reload could loop */ }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
