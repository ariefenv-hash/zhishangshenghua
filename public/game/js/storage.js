/* ============================================================
 * storage.js — localStorage 进度与设置
 * ============================================================ */
'use strict';

const Store = (() => {
  const KEY_PROGRESS = 'paperTangram.progress.v1';
  const KEY_MUTED = 'paperTangram.muted.v1';

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  return {
    /** { levelId: bestStars } */
    getProgress() { return readJSON(KEY_PROGRESS, {}); },
    /** 记录星级(保留最好成绩), 返回是否首次通关 */
    saveStars(levelId, stars) {
      const p = this.getProgress();
      const first = !(levelId in p);
      p[levelId] = Math.max(p[levelId] || 0, stars);
      writeJSON(KEY_PROGRESS, p);
      return first;
    },
    /** 解锁判定: 第 1 关始终开放; 之后需通关前一关 */
    isUnlocked(idx) {
      if (idx <= 0) return true;
      const p = this.getProgress();
      const prev = LEVELS[idx - 1];
      return (p[prev.id] || 0) > 0;
    },
    totalStars() {
      const p = this.getProgress();
      return Object.values(p).reduce((s, v) => s + v, 0);
    },
    getMuted() { return readJSON(KEY_MUTED, false); },
    setMuted(m) { writeJSON(KEY_MUTED, !!m); },
  };
})();
