/* ============================================================
 * fx.ts — 视觉特效与共享 SVG 视觉构件（由 fx.js 逐行迁移）
 * 彩纸屑 / 纸张纹理 defs / 拼板 DOM 构建
 * ============================================================ */
import { svgEl, toPointsAttr, PIECE_CENTERED } from './pieces';
import type { PieceType, GlassRefs } from './types';

function createFX() {
  /* ============================================================
   * fx.js — 视觉特效与共享 SVG 视觉构件
   * 彩纸屑 / 纸张纹理 defs / 拼板 DOM 构建
   * ============================================================ */

    const PAPER_SCRAP_COLORS = ['#c26847', '#d3a44a', '#8ca06b', '#7fa39e', '#a87d95', '#b5543b', '#e8dcc0'];

    /* 预渲染纸纹平铺(替代 feTurbulence 实时滤镜, 消除 Safari/低端机渲染开销)
       与原 SVG 噪声同视觉: 棕色斑点, 峰值 alpha 0.35 */
    const GRAIN_DATA_URI = 'data:image/png;base64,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';

    const REDUCED_MOTION = () =>
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /** 全屏彩纸屑(小纸片飘落) — 数量按视口面积自适应, 尊重减少动态偏好 */
    function confetti(count?: number) {
      if (REDUCED_MOTION()) return;
      if (!count) {
        const area = (window.innerWidth || 800) * (window.innerHeight || 600);
        count = Math.round(Math.min(90, Math.max(36, area / 14000)));
      }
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
    function buildDefs(svg: SVGSVGElement, ns = 'p'): GlassRefs {
      const id = (k: string) => ns + k;
      const url = (k: string) => `url(#${ns + k})`;
      const defs = svgEl('defs', null, svg);
      /* 细颗粒纸纹(预渲染 PNG 平铺, 免实时滤镜求值) */
      const pattern = svgEl('pattern', {
        id: id('grain'), width: 120, height: 120, patternUnits: 'userSpaceOnUse',
      }, defs);
      const img = svgEl('image', {
        width: 120, height: 120, preserveAspectRatio: 'none',
      }, pattern);
      img.setAttribute('href', GRAIN_DATA_URI);
      /* Safari 兼容: 同步写入 xlink:href */
      img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', GRAIN_DATA_URI);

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
    function shade(hex: string, k: number): string {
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
    function createPieceGroup(type: PieceType, color: string, ref: GlassRefs | null) {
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
}

export const FX = createFX();
