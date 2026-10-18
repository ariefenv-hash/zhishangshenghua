/* debug2.js — 双击手势(JS派发 vs 真实鼠标) + SW register 拒绝原因 */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  page.on('console', m => console.log('CONSOLE:', m.type(), m.text().slice(0, 160)));

  await page.goto('http://localhost:3000/game/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(1400);

  /* --- SW: 直接调用 register 拿拒绝原因 --- */
  const swErr = await page.evaluate(async () => {
    try {
      const reg = await navigator.serviceWorker.register('sw.js', { scope: './' });
      return 'OK scope=' + reg.scope + ' installing=' + !!reg.installing;
    } catch (e) { return 'REJECTED: ' + e.name + ' ' + e.message; }
  });
  console.log('SW direct register:', swErr);
  await page.waitForTimeout(2000);
  const swState = await page.evaluate(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    return regs.map(r => r.installing ? 'installing' : r.waiting ? 'waiting' : r.active ? 'active' : '??').join(',') || 'none';
  });
  console.log('SW state after 2s:', swState);

  /* --- 双击: JS 派发 pointer 事件(与驱动器同路径) --- */
  await page.evaluate(() => window.startLevel(0));
  await page.waitForTimeout(1000);
  const jsTap = await page.evaluate(() => {
    const svg = document.querySelector('#screen-game .board-svg');
    const wrap = [...document.querySelectorAll('#screen-game .piece-wrap')].find(w => !w.classList.contains('settled'));
    const main = wrap.querySelector('polygon');
    const r = wrap.getBoundingClientRect();
    const tf0 = wrap.querySelector('g').getAttribute('transform');
    const opts = { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerId: 5, bubbles: true, isPrimary: true };
    main.dispatchEvent(new PointerEvent('pointerdown', opts));
    svg.dispatchEvent(new PointerEvent('pointerup', opts));
    main.dispatchEvent(new PointerEvent('pointerdown', opts));
    svg.dispatchEvent(new PointerEvent('pointerup', opts));
    const tf1 = wrap.querySelector('g').getAttribute('transform');
    return { tf0, tf1, changed: tf0 !== tf1 };
  });
  console.log('\nJS派发双击:', JSON.stringify(jsTap, null, 1));

  /* --- 双击: 真实鼠标, 记录每步位置 --- */
  await page.evaluate(() => window.startLevel(0));
  await page.waitForTimeout(1000);
  const info = await page.evaluate(() => {
    const wrap = [...document.querySelectorAll('#screen-game .piece-wrap')].find(w => !w.classList.contains('settled'));
    const r = wrap.getBoundingClientRect();
    return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, tf0: wrap.querySelector('g').getAttribute('transform') };
  });
  console.log('\n真实鼠标双击起点:', JSON.stringify(info));
  await page.mouse.move(info.cx, info.cy);
  await page.mouse.down();
  const during = await page.evaluate(() => {
    const w = [...document.querySelectorAll('#screen-game .piece-wrap')].find(x => !x.classList.contains('settled'));
    return { tf: w.querySelector('g').getAttribute('transform'), dragCls: document.querySelector('#screen-game .board-svg').className.baseVal };
  });
  console.log('按下后(drag 激活):', JSON.stringify(during));
  await page.mouse.up();
  await page.waitForTimeout(80);
  const mid = await page.evaluate(() => {
    const w = [...document.querySelectorAll('#screen-game .piece-wrap')].find(x => !x.classList.contains('settled'));
    return w.querySelector('g').getAttribute('transform');
  });
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(250);
  const fin = await page.evaluate(() => {
    const w = [...document.querySelectorAll('#screen-game .piece-wrap')].find(x => !x.classList.contains('settled'));
    return w ? w.querySelector('g').getAttribute('transform') : 'all-settled';
  });
  console.log('一击后:', mid);
  console.log('二击后(期望rotate+45):', fin);

  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(2); });
