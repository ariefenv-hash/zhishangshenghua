/** 三个弹窗 — 由 main.js openDialog / closeDialog 迁移为 React 状态 */
export type DialogId = 'win' | 'reset' | 'clear' | null;
export interface WinInfo { stars: number; first: boolean; title: string; hasNext: boolean }

interface Props {
  dialog: DialogId;
  win: WinInfo | null;
  onNext: () => void;
  onReplay: () => void;
  onToLevels: () => void;
  onResetYes: () => void;
  onResetNo: () => void;
  onClearYes: () => void;
  onClearNo: () => void;
}

export function Dialogs(p: Props) {
  const win = p.win;
  return (
    <>
      <div className={'dialog-mask' + (p.dialog === 'win' ? ' open' : '')} id="dialogWin">
        <div className="dialog-paper paper-card">
          <span className="tape" />
          <h3>拼好啦</h3>
          <div className="win-stars" id="winStars">
            {[1, 2, 3].map(i => (
              <span key={i} className={'star big' + (win && win.stars >= i ? ' on' : '')}>★</span>
            ))}
          </div>
          <p id="winText">{win ? (win.first ? `「${win.title}」完成！这是你第一次拼出它` : `「${win.title}」完成！本局 ${win.stars} 颗星`) : '完成!'}</p>
          <div className="dialog-actions">
            <button className="paper-btn primary ghost" id="btnNext" style={{ display: win && !win.hasNext ? 'none' : undefined }} onClick={p.onNext}>下一关</button>
            <button className="paper-btn ghost" id="btnReplay" onClick={p.onReplay}>再玩一次</button>
            <button className="paper-btn ghost" id="btnToLevels" onClick={p.onToLevels}>回图样页</button>
          </div>
        </div>
      </div>
      <div className={'dialog-mask' + (p.dialog === 'reset' ? ' open' : '')} id="dialogReset">
        <div className="dialog-paper paper-card">
          <span className="tape red" />
          <h3>重新开始?</h3>
          <p>这一关的进度会被打乱重来</p>
          <div className="dialog-actions">
            <button className="paper-btn primary ghost" id="btnResetYes" onClick={p.onResetYes}>重新开始</button>
            <button className="paper-btn ghost" id="btnResetNo" onClick={p.onResetNo}>先不了</button>
          </div>
        </div>
      </div>
      <div className={'dialog-mask' + (p.dialog === 'clear' ? ' open' : '')} id="dialogClear">
        <div className="dialog-paper paper-card">
          <span className="tape red" />
          <h3>清空画布?</h3>
          <p>所有纸片都会被收走, 无法撤销</p>
          <div className="dialog-actions">
            <button className="paper-btn primary ghost" id="btnClearYes" onClick={p.onClearYes}>清空</button>
            <button className="paper-btn ghost" id="btnClearNo" onClick={p.onClearNo}>先不了</button>
          </div>
        </div>
      </div>
    </>
  );
}
