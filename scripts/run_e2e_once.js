#!/usr/bin/env node
/* run_e2e_once.js — 单次 eval 在页面内跑完 19 关回归, 避免 CLI 往返开销 */
const { execFileSync } = require('child_process');
const fs = require('fs');

const autowin = fs.readFileSync('/home/z/my-project/scripts/autowin.js', 'utf8');

const driver = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = [];
  for (let i = 0; i < LEVELS.length; i++) {
    window.startLevel(i);
    await sleep(850);
    let res;
    try { res = ${autowin}; } catch (e) { res = 'ERR ' + e.message; }
    await sleep(1400);
    const win = document.querySelector('#dialogWin').classList.contains('open');
    out.push('L' + (i + 1) + ' win=' + win + ' | ' + res);
    window.closeDialog('dialogWin');
    await sleep(180);
  }
  return out.join('\\n');
})()`;

function ab(args) {
  return execFileSync('agent-browser', args, { encoding: 'utf8', timeout: 300000 });
}

console.log('=== reload & run in-page 19-level regression ===');
try { ab(['close']); } catch (e) {}
ab(['open', 'http://localhost:3000/game/index.html']);
ab(['wait', '--load', 'networkidle']);
ab(['wait', '1200']);

const t0 = Date.now();
const result = ab(['eval', driver, '--timeout', '280000']);
console.log('elapsed', ((Date.now() - t0) / 1000).toFixed(1) + 's');
console.log(result);

const pass = (result.match(/win=true/g) || []).length;
const snapOk = (result.match(/7 吸附 \/ 0 未中/g) || []).length;
console.log(`=== RESULT: win=${pass}/19, fullSnap=${snapOk}/19 ===`);

console.log('=== page errors ===');
console.log(ab(['errors']));
