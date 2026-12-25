import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-extra-condensed';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import App from './App.jsx';
import { applyMotion } from './lib/motion';
import { applyTheme } from './lib/theme';

applyTheme();
applyMotion();
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
