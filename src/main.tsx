import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function reportRenderFailure() {
  console.error('A newsroom rendering error occurred.');
}

createRoot(document.getElementById('root')!, import.meta.env.PROD ? {
  onCaughtError: reportRenderFailure,
  onUncaughtError: reportRenderFailure,
  onRecoverableError: reportRenderFailure,
} : undefined).render(<App />);
