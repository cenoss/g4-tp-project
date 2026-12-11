import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted fonts (family names checked against each package's CSS):
// 'Inter Variable', 'Source Serif 4 Variable', 'JetBrains Mono Variable', 'Noto Serif TC' (weight 600, unicode-range subsets).
import '@fontsource-variable/inter';
import '@fontsource-variable/source-serif-4';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/noto-serif-tc/600.css';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
