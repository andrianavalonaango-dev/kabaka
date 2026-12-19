import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Register Service Worker for offline recipe caching & auto updates
registerSW({
  immediate: true,
  onOfflineReady() {
    console.info('Kabaka est prêt pour une utilisation hors ligne.');
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
