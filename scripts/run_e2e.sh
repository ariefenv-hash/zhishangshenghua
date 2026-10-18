#!/bin/bash
# run_e2e.sh — 端到端回归: 逐关 startLevel + autowin 合成指针拖拽 + 胜利弹窗校验
set -u
URL="http://localhost:3000/game/index.html"
AB="agent-browser"
PASS=0; FAIL=0

echo "=== open game ==="
$AB open "$URL" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1

echo "=== console errors after load ==="
$AB errors 2>&1 | head -5
$AB console 2>&1 | grep -iE "error|warn" | head -5 || echo "(no console errors)"

for i in $(seq 0 18); do
  $AB eval "window.startLevel($i)" >/dev/null 2>&1
  $AB wait 850 >/dev/null 2>&1
  RES=$($AB eval "$(cat /home/z/my-project/scripts/autowin.js)" 2>/dev/null | tail -1)
  $AB wait 1400 >/dev/null 2>&1
  WIN=$($AB eval "document.querySelector('#dialogWin').classList.contains('open')" 2>/dev/null | tail -1)
  SNAP=$(echo "$RES" | grep -oE "^[0-9]+ 吸附 / [0-9]+ 未中" | head -1)
  if [ "$WIN" = "true" ] && echo "$SNAP" | grep -qE "^7 吸附 / 0 未中$"; then
    PASS=$((PASS+1)); STATUS="PASS"
  else
    FAIL=$((FAIL+1)); STATUS="FAIL"
  fi
  echo "L$((i+1)) [$STATUS] snap=[$SNAP] winDialog=$WIN"
  $AB eval "window.closeDialog('dialogWin')" >/dev/null 2>&1
  sleep 0.15
done

echo "=== RESULT: PASS=$PASS FAIL=$FAIL (expect 19/19) ==="

echo "=== final console errors ==="
$AB errors 2>&1 | head -10
