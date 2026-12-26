/** 挑战棋盘屏幕 — React 只提供 board-host, 引擎注入 SVG */
import type { RefObject } from 'react';
import { BackIcon, SoundIcon, RotL, RotR, FlipIcon, HintIcon, RestartIcon } from './icons';

interface Props {
  active: boolean;
  boardHost: RefObject<HTMLDivElement | null>;
  title: string;
  sub: string;
  progress: string;
  totalStars: number;
  muted: boolean;
  tips: string;
  onBack: () => void;
  onToggleSound: () => void;
  onRotateL: () => void;
  onRotateR: () => void;
  onFlip: () => void;
  onHint: () => void;
  onRestart: () => void;
}

export function GameScreen(p: Props) {
  return (
    <section className={'screen' + (p.active ? ' active' : '')} id="screen-game" data-screen="game">
      <header className="topbar">
        <button className="icon-btn" id="btnBackLevels" aria-label="返回选关" onClick={p.onBack}><BackIcon /></button>
        <div className="tb-title">
          <b id="gameTitle">{p.title}</b>
          <i id="gameSub">{p.sub}</i>
        </div>
        <span className="hud" id="hudProgress">{p.progress}</span>
        <span className="hud gold" id="hudStars">★ {p.totalStars}</span>
        <button className={'icon-btn btn-sound' + (p.muted ? ' muted' : '')} aria-label="声音开关" onClick={p.onToggleSound}>
          <SoundIcon />
        </button>
      </header>
      <div className="board-host" id="boardHost" ref={p.boardHost} />
      <p className="key-tips">{p.tips}</p>
      <footer className="controls">
        <button className="icon-btn" id="btnRotL" aria-label="逆时针旋转" onClick={p.onRotateL}><RotL /></button>
        <button className="icon-btn" id="btnRotR" aria-label="顺时针旋转" onClick={p.onRotateR}><RotR /></button>
        <button className="icon-btn accent" id="btnFlip" aria-label="翻面" onClick={p.onFlip}><FlipIcon /></button>
        <button className="icon-btn accent" id="btnHint" aria-label="提示" onClick={p.onHint}><HintIcon /></button>
        <span className="free-divider" />
        <button className="icon-btn" id="btnRestart" aria-label="重新开始" onClick={p.onRestart}><RestartIcon /></button>
      </footer>
    </section>
  );
}
