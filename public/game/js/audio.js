/* ============================================================
 * audio.js — Web Audio 合成音效(无外部资源)
 * 纸张滑动 / 旋转咔哒 / 翻面 / 吸附 / 胜利琶音
 * ============================================================ */
'use strict';

const Sound = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /** 白噪声缓冲 */
  function noiseBuffer(c, dur) {
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function playNoise(dur, freq, q, gain, type) {
    const c = ensure(); if (!c || muted) return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur);
    const f = c.createBiquadFilter();
    f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    const t = c.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t); src.stop(t + dur);
  }

  function playTone(freq, dur, gain, type, slideTo) {
    const c = ensure(); if (!c || muted) return;
    const o = c.createOscillator();
    o.type = type || 'sine';
    const t = c.currentTime;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur);
  }

  return {
    setMuted(m) { muted = m; },
    isMuted() { return muted; },
    unlock() { ensure(); },
    /* 触觉反馈(与声音开关联动): navigator.vibrate 支持时轻微震动 */
    tap(pattern) {
      try {
        if (!muted && navigator.vibrate) navigator.vibrate(pattern);
      } catch (e) {}
    },
    /* 拿起纸片: 轻微纸张摩擦 */
    pick()   { playNoise(0.09, 1600, 0.9, 0.10); },
    /* 放下: 更闷的纸声 */
    drop()   { playNoise(0.11, 900, 1.1, 0.09); },
    /* 旋转: 咔哒 */
    rotate() { playTone(720, 0.05, 0.07, 'square'); playNoise(0.04, 2400, 1.2, 0.05); },
    /* 翻面: 唰 */
    flip()   { playNoise(0.14, 1200, 0.6, 0.12, 'highpass'); },
    /* 吸附: 木质轻叩 */
    snap() {
      playTone(300, 0.11, 0.16, 'sine', 150);
      playNoise(0.05, 2000, 1.5, 0.08);
    },
    /* 错误角度: 低沉提示 */
    deny()   { playTone(180, 0.09, 0.08, 'triangle', 140); },
    /* 胜利: 五声音阶琶音 + 纸屑 */
    win() {
      const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      notes.forEach((f, i) => {
        setTimeout(() => playTone(f, 0.28, 0.11, 'triangle'), i * 95);
      });
      setTimeout(() => playNoise(0.5, 2600, 0.4, 0.10, 'highpass'), 240);
    },
  };
})();
