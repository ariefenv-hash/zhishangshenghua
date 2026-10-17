/* ============================================================
 * fx.js — 视觉特效与共享 SVG 视觉构件
 * 彩纸屑 / 纸张纹理 defs / 拼板 DOM 构建
 * ============================================================ */
'use strict';

const FX = (() => {
  const PAPER_SCRAP_COLORS = ['#c26847', '#d3a44a', '#8ca06b', '#7fa39e', '#a87d95', '#b5543b', '#e8dcc0'];

  /** 全屏彩纸屑(小纸片飘落) */
  function confetti(count) {
    count = count || 70;
    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    document.body.appendChild(layer);
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span');
      const size = 6 + Math.random() * 9;
      s.style.cssText =
        `left:${Math.random() * 100}vw;` +
        `width:${size.toFixed(1)}px;height:${(size * (0.5 + Math.random())).toFixed(1)}px;` +
        `background:${PAPER_SCRAP_COLORS[(Math.random() * PAPER_SCRAP_COLORS.length) | 0]};` +
        `animation-duration:${(2.2 + Math.random() * 2.2).toFixed(2)}s;` +
        `animation-delay:${(Math.random() * 0.7).toFixed(2)}s;` +
        `--spin:${((Math.random() * 720 - 360) | 0)}deg;` +
        `--drift:${((Math.random() * 160 - 80) | 0)}px;`;
      layer.appendChild(s);
    }
    setTimeout(() => layer.remove(), 5600);
  }

  /**
   * 构建 SVG 公共 defs: 纸纹 pattern / 阴影滤镜
   * ns: 命名空间前缀(同一页面多个 SVG 必须各自唯一, 否则跨 SVG 引用失效导致不渲染)
   * 返回引用对象 { grain, shadow, shadowLocked, glow }
   */
  function buildDefs(svg, ns) {
    ns = ns || 'p';
    const id = k => ns + k;
    const url = k => `url(#${ns + k})`;
    const defs = svgEl('defs', null, svg);
    /* 细颗粒纸纹(内联噪声) */
    const pattern = svgEl('pattern', {
      id: id('grain'), width: 120, height: 120, patternUnits: 'userSpaceOnUse',
    }, defs);
    const filt = svgEl('filter', { id: id('grainF'), x: 0, y: 0, width: '100%', height: '100%' }, pattern);
    svgEl('feTurbulence', {
      type: 'fractalNoise', baseFrequency: '0.9', numOctaves: '2',
      result: 'n', stitchTiles: 'stitch',
    }, filt);
    svgEl('feColorMatrix', { in: 'n', type: 'matrix', values: '0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0 0.15  0 0 0 0.35 0' }, filt);
    svgEl('rect', { width: 120, height: 120, filter: url('grainF') }, pattern);

    /* 拼板阴影 */
    const f1 = svgEl('filter', { id: id('pieceShadow'), x: '-20%', y: '-20%', width: '150%', height: '160%' }, defs);
    svgEl('feDropShadow', { dx: '0.09', dy: '0.13', stdDeviation: '0.075', 'flood-color': '#6b5636', 'flood-opacity': '0.38' }, f1);
    /* 已吸附: 更浅更近的阴影 */
    const f2 = svgEl('filter', { id: id('pieceShadowLocked'), x: '-20%', y: '-20%', width: '150%', height: '160%' }, defs);
    svgEl('feDropShadow', { dx: '0.02', dy: '0.03', stdDeviation: '0.03', 'flood-color': '#6b5636', 'flood-opacity': '0.22' }, f2);
    /* 选中描边光晕 */
    const f3 = svgEl('filter', { id: id('selGlow'), x: '-30%', y: '-30%', width: '170%', height: '170%' }, defs);
    svgEl('feDropShadow', { dx: '0', dy: '0.1', stdDeviation: '0.14', 'flood-color': '#b5543b', 'flood-opacity': '0.55' }, f3);

    return { grain: url('grain'), shadow: url('pieceShadow'), shadowLocked: url('pieceShadowLocked'), glow: url('selGlow') };
  }

  /** 深色描边(比填充色深) */
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.round(r * k); g = Math.round(g * k); b = Math.round(b * k);
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
  }

  /**
   * 创建一个拼板 <g>: 主多边形 + 纸纹覆盖层
   * ref: buildDefs 返回的引用对象
   * 返回 { g, main, grain }
   */
  function createPieceGroup(type, color, ref) {
    const g = svgEl('g', { class: 'piece' });
    const pts = toPointsAttr(PIECE_CENTERED[type]);
    const main = svgEl('polygon', {
      points: pts, fill: color,
      stroke: shade(color, 0.72), 'stroke-width': '0.045',
      'stroke-linejoin': 'round', filter: ref ? ref.shadow : '',
    }, g);
    const grain = svgEl('polygon', {
      points: pts, fill: ref ? ref.grain : 'none', 'pointer-events': 'none', opacity: '0.5',
    }, g);
    return { g, main, grain };
  }

  return { confetti, buildDefs, createPieceGroup, shade };
})();
