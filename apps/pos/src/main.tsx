import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { requestPersistentStorage } from './db/persist';
import { startMonitoring } from './monitoring/sentry';
import { appUpdates } from './pwa/updates';
import { ErrorBoundary } from './ui/ErrorBoundary';
import './index.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root element');
}

// First, so that a failure during start-up is reported too. Off unless the build has a DSN.
startMonitoring(import.meta.env.VITE_SENTRY_DSN, import.meta.env.MODE);

void requestPersistentStorage();

// Only a built app has a service worker. Started before enrolment, so the first visit already
// stores everything needed to open offline.
if (import.meta.env.PROD) appUpdates.start();

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
