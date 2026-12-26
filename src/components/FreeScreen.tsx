/** 自由创作屏幕 — React 提供 board / palette / colors 三个宿主 */
import type { RefObject } from 'react';
import { BackIcon, SoundIcon, RotL, RotR, FlipIcon, DeleteIcon, ClearIcon, ExportIcon } from './icons';

interface Props {
  active: boolean;
  boardHost: RefObject<HTMLDivElement | null>;
  paletteHost: RefObject<HTMLDivElement | null>;
  colorsHost: RefObject<HTMLSpanElement | null>;
  count: string;
  muted: boolean;
  onBack: () => void;
  onToggleSound: () => void;
  onRotateL: () => void;
  onRotateR: () => void;
  onFlip: () => void;
  onDelete: () => void;
  onClear: () => void;
  onExport: () => void;
}

export function FreeScreen(p: Props) {
  return (
    <section className={'screen' + (p.active ? ' active' : '')} id="screen-free" data-screen="free">
      <header className="topbar">
        <button className="icon-btn btn-back" aria-label="返回首页" onClick={p.onBack}><BackIcon /></button>
        <div className="tb-title"><b>自由创作</b><i>取纸片 · 随心拼贴 · 保存你的画</i></div>
        <span className="hud" id="freeCount">{p.count}</span>
        <button className={'icon-btn btn-sound' + (p.muted ? ' muted' : '')} aria-label="声音开关" onClick={p.onToggleSound}>
          <SoundIcon />
        </button>
      </header>
      <div className="board-host" id="freeHost" ref={p.boardHost} />
      <footer className="free-bar">
        <div className="free-row" id="freePalette" ref={p.paletteHost} />
        <div className="free-row">
          <span id="freeColors" style={{ display: 'flex', gap: 7 }} ref={p.colorsHost} />
          <span className="free-divider" />
          <button className="icon-btn" id="btnFreeRotL" aria-label="逆时针旋转" onClick={p.onRotateL}><RotL /></button>
          <button className="icon-btn" id="btnFreeRotR" aria-label="顺时针旋转" onClick={p.onRotateR}><RotR /></button>
          <button className="icon-btn" id="btnFreeFlip" aria-label="翻面" onClick={p.onFlip}><FlipIcon /></button>
          <button className="icon-btn" id="btnFreeDelete" aria-label="删除选中" onClick={p.onDelete}><DeleteIcon /></button>
          <button className="icon-btn" id="btnFreeClear" aria-label="清空画布" onClick={p.onClear}><ClearIcon /></button>
          <span className="free-divider" />
          <button className="icon-btn accent" id="btnFreeExport" aria-label="保存为图片" onClick={p.onExport}><ExportIcon /></button>
        </div>
      </footer>
    </section>
  );
}
