import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { HashRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { store } from './store';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';
import './propellant-bwxt.css';
import App from './App.tsx';

const desktop = import.meta.env.MODE === 'desktop';
const DesktopApp = desktop ? (await import('./desktop/DesktopApp')).default : null;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <HashRouter>
        {DesktopApp ? <DesktopApp /> : <App />}
      </HashRouter>
    </Provider>
  </StrictMode>,
);

if (!desktop && 'serviceWorker' in navigator) {
  registerSW({ immediate: true });
}
