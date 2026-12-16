import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';

// Auto-reload cleanly when a fresh Vercel deploy invalidates an open tab's lazy chunk hashes
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const key = 'st_chunk_reload_ts';
    const last = Number(sessionStorage.getItem(key) || '0');
    if (Date.now() - last > 10000) {
      sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
