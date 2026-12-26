/** 选关网格 — 由 main.js renderLevelGrid 迁移为 React 渲染 */
import { LEVELS } from '../game/levels';
import { Store } from '../game/storage';
import { polyBBox, toPointsAttr } from '../game/pieces';
import { BackIcon } from './icons';

interface Props {
  active: boolean;
  totalStars: number;
  onBack: () => void;
  onSelect: (idx: number) => void;
}

function thumbViewBox(idx: number) {
  const lv = LEVELS[idx];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  lv.pieces.forEach(([, poly]) => {
    const b = polyBBox(poly);
    minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
  });
  const m = 0.55;
  return `${minX - m} ${minY - m} ${maxX - minX + 2 * m} ${maxY - minY + 2 * m}`;
}

export function LevelsScreen({ active, totalStars, onBack, onSelect }: Props) {
  const prog = Store.getProgress();
  return (
    <section className={'screen' + (active ? ' active' : '')} id="screen-levels" data-screen="levels">
      <header className="topbar">
        <button className="icon-btn btn-back" aria-label="返回首页" onClick={onBack}><BackIcon /></button>
        <div className="tb-title"><b>剪纸图样</b><i>挑一张图样, 把七块纸片拼回原样</i></div>
        <span className="hud gold" id="hudStarsLevels">★ {totalStars}</span>
      </header>
      <div className="levels-scroll">
        <div className="level-grid" id="levelGrid">
          {LEVELS.map((lv, idx) => {
            const unlocked = Store.isUnlocked(idx);
            const stars = prog[lv.id] || 0;
            return (
              <button key={lv.id}
                className={'level-card' + (unlocked ? '' : ' locked')}
                onClick={unlocked ? () => onSelect(idx) : undefined}>
                <svg viewBox={thumbViewBox(idx)} className="level-thumb">
                  {lv.pieces.map(([, poly], j) => (
                    <polygon key={j} points={toPointsAttr(poly)}
                      fill={unlocked ? '#6b5e45' : '#b3a486'}
                      stroke={unlocked ? '#6b5e45' : '#b3a486'}
                      strokeWidth={0.06} strokeLinejoin="round" />
                  ))}
                </svg>
                <span className="level-meta">
                  {unlocked
                    ? <><i className="lv-name">{lv.title}</i><i className="lv-stars">{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</i></>
                    : <><i className="lv-name">第 {idx + 1} 关</i><i className="lv-lock">未解锁</i></>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
