/** 二维点 / 多边形 / 拼板类型 —— 与原 JS 引擎逐值一致 */
export type Point = [number, number];
export type Poly = Point[];
export type PieceType = 'LT' | 'MT' | 'ST' | 'SQ' | 'PA';
export interface PieceDef { name: string; poly: Poly; color: string }
export interface PieceState { x: number; y: number; rot: number; flip: boolean }
export interface Level {
  id: string;
  title: string;
  sub: string;
  diff: number;
  pieces: [PieceType, Poly][];
}
export interface GlassRefs {
  grain: string;
  shadow: string;
  shadowLocked: string;
  glow: string;
}
export interface Progress { [levelId: string]: number }
