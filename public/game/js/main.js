/* ============================================================
 * main.js — 界面调度 / 首页动画 / 选关 / 弹窗 / 启动
 * ============================================================ */
'use strict';

(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  /* ---------- 屏幕切换 ---------- */
  let current = 'home';
  function show(name) {
    current = name;
    $$('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
    if (name === 'levels') renderLevelGrid();
    if (name === 'home') renderHomeStars();
    if (name !== 'game') Board.deselect();
    if (name !== 'free') Free.deselect();
  }
  window.showScreen = show;

  /* ---------- 弹窗 ---------- */
  function openDialog(id) { $('#' + id).classList.add('open'); }
  function closeDialog(id) { $('#' + id).classList.remove('open'); }
  window.openDialog = openDialog; window.closeDialog = closeDialog;

  /* ---------- 首页: 总星数 + 猫咪拼装动画 ---------- */
  function renderHomeStars() {
    $('#homeStars').textContent = '★ ' + Store.totalStars();
  }

  function buildHomeCat() {
    const host = $('#homeCat');
    const lv = LEVELS.find(l => l.id === 'cat');
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    lv.pieces.forEach(([, poly]) => {
      const b = polyBBox(poly);
      minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
      maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
    });
    const m = 0.9;
    const svg = svgEl('svg', {
      viewBox: `${minX - m} ${minY - m} ${maxX - minX + 2 * m} ${maxY - minY + 2 * m}`,
      class: 'home-cat-svg',
    }, host);
    const ref = FX.buildDefs(svg, 'hc');
    lv.pieces.forEach(([type, poly], i) => {
      const c = polyCentroid(poly);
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

  /* ---------- 选关网格 ---------- */
  function renderLevelGrid() {
    $('#hudStarsLevels').textContent = '★ ' + Store.totalStars();
    const grid = $('#levelGrid');
    grid.innerHTML = '';
    const prog = Store.getProgress();
    LEVELS.forEach((lv, idx) => {
      const unlocked = Store.isUnlocked(idx);
      const stars = prog[lv.id] || 0;
      const card = document.createElement('button');
      card.className = 'level-card' + (unlocked ? '' : ' locked');
      if (unlocked) {
        card.addEventListener('click', () => startLevel(idx));
      }
      /* 剪影小图 */
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      lv.pieces.forEach(([, poly]) => {
        const b = polyBBox(poly);
        minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
        maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
      });
      const m = 0.55;
      const mini = svgEl('svg', {
        viewBox: `${minX - m} ${minY - m} ${maxX - minX + 2 * m} ${maxY - minY + 2 * m}`,
        class: 'level-thumb',
      });
      lv.pieces.forEach(([, poly]) => {
        svgEl('polygon', {
          points: toPointsAttr(poly),
          fill: unlocked ? '#6b5e45' : '#b3a486',
          stroke: unlocked ? '#6b5e45' : '#b3a486',
          'stroke-width': 0.06, 'stroke-linejoin': 'round',
        }, mini);
      });
      card.appendChild(mini);

      const meta = document.createElement('span');
      meta.className = 'level-meta';
      meta.innerHTML = unlocked
        ? `<i class="lv-name">${lv.title}</i><i class="lv-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</i>`
        : `<i class="lv-name">第 ${idx + 1} 关</i><i class="lv-lock">未解锁</i>`;
      card.appendChild(meta);
      grid.appendChild(card);
    });
  }

  let currentLevelIdx = 0;

  function startLevel(idx) {
    Sound.unlock();
    currentLevelIdx = idx;
    show('game');
    Board.begin(LEVELS[idx]);
    Board.refreshStarHUD();
    $('#gameTitle').textContent = `第 ${idx + 1} 关 · ${LEVELS[idx].title}`;
    $('#gameSub').textContent = LEVELS[idx].sub;
  }
  window.startLevel = startLevel;

  /* ---------- 下一关 ---------- */
  function goNext() {
    closeDialog('dialogWin');
    if (currentLevelIdx < LEVELS.length - 1) startLevel(currentLevelIdx + 1);
    else show('levels');
  }

  /* ---------- 声音开关 ---------- */
  function syncSoundBtns() {
    const muted = Store.getMuted();
    Sound.setMuted(muted);
    $$('.btn-sound').forEach(b => b.classList.toggle('muted', muted));
  }
  function toggleSound() {
    const m = !Store.getMuted();
    Store.setMuted(m);
    syncSoundBtns();
    if (!m) { Sound.unlock(); Sound.rotate(); }
  }

  /* ---------- 键盘 ---------- */
  document.addEventListener('keydown', e => {
    if (current === 'game') {
      if (e.key === 'q' || e.key === 'Q') Board.rotateSel(-1);
      else if (e.key === 'e' || e.key === 'E') Board.rotateSel(1);
      else if (e.key === 'f' || e.key === 'F') Board.flipSel();
      else if (e.key === 'Escape') Board.deselect();
    } else if (current === 'free') {
      if (e.key === 'q' || e.key === 'Q') Free.rotate(-1);
      else if (e.key === 'e' || e.key === 'E') Free.rotate(1);
      else if (e.key === 'f' || e.key === 'F') Free.flip();
      else if (e.key === 'Delete' || e.key === 'Backspace') Free.removeSel();
      else if (e.key === 'Escape') Free.deselect();
    }
  });

  /* ---------- 绑定 UI ---------- */
  function bindUI() {
    $('#btnFree').addEventListener('click', () => { Sound.unlock(); show('free'); Free.begin(); });
    $('#btnChallenge').addEventListener('click', () => { Sound.unlock(); show('levels'); });
    $$('.btn-back').forEach(b => b.addEventListener('click', () => show('home')));
    $('#btnBackLevels').addEventListener('click', () => show('levels'));

    $('#btnRotL').addEventListener('click', () => Board.rotateSel(-1));
    $('#btnRotR').addEventListener('click', () => Board.rotateSel(1));
    $('#btnFlip').addEventListener('click', () => Board.flipSel());
    $('#btnHint').addEventListener('click', () => Board.showHint());
    $('#btnRestart').addEventListener('click', () => openDialog('dialogReset'));
    $('#btnFreeRotL').addEventListener('click', () => Free.rotate(-1));
    $('#btnFreeRotR').addEventListener('click', () => Free.rotate(1));
    $('#btnFreeFlip').addEventListener('click', () => Free.flip());
    $('#btnFreeDelete').addEventListener('click', () => Free.removeSel());
    $('#btnFreeClear').addEventListener('click', () => openDialog('dialogClear'));
    $('#btnFreeExport').addEventListener('click', () => Free.exportPNG());

    $$('.btn-sound').forEach(b => b.addEventListener('click', toggleSound));

    $('#btnResetYes').addEventListener('click', () => { closeDialog('dialogReset'); Board.restart(); });
    $('#btnResetNo').addEventListener('click', () => closeDialog('dialogReset'));
    $('#btnClearYes').addEventListener('click', () => { closeDialog('dialogClear'); Free.clearAll(); });
    $('#btnClearNo').addEventListener('click', () => closeDialog('dialogClear'));
    $('#btnNext').addEventListener('click', goNext);
    $('#btnReplay').addEventListener('click', () => { closeDialog('dialogWin'); Board.restart(); });
    $('#btnToLevels').addEventListener('click', () => { closeDialog('dialogWin'); show('levels'); });

    /* 首次触摸解锁音频 */
    document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
  }

  /* ---------- 启动 ---------- */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
    if (!secure) return;
    addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
    });
  }

  function adaptTips() {
    const tip = document.querySelector('.key-tips');
    if (!tip) return;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (coarse) {
      tip.textContent = '拖动移动 · 双击纸片旋转 · 底部按钮翻面 · 靠近剪影自动吸附';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    syncSoundBtns();
    buildHomeCat();
    bindUI();
    adaptTips();
    registerSW();
    show('home');
  });

  /* 从后台切回时恢复音频上下文(iOS 会挂起) */
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) Sound.unlock();
  });
})();
