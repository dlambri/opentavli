import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { config } from 'zod';
import { loadMessages } from './i18n.ts';
import { sendReports } from './game/reports.ts';
import { useSettings } from './settings.ts';
import './styles.css';
import { App } from './ui/App.tsx';

// Compiling the schemas needs eval, which the content policy of the page forbids.
config({ jitless: true });

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js').catch(() => {
      // The app then works only with a network, like any page.
    });
  });
}

window.addEventListener('online', sendReports);
sendReports();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

// If the language cannot be loaded, the app speaks English until the next start.
await loadMessages(useSettings.getState().locale).catch(() => null);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
