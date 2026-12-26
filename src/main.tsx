import { createRoot } from 'react-dom/client';
import App from './App';
/* 顺序与原 index.html 一致: base -> paper -> screens -> game */
import './styles/base.css';
import './styles/paper.css';
import './styles/screens.css';
import './styles/game.css';

createRoot(document.getElementById('root')!).render(<App />);
