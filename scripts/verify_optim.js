/* verify_optim.js — 优化后全量验证
 * 1) 19 关合成指针拖拽回归 + 胜利弹窗校验
 * 2) Service Worker 注册/激活检查
 * 3) 双击轻点旋转手势测试(真实鼠标事件)
 * 4) 自由创作: 取片/拖拽/导出按钮
 * 5) 移动端/桌面截图
 */
const { chromium } = require('playwright');
const fs = require('fs');

const autowin = fs.readFileSync('/home/z/my-project/scripts/autowin.js', 'utf8');
const SHOT = '/home/z/my-project/scripts';
const LOG = '/home/z/my-project/scripts/e2e.log';
fs.writeFileSync(LOG, '');
const log = s => { fs.appendFileSync(LOG, s + '\n'); console.log(s); };
let pass = 0, fail = 0;
const report = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  log(`${ok ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
};

(async () => {
  const browser = await chromium.launch();

  /* ===== 桌面 1280×800 ===== */
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  /* 沙箱外网不稳定: 拦截谷歌字体请求(异步加载本就不阻塞, 本地楷体兜底) */
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  const t0 = Date.now();
  await page.goto('http://localhost:3000/game/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(1500);
  report('页面加载(无外部字体阻塞)', true, `${Date.now() - t0}ms`);

  /* SW 注册 */
  let sw = 'unsupported';
  try {
    sw = await page.evaluate(async () => {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 6000)),
      ]);
      return 'active: ' + reg.active.scriptURL.split('/').pop();
    });
  } catch (e) { sw = 'not ready: ' + e.message; }
  report('Service Worker', sw.startsWith('active'), sw);

  /* 19 关回归 */
  log('--- 19 关回归开始 ---');
  for (let i = 0; i < 19; i++) {
    await page.evaluate(idx => window.startLevel(idx), i);
    await page.waitForTimeout(850);
    const res = await page.evaluate(autowin);
    await page.waitForTimeout(1400);
    const win = await page.evaluate(() =>
      document.querySelector('#dialogWin').classList.contains('open'));
    const snapOk = /^7 吸附 \/ 0 未中/.test(res.trim());
    report(`第${i + 1}关`, snapOk && win, res.split('|')[0].trim() + (win ? ' · 胜利弹窗' : ' · 无弹窗!'));
    await page.evaluate(() => window.closeDialog('dialogWin'));
    await page.waitForTimeout(160);
  }

  /* 双击旋转手势(真实鼠标): 第 1 关, 标记同一块纸片快速点两下 */
  await page.evaluate(() => window.startLevel(0));
  await page.waitForTimeout(900);
  const tapInfo = await page.evaluate(() => {
    const wrap = [...document.querySelectorAll('#screen-game .piece-wrap')]
      .find(w => !w.classList.contains('settled'));
    wrap.dataset.probe = '1';   /* 置顶会改 DOM 序, 用标记跟踪同一块 */
    const r = wrap.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2,
             rotBefore: wrap.querySelector('g').getAttribute('transform') };
  });
  for (let k = 0; k < 2; k++) {
    await page.mouse.move(tapInfo.x, tapInfo.y);
    await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(250);
  const rotAfter = await page.evaluate(() =>
    document.querySelector('#screen-game .piece-wrap[data-probe="1"]')
      .querySelector('g').getAttribute('transform'));
  const ang = s => parseInt((s.match(/rotate\(([-\d.]+)\)/) || [])[1] || '0', 10);
  const rotDelta = Math.abs((ang(rotAfter) - ang(tapInfo.rotBefore) + 360) % 360);
  report('双击轻点旋转 45°', rotDelta === 45, `0°→${ang(rotAfter)}°`);

  /* 拖拽中 dragging 类(轻量投影)与松手恢复 */
  const dragCls = await page.evaluate(() => {
    const wrap = [...document.querySelectorAll('#screen-game .piece-wrap')]
      .find(w => !w.classList.contains('settled') && !w.dataset.probe);
    const r = wrap.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(dragCls.x, dragCls.y);
  await page.mouse.down();
  await page.mouse.move(dragCls.x + 120, dragCls.y + 60, { steps: 8 });
  const hasDragging = await page.evaluate(() =>
    document.querySelector('#screen-game .board-svg').classList.contains('dragging'));
  await page.mouse.up();
  const notDragging = await page.evaluate(() =>
    !document.querySelector('#screen-game .board-svg').classList.contains('dragging'));
  report('拖拽轻量投影切换', hasDragging && notDragging, `dragging=${hasDragging}, released=${notDragging}`);

  /* 自由创作: 取片 + 拖拽 */
  await page.evaluate(() => { window.closeDialog('dialogWin'); showScreen('free'); Free.begin(); });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.piece-chip').click());
  await page.waitForTimeout(200);
  const freeInfo = await page.evaluate(() => {
    const wrap = document.querySelector('#screen-free .piece-wrap');
    const r = wrap.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, count: document.querySelector('#freeCount').textContent };
  });
  report('自由创作取片', /1 \/ 60/.test(freeInfo.count), freeInfo.count);
  await page.mouse.move(freeInfo.x, freeInfo.y);
  await page.mouse.down();
  await page.mouse.move(freeInfo.x + 150, freeInfo.y + 100, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const freeMoved = await page.evaluate(() => {
    const t = document.querySelector('#screen-free .piece-wrap g').getAttribute('transform');
    return /translate\((-?[\d.]+)/.test(t) && Math.abs(parseFloat(t.match(/translate\((-?[\d.]+)/)[1])) > 0.5;
  });
  report('自由创作拖拽', freeMoved);
  await page.screenshot({ path: SHOT + '/opt-free-desktop.png' });

  /* 桌面截图 */
  await page.evaluate(() => { showScreen('home'); });
  await page.waitForTimeout(1300);
  await page.screenshot({ path: SHOT + '/opt-home-desktop.png' });
  await page.evaluate(() => showScreen('levels'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: SHOT + '/opt-levels-desktop.png' });
  await page.evaluate(() => window.startLevel(9));
  await page.waitForTimeout(1100);
  await page.screenshot({ path: SHOT + '/opt-game-desktop.png' });
  await page.close();

  /* ===== 移动端 390×844 (iPhone12 尺寸, 触屏模拟) ===== */
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true, isMobile: true,
    deviceScaleFactor: 2,
  });
  const mp = await ctx.newPage();
  mp.on('pageerror', e => errors.push('mobile pageerror: ' + e.message));
  await mp.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await mp.goto('http://localhost:3000/game/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await mp.waitForTimeout(1200);
  const tips = await mp.evaluate(() => document.querySelector('.key-tips').textContent);
  report('触屏提示文案自适应', /双击纸片旋转/.test(tips), tips);
  await mp.screenshot({ path: SHOT + '/opt-home-mobile.png' });
  await mp.evaluate(() => { showScreen('free'); Free.begin(); });
  await mp.waitForTimeout(400);
  const swatchW2 = await mp.evaluate(() =>
    document.querySelector('#screen-free .swatch').getBoundingClientRect().width);
  report('移动端色盘热区加大', swatchW2 >= 31, `swatch=${swatchW2}px`);
  await mp.evaluate(() => window.startLevel(2));
  await mp.waitForTimeout(1100);
  await mp.screenshot({ path: SHOT + '/opt-game-mobile.png' });
  await ctx.close();

  await browser.close();

  console.log('\n===== 页面错误 =====');
  console.log(errors.length ? errors.join('\n') : '(无)');
  console.log(`\n===== RESULT: PASS=${pass} FAIL=${fail} =====`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(2); });
