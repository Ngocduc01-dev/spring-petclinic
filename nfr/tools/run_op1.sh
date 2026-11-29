#!/usr/bin/env bash
# Đo theo spec/NFR-PERF.md v1.3, mỗi bài 3 lần, mỗi lần khởi động lại PetClinic (dữ liệu về như data.sql).
#   bench  : kiểm thử chuẩn 20 yêu cầu/giây, 300 s
#   l55    : NFR-PERF-01, tải bình thường 55 yêu cầu/giây, 300 s
#   l110   : NFR-PERF-01, tải đỉnh 110 yêu cầu/giây, 300 s
#   step   : NFR-PERF-02, bậc thang 60 -> 240, mỗi bậc 60 s
# Chạy trong Git Bash:  MSYS_NO_PATHCONV=1 bash tools/run_op1.sh        (khoảng 2 giờ)
#                       TESTS="bench l55" ROUNDS=1 MSYS_NO_PATHCONV=1 bash tools/run_op1.sh
set -uo pipefail
cd "$(dirname "$0")/.."
OUT=runs/op1
mkdir -p "$OUT"
TESTS=${TESTS:-"bench l55 l110 step"}
ROUNDS=${ROUNDS:-3}
START=${START:-1}   # chạy lại riêng một lần, vd START=3 ROUNDS=3 TESTS=step
{
  echo "date: $(date -Iseconds)"
  powershell -NoProfile -Command "(Get-CimInstance Win32_Processor).Name; '{0:N1} GB RAM' -f ((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB)" 2>/dev/null | tr -d '\r'
  docker info --format 'Docker {{.ServerVersion}}, VM: {{.NCPU}} CPU, {{.MemTotal}} bytes'
} > "$OUT/machine.txt"

cpustat() { docker exec petclinic cat /sys/fs/cgroup/cpu.stat | tr '\n' ' '; }

for i in $(seq "$START" "$ROUNDS"); do
  for t in $TESTS; do
    case $t in
      bench) ENVS="-e MODE=const -e RATE=20" ;;
      l55)   ENVS="-e MODE=const -e RATE=55" ;;
      l110)  ENVS="-e MODE=const -e RATE=110" ;;
      step)  ENVS="-e MODE=step" ;;
    esac
    echo "== lần $i, bài $t ($(date +%H:%M:%S))"
    docker compose up -d --force-recreate --wait petclinic >/dev/null 2>&1
    csv="$OUT/stats_${t}_$i.csv"
    echo "epoch,container,cpu_pct,mem" > "$csv"
    ( while true; do
        docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' \
          | grep -E '^(petclinic|.*k6.*),' | sed "s/^/$(date +%s),/" >> "$csv" || true
        sleep 2
      done ) &
    sampler=$!
    { echo "k6_start=$(date +%s)"; echo "cpu_before=$(cpustat)"; } > "$OUT/time_${t}_$i.txt"
    docker compose run --rm $ENVS -e OUT=/runs/op1/${t}_$i.json k6 run -q /scripts/op1.js > "$OUT/k6_${t}_$i.log" 2>&1
    { echo "k6_end=$(date +%s)"; echo "cpu_after=$(cpustat)"; } >> "$OUT/time_${t}_$i.txt"
    kill $sampler 2>/dev/null || true
  done
done
echo "Xong ($(date +%H:%M:%S))."
