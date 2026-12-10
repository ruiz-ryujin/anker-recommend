import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/figtree/index.css';
import './styles/base.css';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './App.tsx';

/** 和文の Web フォント（Noto Sans JP）は Hiragino が無い端末（Windows・Android）でだけ後から読む（v3 と同じ） */
function hasHiragino(): boolean {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return false;
  const t = '永あア漢字';
  const w = (f: string) => { ctx.font = `32px ${f}`; return ctx.measureText(t).width; };
  const h = w('"Hiragino Sans", "Hiragino Kaku Gothic ProN", monospace');
  return h !== w('monospace') && w('"Hiragino Sans", "Hiragino Kaku Gothic ProN", serif') !== w('serif');
}
if (!hasHiragino()) void import('@fontsource-variable/noto-sans-jp/index.css');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
