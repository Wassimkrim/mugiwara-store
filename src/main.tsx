import { createRoot } from 'react-dom/client';
import { startAppBoot } from './lib/boot';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  startAppBoot(window.location.pathname);
}

createRoot(document.getElementById('root')!).render(<App />);
