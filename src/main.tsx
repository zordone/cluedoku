import '@fontsource-variable/fredoka';
import '@fontsource-variable/nunito';
import '@fontsource-variable/quicksand';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/base.css';
import './styles/looks.css';
import './styles/print.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
