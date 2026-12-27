import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { installGlobalErrorHandlers, recordDiagnostic } from './utils/selfHealing.js';
import './index.css';

installGlobalErrorHandlers();

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW(swUrl) {
      recordDiagnostic('pwa', 'info', 'Offline service worker registered.', {
        swUrl: String(swUrl || '')
      });
    },
    onOfflineReady() {
      recordDiagnostic('pwa', 'info', 'Offline reading shell cached and ready.');
    },
    onNeedRefresh() {
      recordDiagnostic('pwa', 'info', 'A newer edition is available for reload.');
    },
    onRegisterError(error) {
      recordDiagnostic(
        'pwa',
        'error',
        error?.message || 'Service worker registration failed.',
        {
          name: error?.name || 'SWRegisterError'
        }
      );
    }
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
