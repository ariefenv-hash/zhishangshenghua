/* ============================================================
 * pieces.ts — 七巧板拼板定义与几何工具（由 pieces.js 逐行迁移）
 * 坐标体系: 以标准七巧板正方形边长 4 为基准, 全部顶点落在整数网格
 * ============================================================ */
import type { Point, Poly, PieceType, PieceDef, PieceState } from './types';

/** 拼板类型定义(未居中的原始多边形) */
export const PIECE_RAW: Record<PieceType, PieceDef> = {
  LT: { name: '大三角', poly: [[0, 0], [4, 0], [2, 2]],  color: '#c26847' },
  MT: { name: '中三角', poly: [[0, 0], [2, 0], [0, 2]],  color: '#8ca06b' },
  ST: { name: '小三角', poly: [[0, 0], [2, 0], [1, 1]],  color: '#d3a44a' },
  SQ: { name: '正方',   poly: [[0, 0], [1, 1], [2, 0], [1, -1]], color: '#7fa39e' },
  PA: { name: '平行四边', poly: [[0, 0], [2, 0], [3, 1], [1, 1]], color: '#a87d95' },
};

/** 面积质心 */
export function polyCentroid(poly: Poly): Point {
  let a = 0, cx = 0, cy = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % n];
    const c = x1 * y2 - x2 * y1;
    a += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c;
  }
  a /= 2;
  return [cx / (6 * a), cy / (6 * a)];
}

/** 居中后的拼板多边形(质心平移到原点, 旋转围绕质心) */
export const PIECE_CENTERED = {} as Record<PieceType, Poly>;
for (const [type, def] of Object.entries(PIECE_RAW) as [PieceType, PieceDef][]) {
  const c = polyCentroid(def.poly);
  PIECE_CENTERED[type] = def.poly.map(p => [p[0] - c[0], p[1] - c[1]]);
}

/**
 * 计算拼板当前状态的绝对顶点
 * state: { x, y, rot(0-7, 每 45°), flip(bool) }
 */
export function piecePoints(type: PieceType, state: PieceState): Poly {
  const base = PIECE_CENTERED[type];
  const rad = state.rot * Math.PI / 4;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const pts: Poly = [];
  for (const [px, py0] of base) {
    const py = py0;
    const mx = state.flip ? -px : px;
    pts.push([
      +(state.x + mx * cos - py * sin).toFixed(4),
      +(state.y + mx * sin + py * cos).toFixed(4)
    ]);
  }
  return pts;
}

/** 点是否在多边形内(ray casting) */
export function pointInPoly(pt: Point, poly: Poly): boolean {
  const [x, y] = pt;
  let inside = false;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % n];
    if ((y1 > y) !== (y2 > y)) {
      const xin = x1 + (y - y1) * (x2 - x1) / (y2 - y1);
      if (x < xin) inside = !inside;
    }
  }
  return inside;
}

/** 多边形包围盒 */
export function polyBBox(poly: Poly) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * 两个多边形的 IoU(网格采样近似)
 * 仅在相交包围盒内采样, 足够精确且快速
 */
export function polyIoU(A: Poly, B: Poly, step = 0.07): number {
  const ba = polyBBox(A), bb = polyBBox(B);
  const minX = Math.max(ba.minX, bb.minX), maxX = Math.min(ba.maxX, bb.maxX);
  const minY = Math.max(ba.minY, bb.minY), maxY = Math.min(ba.maxY, bb.maxY);
  if (minX >= maxX || minY >= maxY) return 0;
  let aOnly = 0, bOnly = 0, both = 0;
  for (let x = minX + step / 2; x < maxX; x += step) {
    for (let y = minY + step / 2; y < maxY; y += step) {
      const pt: Point = [x, y];
      const inA = pointInPoly(pt, A), inB = pointInPoly(pt, B);
      if (inA && inB) both++;
      else if (inA) aOnly++;
      else if (inB) bOnly++;
    }
  }
  const union = aOnly + bOnly + both;
  return union ? both / union : 0;
}

export interface BestTransform { rot: number; flip: boolean; iou: number; cx: number; cy: number }

/** 在 16 种(旋转×翻转)变换里找与目标多边形最贴合的一组 */
export function bestTransform(type: PieceType, targetPoly: Poly): BestTransform {
  const c = polyCentroid(targetPoly);
  let best: BestTransform = { rot: 0, flip: false, iou: 0, cx: c[0], cy: c[1] };
  for (let rot = 0; rot < 8; rot++) {
    for (let flip = 0; flip < 2; flip++) {
      const pts = piecePoints(type, { x: c[0], y: c[1], rot, flip: !!flip });
      const iou = polyIoU(pts, targetPoly, 0.06);
      if (iou > best.iou) best = { rot, flip: !!flip, iou, cx: c[0], cy: c[1] };
    }
  }
  return best;
}

/** SVG transform 字符串 */
export function pieceTransformAttr(state: PieceState): string {
  return `translate(${state.x.toFixed(3)} ${state.y.toFixed(3)}) rotate(${state.rot * 45})` +
         (state.flip ? ' scale(-1,1)' : '');
}

/** 序列化多边形为 points 属性 */
export function toPointsAttr(poly: Poly): string {
  return poly.map(p => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(' ');
}

/** SVG 命名空间创建元素 */
export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K, attrs?: Record<string, string | number | null> | null, parent?: Element | null
): SVGElementTagNameMap[K] {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) el.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(el);
  return el;
}

/** 客户端坐标 -> SVG 用户坐标 */
export function clientToSvg(svg: SVGSVGElement, clientX: number, clientY: number): Point {
  const ctm = svg.getScreenCTM();
  if (!ctm) return [0, 0];
  const inv = ctm.inverse();
  const pt = new DOMPoint(clientX, clientY).matrixTransform(inv);
  return [pt.x, pt.y];
}
