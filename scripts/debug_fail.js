/* debug_fail.js — 专项调试: 失败关卡详情 / SW 注册 / 双击手势 */
const { chromium } = require('playwright');
const fs = require('fs');
const autowin = fs.readFileSync('/home/z/my-project/scripts/autowin.js', 'utf8');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  page.on('pageerror', e => console.log('PAGEERROR:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE:', m.text()); });
  page.on('requestfailed', r => { if (!/fonts/.test(r.url())) console.log('REQFAIL:', r.url(), r.failure()?.errorText); });

  await page.goto('http://localhost:3000/game/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(1500);

  /* --- SW 深查 --- */
  const swInfo = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { support: false };
    const regs = await navigator.serviceWorker.getRegistrations();
    return {
      support: true,
      regs: regs.map(r => ({ scope: r.scope, active: !!r.active, installing: !!r.installing, waiting: !!r.waiting })),
      controller: navigator.serviceWorker.controller ? 'yes' : 'null',
    };
  });
  console.log('SW info:', JSON.stringify(swInfo));
  await page.waitForTimeout(2500);
  const swInfo2 = await page.evaluate(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    return { regs: regs.map(r => r.active ? 'active:' + r.active.scriptURL : 'no-active'), controller: !!navigator.serviceWorker.controller };
  });
  console.log('SW info after 2.5s:', JSON.stringify(swInfo2));

  /* --- 失败关卡: 15 --- */
  await page.evaluate(() => window.startLevel(14));
  await page.waitForTimeout(900);
  const res15 = await page.evaluate(autowin);
  console.log('\nL15 full autowin:\n', res15);
  const missState = await page.evaluate(() => {
    return [...document.querySelectorAll('#screen-game .piece-wrap')]
      .filter(w => !w.classList.contains('settled'))
      .map(w => {
        const g = w.querySelector('g');
        const main = w.querySelector('polygon');
        return { points: main.getAttribute('points'), transform: g.getAttribute('transform'),
                 filter: g.getAttribute('filter'), pe: main.getAttribute('pointer-events') };
      });
  });
  console.log('未落定纸片状态:', JSON.stringify(missState, null, 1));

  /* --- 双击手势深查 --- */
  await page.evaluate(() => window.startLevel(0));
  await page.waitForTimeout(1000);
  const tap1 = await page.evaluate(() => {
    const wrap = [...document.querySelectorAll('#screen-game .piece-wrap')].find(w => !w.classList.contains('settled'));
    const r = wrap.getBoundingClientRect();
    const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return {
      cx: r.x + r.width / 2, cy: r.y + r.height / 2,
      tag: el ? el.tagName : 'null', cls: el ? el.getAttribute('class') : '',
      tf: wrap.querySelector('g').getAttribute('transform'),
    };
  });
  console.log('\n双击目标:', JSON.stringify(tap1));
  await page.mouse.move(tap1.cx, tap1.cy);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(100);
  const mid = await page.evaluate(() => {
    const wrap = [...document.querySelectorAll('#screen-game .piece-wrap')].find(w => !w.classList.contains('settled'));
    return { tf: wrap.querySelector('g').getAttribute('transform'), locked: wrap.classList.contains('settled') };
  });
  console.log('第一击后:', JSON.stringify(mid));
  await page.mouse.move(tap1.cx, tap1.cy);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(250);
  const after = await page.evaluate(() => {
    const wrap = [...document.querySelectorAll('#screen-game .piece-wrap')].find(w => !w.classList.contains('settled'));
    return { tf: wrap ? wrap.querySelector('g').getAttribute('transform') : 'ALL-SETTLED' };
  });
  console.log('第二击后:', JSON.stringify(after), '(期望 rotate 值 +45)');

  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(2); });
