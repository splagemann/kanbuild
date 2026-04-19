import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Board } from './components/Board';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="app">
      <header className="app__header">
        <h1>Kanbuild</h1>
        <p className="app__subtitle">Turn ideas into shipped features, automatically.</p>
      </header>
      <main className="app__main">
        <Board />
      </main>
    </div>
  </StrictMode>,
);
