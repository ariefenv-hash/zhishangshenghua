/* ============================================================
 * storage.ts — localStorage 进度与设置（由 storage.js 逐行迁移）
 * ============================================================ */
import { LEVELS } from './levels';
import type { Progress } from './types';

const KEY_PROGRESS = 'paperTangram.progress.v1';
const KEY_MUTED = 'paperTangram.muted.v1';

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch (e) { return fallback; }
}
function writeJSON(key: string, val: unknown) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 存储不可用 */ }
}

export const Store = {
  /** { levelId: bestStars } */
  getProgress(): Progress { return readJSON<Progress>(KEY_PROGRESS, {}); },
  /** 记录星级(保留最好成绩), 返回是否首次通关 */
  saveStars(levelId: string, stars: number): boolean {
    const p = this.getProgress();
    const first = !(levelId in p);
    p[levelId] = Math.max(p[levelId] || 0, stars);
    writeJSON(KEY_PROGRESS, p);
    return first;
  },
  /** 解锁判定: 第 1 关始终开放; 之后需通关前一关 */
  isUnlocked(idx: number): boolean {
    if (idx <= 0) return true;
    const p = this.getProgress();
    const prev = LEVELS[idx - 1];
    return (p[prev.id] || 0) > 0;
  },
  totalStars(): number {
    const p = this.getProgress();
    return Object.values(p).reduce((s, v) => s + v, 0);
  },
  getMuted(): boolean { return readJSON<boolean>(KEY_MUTED, false); },
  setMuted(m: boolean) { writeJSON(KEY_MUTED, !!m); },
};
