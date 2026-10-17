/* 自动通关驱动器 v2: 指针按下选中的同时用 Board API 转正方向, 再拖到目标质心
   trySnap 内部 bestTransform 会最终对齐; 前置旋转保证 IoU 通过 */
(() => {
  const svg = document.querySelector('.board-svg');
  if (!svg) return 'no board';
  const idx = parseInt(document.querySelector('#gameTitle').textContent.match(/第\s*(\d+)\s*关/)[1], 10) - 1;

  function classify(poly) {
    const pts = poly.trim().split(/\s+/).map(s => s.split(',').map(Number));
    const n = pts.length;
    let a = 0; const lens = [];
    for (let i = 0; i < n; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
      const L = Math.hypot(x2 - x1, y2 - y1);
      lens.push(L); a += x1 * y2 - x2 * y1;
    }
    const area = Math.abs(a) / 2;
    if (n === 3) return area > 3 ? 'LT' : (area > 1.5 ? 'MT' : 'ST');
    const e = [...lens].sort((p, q) => p - q);
    return (e[3] - e[0] < 0.1) ? 'SQ' : 'PA';
  }

  function clientOf(sx, sy) {
    const pt = new DOMPoint(sx, sy).matrixTransform(svg.getScreenCTM());
    return [pt.x, pt.y];
  }

  const wraps = [...svg.querySelectorAll('.piece-wrap')];
  const targetsByType = {};
  LEVELS[idx].pieces.forEach(([t, poly]) => {
    (targetsByType[t] = targetsByType[t] || []).push(polyCentroid(poly));
  });
  /* 已占用目标 = 已锁定拼板当前所在位置(即目标质心), 按类型记录 */
  const usedTargetIdx = {};   // type -> Set(index)
  for (const w of wraps) {
    if (!w.classList.contains('settled')) continue;
    const t = classify(w.querySelector('polygon').getAttribute('points'));
    const mm = w.querySelector('g').getAttribute('transform').match(/translate\(([-\d.]+)\s+([-\d.]+)\)/);
    const lx = +mm[1], ly = +mm[2];
    const list = targetsByType[t];
    let bi = -1, bd = 1e9;
    list.forEach((c, ci) => {
      const d = Math.hypot(c[0] - lx, c[1] - ly);
      if (d < bd) { bd = d; bi = ci; }
    });
    (usedTargetIdx[t] = usedTargetIdx[t] || new Set()).add(bi);
  }
  const nextFree = {};  // type -> 游标(跳过已占用)

  const PID = 9;
  const log = [];
  let placed = 0, missed = 0;
  for (const wrap of wraps) {
    if (wrap.classList.contains('settled')) continue;
    const g = wrap.querySelector('g');
    const main = wrap.querySelector('polygon');
    const type = classify(main.getAttribute('points'));
    const m = g.getAttribute('transform').match(/translate\(([-\d.]+)\s+([-\d.]+)\)/);
    const px = +m[1], py = +m[2];
    const tList = targetsByType[type];
    const kUsed = usedTargetIdx[type] || new Set();
    let k = nextFree[type] || 0;
    while (k < tList.length && kUsed.has(k)) k++;
    if (k >= tList.length) { log.push(type + ':目标耗尽'); missed++; continue; }
    nextFree[type] = k + 1;
    const [tx, ty] = tList[k];
    const freePolys = LEVELS[idx].pieces.filter(([t]) => t === type).filter((_, i) => !kUsed.has(i));
    const tPoly = freePolys[0][1];
    const best = bestTransform(type, tPoly);

    const [cx1, cy1] = clientOf(px, py);
    /* 解析当前 rot/flip, 只补差值 (rotateSel 是累加的) */
    const tf = g.getAttribute('transform');
    const rm = tf.match(/rotate\(([-\d.]+)\)/);
    const curRot = rm ? Math.round(+rm[1] / 45) % 8 : 0;
    const curFlip = /scale\(-1/.test(tf);
    main.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx1, clientY: cy1, pointerId: PID, bubbles: true, isPrimary: true }));
    if (best.flip !== curFlip) Board.flipSel();
    const delta = (best.rot - curRot + 8) % 8;
    for (let r = 0; r < delta; r++) Board.rotateSel(1);
    const [cx2, cy2] = clientOf(tx, ty);
    svg.dispatchEvent(new PointerEvent('pointermove', { clientX: cx2, clientY: cy2, pointerId: PID, bubbles: true, isPrimary: true }));
    svg.dispatchEvent(new PointerEvent('pointerup', { clientX: cx2, clientY: cy2, pointerId: PID, bubbles: true, isPrimary: true }));
    const ok = wrap.classList.contains('settled');
    ok ? placed++ : missed++;
    log.push(`${type} rot${best.rot}${best.flip ? 'F' : ''}: ${ok ? 'SNAP' : 'MISS'}`);
  }
  return `${placed} 吸附 / ${missed} 未中 | ` + log.join(' | ');
})()
