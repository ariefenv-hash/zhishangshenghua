/* ============================================================
 * homeCat.ts — 首页猫咪拼装动画（由 main.js buildHomeCat 逐行迁移）
 * React 提供 SVG 宿主, 本模块负责 SVG 内部构件, 与 FX.buildDefs 同源
 * ============================================================ */
import { LEVELS } from './levels';
import { polyBBox, bestTransform, svgEl, PIECE_RAW } from './pieces';
import { FX } from './fx';

export function buildHomeCat(svg: SVGSVGElement): void {
  const lv = LEVELS.find(l => l.id === 'cat');
  if (!lv) return;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  lv.pieces.forEach(([, poly]) => {
    const b = polyBBox(poly);
    minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
  });
  const m = 0.9;
  svg.setAttribute('viewBox', `${minX - m} ${minY - m} ${maxX - minX + 2 * m} ${maxY - minY + 2 * m}`);
  svg.setAttribute('class', 'home-cat-svg');
  const ref = FX.buildDefs(svg, 'hc');
  lv.pieces.forEach(([type, poly], i) => {
    const best = bestTransform(type, poly);
    const wrap = svgEl('g', { class: 'fly-piece' }, svg);
    const { g } = FX.createPieceGroup(type, PIECE_RAW[type].color, ref);
    wrap.appendChild(g);
    g.setAttribute('transform',
      `translate(${best.cx} ${best.cy}) rotate(${best.rot * 45})${best.flip ? ' scale(-1,1)' : ''}`);
    wrap.style.setProperty('--fx', (Math.random() * 10 - 5).toFixed(1) + 'px');
    wrap.style.setProperty('--fy', (Math.random() * 8 - 4).toFixed(1) + 'px');
    wrap.style.setProperty('--fr', ((Math.random() * 240 - 120) | 0) + 'deg');
    wrap.style.animationDelay = (0.15 + i * 0.13) + 's';
  });
}
