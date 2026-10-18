/* ============================================================
 * board.js — 挑战模式游戏引擎
 * 拖拽 / 45° 旋转 / 翻面 / 吸附锁定 / IoU 判定 / 提示 / 胜利
 * ============================================================ */
'use strict';

const Board = (() => {
  /* ---- 运行时状态 ---- */
  let svg, gSil, gTargets, gTray, gPieces;
  let ref = null;             // SVG defs 引用(带命名空间)
  let level = null;
  let pieces = [];            // { type, x,y,rot,flip, locked, wrap, main, sel }
  let targetMap = {};         // type -> 目标多边形
  let selected = null;
  let drag = null;            // { piece, dx, dy, moved }
  let vb = { x: 0, y: 0, w: 10, h: 10 };
  let hintsUsed = 0;
  let hintTimer = null;
  let finished = false;
  let active = false;

  const $ = s => document.querySelector(s);
  const MARGIN = 1.25;
  const TRAY_H = 4.6;

  /* ---------- 构建棋盘 ---------- */
  function begin(lv) {
    level = lv;
    hintsUsed = 0;
    finished = false;
    selected = null;
    drag = null;
    active = true;

    const host = $('#boardHost');
    host.innerHTML = '';
    svg = svgEl('svg', { preserveAspectRatio: 'xMidYMid meet', class: 'board-svg' }, host);
    ref = FX.buildDefs(svg, 'bd');

    /* 计算包围盒与 viewBox */
    const polys = lv.pieces.map(p => p[1]);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const poly of polys) {
      const b = polyBBox(poly);
      minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
      maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
    }
    const trayGap = 0.9;
    /* 窄关卡也保证托盘放得下大拼板: viewBox 最小宽度 */
    const vbW = Math.max((maxX - minX) + MARGIN * 2, 12.6);
    const figCx = (minX + maxX) / 2;
    vb = {
      x: +(figCx - vbW / 2).toFixed(3),
      y: minY - MARGIN,
      w: +vbW.toFixed(3),
      h: (maxY - minY) + MARGIN * 2 + trayGap + TRAY_H,
    };
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);

    /* 底纸 */
    svgEl('rect', {
      x: vb.x, y: vb.y, width: vb.w, height: vb.h,
      class: 'board-paper', rx: 0.35,
    }, svg);

    gSil = svgEl('g', { class: 'silhouette' }, svg);
    gTargets = svgEl('g', { class: 'targets hidden' }, svg);
    gTray = svgEl('g', { class: 'tray' }, svg);
    gPieces = svgEl('g', { class: 'pieces' }, svg);

    /* 剪影: 目标多边形连成深色纸影 */
    for (const poly of polys) {
      svgEl('polygon', {
        points: toPointsAttr(poly),
        fill: '#63573f', stroke: '#63573f', 'stroke-width': '0.06',
        'stroke-linejoin': 'round', opacity: 0.92,
      }, gSil);
    }
    /* 剪影纸纹 */
    for (const poly of polys) {
      svgEl('polygon', {
        points: toPointsAttr(poly), fill: ref.grain,
        'pointer-events': 'none', opacity: 0.35,
      }, gSil);
    }

    /* 提示虚线层(每块拼板的独立轮廓) + 多目标表(同类型可有多块) */
    targetMap = {};
    lv.pieces.forEach(([type, poly], i) => {
      (targetMap[type] = targetMap[type] || []).push({ poly, used: false });
      svgEl('polygon', {
        points: toPointsAttr(poly),
        fill: 'none', stroke: PIECE_RAW[type].color,
        'stroke-width': '0.07', 'stroke-dasharray': '0.28 0.2',
        'stroke-linejoin': 'round', class: `hint-outline hint-${i}`,
        opacity: 0,
      }, gTargets);
    });

    /* 托盘虚线 */
    const trayTop = maxY + MARGIN + trayGap - 0.45;
    svgEl('line', {
      x1: vb.x + 0.5, y1: trayTop, x2: vb.x + vb.w - 0.5, y2: trayTop,
      stroke: '#a08d6a', 'stroke-width': '0.045', 'stroke-dasharray': '0.42 0.3',
      opacity: 0.75,
    }, gTray);

    buildPieces(maxY + MARGIN + trayGap, vb);
    bindEvents();
    updateHUD();
    setHintVisible(false);
  }

  /* ---------- 生成拼板并散落在托盘 ---------- */
  function buildPieces(trayY0, vbRect) {
    pieces = [];
    const n = level.pieces.length;
    const innerW = vbRect.w - 1.6;
    let cols = n, rows = 1;
    if (innerW / n < 2.5) { cols = Math.ceil(n / 2); rows = 2; }
    const slotW = innerW / cols;
    const cy0 = trayY0 + TRAY_H * (rows === 1 ? 0.52 : 0.32);
    const cy1 = trayY0 + TRAY_H * 0.72;

    level.pieces.forEach(([type, poly], i) => {
      const row = rows === 1 ? 0 : (i < cols ? 0 : 1);
      const col = i % cols;
      const cx = vbRect.x + 0.8 + slotW * (col + 0.5) + (Math.random() - 0.5) * Math.min(0.7, slotW * 0.25);
      const cy = (row === 0 ? cy0 : cy1) + (Math.random() - 0.5) * 0.5;
      const st = { x: +cx.toFixed(3), y: +cy.toFixed(3), rot: 0, flip: false };

      const wrap = svgEl('g', { class: 'piece-wrap' }, gPieces);
      const { g, main } = FX.createPieceGroup(type, PIECE_RAW[type].color, ref);
      wrap.appendChild(g);
      g.setAttribute('transform', pieceTransformAttr(st));
      wrap.style.animationDelay = (i * 0.06) + 's';

      const rec = { type, ...st, locked: false, wrap, main, sel: null };
      pieces.push(rec);
      main.addEventListener('pointerdown', ev => onPieceDown(ev, rec));
    });
  }

  /* ---------- 交互(拖拽: rAF 合帧 + 缓存逆矩阵; 双击轻点旋转) ---------- */
  let dragRaf = 0;         // 待写入 DOM 的拖拽帧
  let lastTap = { t: 0, piece: null, x: 0, y: 0 };

  function onPieceDown(ev, rec) {
    if (!active) return;
    ev.preventDefault();
    Sound.unlock();
    if (rec.locked) {
      rec.wrap.classList.remove('wiggle');
      void rec.wrap.getBoundingClientRect();
      rec.wrap.classList.add('wiggle');
      Sound.deny();
      return;
    }
    select(rec);

    const ctm = svg.getScreenCTM();
    const ctmInv = ctm ? ctm.inverse() : null;
    let sx, sy;
    if (ctmInv) {
      const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctmInv);
      sx = pt.x; sy = pt.y;
    } else {
      [sx, sy] = clientToSvg(svg, ev.clientX, ev.clientY);
    }
    drag = {
      piece: rec, id: ev.pointerId,
      dx: sx - rec.x, dy: sy - rec.y,   // 指针与纸片质心的偏移(保持不跳变)
      ctmInv, px: ev.clientX, py: ev.clientY,
      moved: false, downT: performance.now(),
    };
    Sound.pick();
    Sound.tap(6);
    gPieces.appendChild(rec.wrap); // 置顶
    svg.classList.add('dragging'); // 拖拽中: 整板换轻量投影
    try { ev.target.setPointerCapture(ev.pointerId); } catch (e) {}
  }

  function applyDragPosition() {
    const d = drag;
    if (!d) return;
    const p = d.piece;
    let sx = 0, sy = 0;
    if (d.ctmInv) {
      const pt = new DOMPoint(d.px, d.py).matrixTransform(d.ctmInv);
      sx = pt.x; sy = pt.y;
    } else {
      [sx, sy] = clientToSvg(svg, d.px, d.py);
    }
    p.x = clamp(sx - d.dx, vb.x + 0.4, vb.x + vb.w - 0.4);
    p.y = clamp(sy - d.dy, vb.y + 0.4, vb.y + vb.h - 0.4);
    p.main.parentElement.setAttribute('transform', pieceTransformAttr(p));
  }

  function onPointerMove(ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    drag.px = ev.clientX; drag.py = ev.clientY;
    drag.moved = true;
    if (!dragRaf) dragRaf = requestAnimationFrame(flushDragFrame);
  }

  function flushDragFrame() {
    dragRaf = 0;
    if (drag) applyDragPosition();
  }

  function onPointerUp(ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    const p = drag.piece;
    if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }
    /* 轻点(无移动且时长短)双击检测: 第二次轻点 → 顺时针旋转 45° */
    const isTap = !drag.moved && (performance.now() - drag.downT) < 300;
    applyDragPosition();       // 合成事件/快速松手: 用最后一次 move 位置落定后再判定吸附
    drag = null;
    svg.classList.remove('dragging');
    if (isTap) {
      const now = performance.now();
      const near = Math.hypot(ev.clientX - lastTap.x, ev.clientY - lastTap.y) < 26;
      if (lastTap.piece === p && now - lastTap.t < 400 && near) {
        p.rot = (p.rot + 1) % 8;
        p.main.parentElement.setAttribute('transform', pieceTransformAttr(p));
        Sound.rotate();
        Sound.tap(6);
        lastTap = { t: 0, piece: null, x: 0, y: 0 };
      } else {
        lastTap = { t: now, piece: p, x: ev.clientX, y: ev.clientY };
      }
    } else {
      lastTap = { t: 0, piece: null, x: 0, y: 0 };   // 拖拽打断连击
    }
    Sound.drop();
    trySnap(p);
  }

  function bindEvents() {
    svg.addEventListener('pointermove', onPointerMove, { passive: true });
    svg.addEventListener('pointerup', onPointerUp);
    svg.addEventListener('pointercancel', onPointerUp);
    svg.addEventListener('contextmenu', e => e.preventDefault());
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- 选中 ---------- */
  function select(rec) {
    if (selected === rec) return;
    deselect();
    selected = rec;
    rec.sel = svgEl('polygon', {
      points: toPointsAttr(PIECE_CENTERED[rec.type]),
      fill: 'none', stroke: '#b5543b', 'stroke-width': '0.075',
      'stroke-dasharray': '0.26 0.18', 'pointer-events': 'none',
      class: 'sel-outline',
    }, rec.main.parentElement);
    rec.main.parentElement.setAttribute('filter', ref.glow);
    rec.wrap.classList.add('lifted');
  }

  function deselect() {
    if (!selected) return;
    if (selected.sel) selected.sel.remove();
    selected.main.parentElement.removeAttribute('filter');
    selected.wrap.classList.remove('lifted');
    selected = null;
  }

  /* ---------- 吸附与判定(支持同类型多目标) ---------- */
  function trySnap(p) {
    const list = targetMap[p.type] || [];
    let bestIdx = -1, bestIou = 0, nearAny = false;
    list.forEach((t, idx) => {
      if (t.used) return;
      const c = polyCentroid(t.poly);
      const d = Math.hypot(p.x - c[0], p.y - c[1]);
      if (d > 0.68) return;
      nearAny = true;
      const iou = polyIoU(piecePoints(p.type, p), t.poly, 0.08);
      if (iou > bestIou) { bestIou = iou; bestIdx = idx; }
    });
    if (nearAny && bestIou > 0.78) {
      const t = list[bestIdx];
      const best = bestTransform(p.type, t.poly);
      if (best.iou > 0.93) {
        t.used = true;
        p.x = best.cx; p.y = best.cy; p.rot = best.rot; p.flip = best.flip;
        p.locked = true;
        p.main.parentElement.setAttribute('transform', pieceTransformAttr(p));
        p.main.parentElement.setAttribute('filter', ref.shadowLocked);
        if (p === selected) deselect();
        p.wrap.classList.add('settled');
        p.main.setAttribute('pointer-events', 'none');
        Sound.snap();
        Sound.tap(14);
        updateHUD();
        if (pieces.every(q => q.locked)) onWin();
        return;
      }
    }
    if (nearAny) {
      /* 位置对了但角度/翻面不对 */
      p.wrap.classList.remove('shake');
      void p.wrap.getBoundingClientRect();
      p.wrap.classList.add('shake');
      Sound.deny();
      Sound.tap(28);
    }
  }

  /* ---------- 操作按钮 ---------- */
  function rotateSel(dir) {
    if (!active) return;
    if (!selected) { toast('先点选一块纸片'); return; }
    selected.rot = (selected.rot + (dir > 0 ? 1 : 7)) % 8;
    selected.main.parentElement.setAttribute('transform', pieceTransformAttr(selected));
    Sound.rotate();
    Sound.tap(6);
  }

  function flipSel() {
    if (!active) return;
    if (!selected) { toast('先点选一块纸片'); return; }
    selected.flip = !selected.flip;
    selected.main.parentElement.setAttribute('transform', pieceTransformAttr(selected));
    Sound.flip();
  }

  function showHint() {
    if (!active || finished) return;
    hintsUsed++;
    gTargets.classList.remove('hidden');
    setHintVisible(true);
    Sound.flip();
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => setHintVisible(false), 4200);
  }

  function setHintVisible(show) {
    [...gTargets.children].forEach((el, i) => {
      el.style.transition = 'opacity .5s';
      el.style.transitionDelay = (show ? i * 0.07 : 0) + 's';
      el.style.opacity = show ? 0.85 : 0;
    });
    if (!show) gTargets.classList.add('hidden');
  }

  function restart() {
    if (level) begin(level);
  }

  /* ---------- 胜利 ---------- */
  function onWin() {
    finished = true;
    active = false;
    deselect();
    const stars = Math.max(1, 3 - hintsUsed);
    Sound.win();
    Sound.tap([18, 50, 18, 50, 40]);
    setTimeout(() => FX.confetti(), 250);
    setTimeout(() => {
      const first = Store.saveStars(level.id, stars);
      showWinDialog(stars, first);
      refreshStarHUD();
    }, 900);
  }

  function showWinDialog(stars, first) {
    $('#winStars').innerHTML =
      '<span class="star big' + (stars >= 1 ? ' on' : '') + '">★</span>' +
      '<span class="star big' + (stars >= 2 ? ' on' : '') + '">★</span>' +
      '<span class="star big' + (stars >= 3 ? ' on' : '') + '">★</span>';
    $('#winText').textContent = first
      ? `「${level.title}」完成！这是你第一次拼出它`
      : `「${level.title}」完成！本局 ${stars} 颗星`;
    const idx = LEVELS.findIndex(l => l.id === level.id);
    const nextBtn = $('#btnNext');
    if (idx >= 0 && idx < LEVELS.length - 1) {
      nextBtn.style.display = '';
      nextBtn.textContent = '下一关';
    } else {
      nextBtn.style.display = 'none';
    }
    openDialog('dialogWin');
  }

  /* ---------- HUD ---------- */
  function updateHUD() {
    const done = pieces.filter(p => p.locked).length;
    $('#hudProgress').textContent = `${done} / ${pieces.length}`;
  }
  function refreshStarHUD() {
    $('#hudStars').textContent = '★ ' + Store.totalStars();
  }

  /* ---------- 轻提示 ---------- */
  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
  }

  return {
    begin, restart, rotateSel, flipSel, showHint,
    get active() { return active; },
    deselect,
    refreshStarHUD,
  };
})();
