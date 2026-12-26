/* ============================================================
 * App.tsx — 界面调度 / 选关 / 弹窗 / 键盘 / 启动（由 main.js 迁移）
 * 所有屏幕常驻 DOM, 与原版 .screen.active 切换语义一致
 * ============================================================ */
import { useEffect, useRef, useState } from 'react';
import { LEVELS } from './game/levels';
import { Sound } from './game/audio';
import { Store } from './game/storage';
import { createBoard } from './game/board';
import { createFree } from './game/freecreate';
import { HomeScreen } from './components/HomeScreen';
import { LevelsScreen } from './components/LevelsScreen';
import { GameScreen } from './components/GameScreen';
import { FreeScreen } from './components/FreeScreen';
import { Dialogs } from './components/Dialogs';
import type { DialogId, WinInfo } from './components/Dialogs';

type Screen = 'home' | 'levels' | 'game' | 'free';

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [dialog, setDialog] = useState<DialogId>(null);
  const [win, setWin] = useState<WinInfo | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [progress, setProgress] = useState('0 / 7');
  const [totalStars, setTotalStars] = useState(0);
  const [freeCount, setFreeCount] = useState('0 / 60');
  const [muted, setMuted] = useState(false);
  const [coarse, setCoarse] = useState(false);
  const [gameTitle, setGameTitle] = useState('第 1 关');
  const [gameSub, setGameSub] = useState('把散落的纸片拼成剪影');

  const boardHost = useRef<HTMLDivElement>(null);
  const freeHost = useRef<HTMLDivElement>(null);
  const paletteHost = useRef<HTMLDivElement>(null);
  const colorsHost = useRef<HTMLSpanElement>(null);
  const board = useRef<ReturnType<typeof createBoard> | null>(null);
  const free = useRef<ReturnType<typeof createFree> | null>(null);
  const currentLevelIdx = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 1600);
  }

  /* ---------- 引擎装配(宿主常驻, 仅一次) ---------- */
  useEffect(() => {
    if (boardHost.current) {
      board.current = createBoard(boardHost.current, {
        onProgress: (done, total) => setProgress(`${done} / ${total}`),
        onStars: (n) => setTotalStars(n),
        onToast: showToast,
        onWin: (info) => { setWin(info); setDialog('win'); },
      });
    }
    if (freeHost.current && paletteHost.current && colorsHost.current) {
      free.current = createFree(
        { board: freeHost.current, palette: paletteHost.current, colors: colorsHost.current },
        {
          onToast: showToast,
          onCount: (c, max) => setFreeCount(`${c} / ${max}`),
        }
      );
    }
    /* 初始声音开关 / 星数 */
    const m = Store.getMuted();
    Sound.setMuted(m);
    setMuted(m);
    setTotalStars(Store.totalStars());
    /* 粗指针提示文案 */
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) setCoarse(true);
    /* 首次触摸解锁音频 */
    document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
    /* 从后台切回时恢复音频上下文(iOS 会挂起) */
    const onVisible = () => { if (!document.hidden) Sound.unlock(); };
    document.addEventListener('visibilitychange', onVisible);
    /* Service Worker: 离线可玩 */
    const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
    if ('serviceWorker' in navigator && secure) {
      /* React 挂载可能晚于 load 事件, 需按 readyState 分流, 不能只挂监听 */
      const onLoad = () => { navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {}); };
      if (document.readyState === 'complete') onLoad();
      else addEventListener('load', onLoad, { once: true });
      return () => { removeEventListener('load', onLoad); document.removeEventListener('visibilitychange', onVisible); };
    }
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  /* ---------- 屏幕切换 ---------- */
  function show(name: Screen) {
    setScreen(name);
    if (name !== 'game') board.current?.deselect();
    if (name !== 'free') free.current?.deselect();
  }

  function startLevel(idx: number) {
    Sound.unlock();
    currentLevelIdx.current = idx;
    setGameTitle(`第 ${idx + 1} 关 · ${LEVELS[idx].title}`);
    setGameSub(LEVELS[idx].sub);
    show('game');
    board.current?.begin(LEVELS[idx]);
    board.current?.refreshStarHUD();
  }

  function goNext() {
    setDialog(null);
    if (currentLevelIdx.current < LEVELS.length - 1) startLevel(currentLevelIdx.current + 1);
    else show('levels');
  }

  /* ---------- 声音开关 ---------- */
  function toggleSound() {
    const m = !Store.getMuted();
    Store.setMuted(m);
    Sound.setMuted(m);
    setMuted(m);
    if (!m) { Sound.unlock(); Sound.rotate(); }
  }

  /* ---------- 键盘 ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen === 'game') {
        if (e.key === 'q' || e.key === 'Q') board.current?.rotateSel(-1);
        else if (e.key === 'e' || e.key === 'E') board.current?.rotateSel(1);
        else if (e.key === 'f' || e.key === 'F') board.current?.flipSel();
        else if (e.key === 'Escape') board.current?.deselect();
      } else if (screen === 'free') {
        if (e.key === 'q' || e.key === 'Q') free.current?.rotate(-1);
        else if (e.key === 'e' || e.key === 'E') free.current?.rotate(1);
        else if (e.key === 'f' || e.key === 'F') free.current?.flip();
        else if (e.key === 'Delete' || e.key === 'Backspace') free.current?.removeSel();
        else if (e.key === 'Escape') free.current?.deselect();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [screen]);

  const tips = coarse
    ? '拖动移动 · 双击纸片旋转 · 底部按钮翻面 · 靠近剪影自动吸附'
    : '拖动移动 · 双击旋转 45° · Q/E 旋转 · F 翻面 · 靠近正确位置会自动吸附';

  return (
    <div className="app">
      <HomeScreen active={screen === 'home'} totalStars={totalStars}
        onChallenge={() => { Sound.unlock(); show('levels'); }}
        onFree={() => { Sound.unlock(); show('free'); free.current?.begin(); }} />
      <LevelsScreen active={screen === 'levels'} totalStars={totalStars}
        onBack={() => show('home')} onSelect={startLevel} />
      <GameScreen active={screen === 'game'} boardHost={boardHost}
        title={gameTitle} sub={gameSub} progress={progress} totalStars={totalStars}
        muted={muted} tips={tips}
        onBack={() => show('levels')} onToggleSound={toggleSound}
        onRotateL={() => board.current?.rotateSel(-1)}
        onRotateR={() => board.current?.rotateSel(1)}
        onFlip={() => board.current?.flipSel()}
        onHint={() => board.current?.showHint()}
        onRestart={() => setDialog('reset')} />
      <FreeScreen active={screen === 'free'} boardHost={freeHost}
        paletteHost={paletteHost} colorsHost={colorsHost}
        count={freeCount} muted={muted}
        onBack={() => show('home')} onToggleSound={toggleSound}
        onRotateL={() => free.current?.rotate(-1)}
        onRotateR={() => free.current?.rotate(1)}
        onFlip={() => free.current?.flip()}
        onDelete={() => free.current?.removeSel()}
        onClear={() => setDialog('clear')}
        onExport={() => free.current?.exportPNG()} />
      <Dialogs dialog={dialog} win={win}
        onNext={goNext}
        onReplay={() => { setDialog(null); board.current?.restart(); }}
        onToLevels={() => { setDialog(null); show('levels'); }}
        onResetYes={() => { setDialog(null); board.current?.restart(); }}
        onResetNo={() => setDialog(null)}
        onClearYes={() => { setDialog(null); free.current?.clearAll(); }}
        onClearNo={() => setDialog(null)} />
      <div id="toast" role="status" className={toastMsg ? 'show' : ''}>{toastMsg}</div>
    </div>
  );
}
