/* ============================================================
 * freecreate.js — 自由创作模式
 * 无限拼贴纸片 / 旋转翻面 / 换色 / 删除 / 清空 / 导出 PNG
 * ============================================================ */
'use strict';

const Free = (() => {
  const MAX_PIECES = 60;
  const VB = { x: -6.4, y: -4.6, w: 12.8, h: 9.2 };

  let svg, gPieces;
  let ref = null;             // SVG defs 引用
  let pieces = [];          // { type, x,y,rot,flip, color, wrap, main, sel }
  let selected = null;
  let drag = null;
  let brushColor = FREE_COLORS[0];
  let active = false;
  let counter = 0;

  const $ = s => document.querySelector(s);

  function begin() {
    active = true;
    const host = $('#freeHost');
    host.innerHTML = '';
    svg = svgEl('svg', { preserveAspectRatio: 'xMidYMid meet', class: 'board-svg' }, host);
    svg.setAttribute('viewBox', `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);
    ref = FX.buildDefs(svg, 'fc');

    svgEl('rect', { x: VB.x, y: VB.y, width: VB.w, height: VB.h, rx: 0.35, class: 'board-paper' }, svg);
    /* 淡淡的参考虚线格 */
    const gGrid = svgEl('g', { class: 'free-grid', opacity: 0.5 }, svg);
    for (let x = Math.ceil(VB.x); x < VB.x + VB.w; x += 1) {
      svgEl('line', { x1: x, y1: VB.y, x2: x, y2: VB.y + VB.h, stroke: '#cbbc9c', 'stroke-width': 0.02 }, gGrid);
    }
    for (let y = Math.ceil(VB.y); y < VB.y + VB.h; y += 1) {
      svgEl('line', { x1: VB.x, y1: y, x2: VB.x + VB.w, y2: y, stroke: '#cbbc9c', 'stroke-width': 0.02 }, gGrid);
    }
    gPieces = svgEl('g', { class: 'pieces' }, svg);

    bindEvents();
    buildPalette();
    buildSwatches();
    updateCounter();
  }

  /* ---------- 色盘 ---------- */
  function buildSwatches() {
    const box = $('#freeColors');
    box.innerHTML = '';
    FREE_COLORS.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'swatch' + (i === 0 ? ' active' : '');
      b.style.background = c;
      b.setAttribute('aria-label', '颜色 ' + (i + 1));
      b.addEventListener('click', () => {
        brushColor = c;
        [...box.children].forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        if (selected) { selected.color = c; selected.main.setAttribute('fill', c); Sound.rotate(); }
      });
      box.appendChild(b);
    });
  }

  /* ---------- 拼板选取盘 ---------- */
  function buildPalette() {
    const box = $('#freePalette');
    box.innerHTML = '';
    Object.entries(PIECE_RAW).forEach(([type, def]) => {
      const chip = document.createElement('button');
      chip.className = 'piece-chip';
      chip.title = def.name + '(点击取一块)';
      const mini = svgEl('svg', { viewBox: '-2.6 -2.2 5.2 4.4' });
      const c2 = polyCentroid(def.poly);
      svgEl('polygon', {
        points: toPointsAttr(def.poly.map(p => [p[0] - c2[0], p[1] - c2[1]])),
        fill: def.color, stroke: FX.shade(def.color, 0.72), 'stroke-width': 0.08,
      }, mini);
      chip.appendChild(mini);
      chip.addEventListener('click', () => spawn(type));
      box.appendChild(chip);
    });
  }

  function spawn(type) {
    if (!active) return;
    if (pieces.length >= MAX_PIECES) { freeToast('纸片太多啦, 先删掉一些'); return; }
    Sound.unlock();
    const st = {
      x: +(Math.random() * 3 - 1.5).toFixed(2),
      y: +(Math.random() * 2 - 1).toFixed(2),
      rot: 0, flip: false,
    };
    const color = brushColor;
    const wrap = svgEl('g', { class: 'piece-wrap' }, gPieces);
    const { g, main } = FX.createPieceGroup(type, color, ref);
    wrap.appendChild(g);
    g.setAttribute('transform', pieceTransformAttr(st));
    const rec = { type, ...st, color, wrap, main, sel: null, id: ++counter };
    pieces.push(rec);
    main.addEventListener('pointerdown', ev => onDown(ev, rec));
    select(rec);
    Sound.pick();
    updateCounter();
  }

  /* ---------- 拖拽(rAF 合帧 + 缓存逆矩阵; 双击轻点旋转) ---------- */
  let dragRaf = 0;
  let lastTap = { t: 0, piece: null, x: 0, y: 0 };

  function onDown(ev, rec) {
    ev.preventDefault();
    Sound.unlock();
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
      dx: sx - rec.x, dy: sy - rec.y,
      ctmInv, px: ev.clientX, py: ev.clientY,
      moved: false, downT: performance.now(),
    };
    gPieces.appendChild(rec.wrap);
    svg.classList.add('dragging');
    Sound.pick();
    Sound.tap(6);
    try { ev.target.setPointerCapture(ev.pointerId); } catch (e) {}
  }

  function applyDragPosition() {
    const d = drag;
    if (!d) return;
    const p = d.piece;
    let sx, sy;
    if (d.ctmInv) {
      const pt = new DOMPoint(d.px, d.py).matrixTransform(d.ctmInv);
      sx = pt.x; sy = pt.y;
    } else {
      [sx, sy] = clientToSvg(svg, d.px, d.py);
    }
    p.x = Math.max(VB.x + 0.4, Math.min(VB.x + VB.w - 0.4, sx - d.dx));
    p.y = Math.max(VB.y + 0.4, Math.min(VB.y + VB.h - 0.4, sy - d.dy));
    p.main.parentElement.setAttribute('transform', pieceTransformAttr(p));
  }

  function onMove(ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    drag.px = ev.clientX; drag.py = ev.clientY;
    drag.moved = true;
    if (!dragRaf) dragRaf = requestAnimationFrame(flushDragFrame);
  }
  function flushDragFrame() {
    dragRaf = 0;
    if (drag) applyDragPosition();
  }
  function onUp(ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    const p = drag.piece;
    if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }
    const isTap = !drag.moved && (performance.now() - drag.downT) < 300;
    applyDragPosition();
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
      lastTap = { t: 0, piece: null, x: 0, y: 0 };
    }
    Sound.drop();
  }
  function bindEvents() {
    svg.addEventListener('pointermove', onMove, { passive: true });
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointercancel', onUp);
    svg.addEventListener('contextmenu', e => e.preventDefault());
    svg.addEventListener('pointerdown', e => { if (e.target === svg || e.target.classList.contains('board-paper')) deselect(); });
  }

  /* ---------- 选中 ---------- */
  function select(rec) {
    if (selected === rec) return;
    deselect();
    selected = rec;
    rec.sel = svgEl('polygon', {
      points: toPointsAttr(PIECE_CENTERED[rec.type]),
      fill: 'none', stroke: '#b5543b', 'stroke-width': '0.075',
      'stroke-dasharray': '0.26 0.18', 'pointer-events': 'none',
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

  /* ---------- 操作 ---------- */
  function rotate(dir) {
    if (!selected) { freeToast('先点选一块纸片'); return; }
    selected.rot = (selected.rot + (dir > 0 ? 1 : 7)) % 8;
    selected.main.parentElement.setAttribute('transform', pieceTransformAttr(selected));
    Sound.rotate();
    Sound.tap(6);
  }
  function flip() {
    if (!selected) { freeToast('先点选一块纸片'); return; }
    selected.flip = !selected.flip;
    selected.main.parentElement.setAttribute('transform', pieceTransformAttr(selected));
    Sound.flip();
  }
  function removeSel() {
    if (!selected) { freeToast('先点选一块纸片'); return; }
    const i = pieces.indexOf(selected);
    if (i >= 0) pieces.splice(i, 1);
    selected.main.parentElement.remove();
    selected = null;
    Sound.drop();
    updateCounter();
  }
  function clearAll() {
    pieces.forEach(p => p.main.parentElement.remove());
    pieces = [];
    deselect();
    updateCounter();
    Sound.drop();
  }
  function updateCounter() {
    $('#freeCount').textContent = `${pieces.length} / ${MAX_PIECES}`;
  }

  /* ---------- 导出 PNG ---------- */
  function exportPNG() {
    const clone = svg.cloneNode(true);
    clone.querySelectorAll('.sel-outline').forEach(e => e.remove());
    const bg = clone.querySelector('.board-paper');
    if (bg) bg.setAttribute('fill', '#faf4e4');
    clone.setAttribute('width', 1440);
    clone.setAttribute('height', 1035);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const xml = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1440; canvas.height = 1035;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      try {
        const a = document.createElement('a');
        a.download = '纸上几何-我的作品.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
        freeToast('作品已保存');
      } catch (e) { freeToast('导出失败, 请重试'); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); freeToast('导出失败, 请重试'); };
    img.src = url;
  }

  function freeToast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(freeToast._t);
    freeToast._t = setTimeout(() => t.classList.remove('show'), 1600);
  }

  return { begin, rotate, flip, removeSel, clearAll, exportPNG, deselect, get active() { return active; } };
})();
