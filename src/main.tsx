import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
// @ts-ignore
import { registerSW } from 'virtual:pwa-register';

const metaEnv = (import.meta as unknown as { env?: { DEV?: boolean; PROD?: boolean } }).env;

// Clean up stale dev service workers so Vite pre-bundled chunks stay in sync
if (metaEnv?.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => {
      registration.unregister();
    });
  }).catch(() => {});
}

// Register service worker for offline support in production only
if (metaEnv?.PROD) {
  const updateSW = registerSW({
    onNeedRefresh() {
      updateSW(true);
    },
    onOfflineReady() {},
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
