#!/usr/bin/env bash
# Đo nền 3 lần (tab "Phase 2 (tổng hợp)", mục 11). Chạy trong Git Bash:
#   MSYS_NO_PATHCONV=1 bash tools/run_baseline.sh
# Kết quả: runs/baseline/summary_<i>.json (k6), stats_<i>.csv (docker stats 2 s/lần), machine.txt
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=runs/baseline
mkdir -p "$OUT"
{
  echo "date: $(date -Iseconds)"
  powershell -NoProfile -Command "(Get-CimInstance Win32_Processor).Name; '{0:N1} GB RAM' -f ((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB)" | tr -d '\r'
  docker info --format 'Docker {{.ServerVersion}}, VM: {{.NCPU}} CPU, {{.MemTotal}} bytes'
  docker compose version
} > "$OUT/machine.txt"

for i in 1 2 3; do
  echo "== Lần $i: khởi động lại PetClinic"
  docker compose up -d --force-recreate --wait petclinic
  csv="$OUT/stats_$i.csv"
  echo "epoch,container,cpu_pct,mem" > "$csv"
  ( while true; do
      docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' \
        | grep -E '^(petclinic|.*k6.*),' | sed "s/^/$(date +%s),/" >> "$csv" || true
      sleep 2
    done ) &
  sampler=$!
  trap 'kill $sampler 2>/dev/null || true' EXIT
  echo "k6_start=$(date +%s)" > "$OUT/time_$i.txt"
  docker compose run --rm -e OUT=/runs/baseline/summary_$i.json k6 run -q /scripts/baseline.js
  echo "k6_end=$(date +%s)" >> "$OUT/time_$i.txt"
  kill $sampler 2>/dev/null || true
done
echo "Xong 3 lần đo nền."
