#!/usr/bin/env bash
# Đo bậc thang sơ bộ 1 lần (tab "Phase 2 (tổng hợp)", việc 4). Chạy trong Git Bash:
#   MSYS_NO_PATHCONV=1 bash tools/run_step.sh            # mặc định 10..120 yêu cầu/s, mỗi bậc 90 s
#   RATES=10,40,80 STAGE=60 MSYS_NO_PATHCONV=1 bash tools/run_step.sh
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=runs/step
RATES=${RATES:-10,20,40,60,80,100,120}
STAGE=${STAGE:-90}
mkdir -p "$OUT"
cp runs/baseline/machine.txt "$OUT/machine.txt" 2>/dev/null || true
echo "$STAGE" > "$OUT/stage.txt"
docker compose up -d --force-recreate --wait petclinic
csv="$OUT/stats.csv"
echo "epoch,container,cpu_pct,mem" > "$csv"
( while true; do
    docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' \
      | grep -E '^(petclinic|.*k6.*),' | sed "s/^/$(date +%s),/" >> "$csv" || true
    sleep 2
  done ) &
sampler=$!
trap 'kill $sampler 2>/dev/null || true' EXIT
echo "k6_start=$(date +%s)" > "$OUT/time.txt"
docker compose run --rm -e OUT=/runs/step/summary.json -e RATES="$RATES" -e STAGE="${STAGE}s" k6 run -q /scripts/step_test.js || true
echo "k6_end=$(date +%s)" >> "$OUT/time.txt"
kill $sampler 2>/dev/null || true
echo "Xong đo bậc thang."
