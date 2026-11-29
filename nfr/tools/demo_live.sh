#!/usr/bin/env bash
# Kịch bản demo trực tiếp trên lớp (≤ 5 phút), đẩy metric thời gian thực vào Prometheus + Grafana (http://localhost:3000)
# và bật kèm k6 Web Dashboard (http://localhost:5665).
#
# Cách chạy trong Git Bash tại thư mục nfr/:
#   MSYS_NO_PATHCONV=1 bash tools/demo_live.sh baseline   # đo nền 1 VU (60s làm nóng + 120s đo = 3 phút)
#   MSYS_NO_PATHCONV=1 bash tools/demo_live.sh op1        # mô hình mở OP-1 tại 110 req/s (15s làm nóng + 60s đo)
set -euo pipefail
cd "$(dirname "$0")/.."
export MSYS_NO_PATHCONV=1
MODE=${1:-baseline}

mkdir -p runs/demo
echo "== 1. Khởi động PetClinic (1 vCPU / 1 GiB) + Prometheus + Grafana =="
docker compose --profile demo up -d --wait prometheus grafana
docker compose up -d --force-recreate --wait petclinic

echo "== 2. Kiểm tra Actuator & giới hạn container PetClinic =="
curl -sf http://localhost:8080/actuator/health && echo ""
docker inspect -f 'Container={{.Name}} NanoCpus={{.HostConfig.NanoCpus}} Memory={{.HostConfig.Memory}}' petclinic

echo ""
echo ">>> Mở Grafana Live Dashboard tại: http://localhost:3000"
echo ">>> Mở k6 Web Dashboard tại:      http://localhost:5665"
echo ""

PROM_ENV="-e K6_PROMETHEUS_RW_SERVER_URL=http://prometheus:9090/api/v1/write -e K6_PROMETHEUS_RW_PUSH_INTERVAL=1s -e K6_PROMETHEUS_RW_TREND_STATS=p(50),p(95),p(99),avg,max"

if [ "$MODE" = "baseline" ]; then
  echo "== 3. Chạy đo nền: 1 VU cố định, 60s làm nóng + 120s đo =="
  docker compose run --rm --service-ports \
    $PROM_ENV \
    -e K6_WEB_DASHBOARD=true \
    -e K6_WEB_DASHBOARD_HOST=0.0.0.0 \
    -e K6_WEB_DASHBOARD_EXPORT=/runs/demo/k6_baseline_report.html \
    -e OUT=/runs/demo/baseline_summary.json \
    k6 run -o experimental-prometheus-rw /scripts/baseline.js
  echo "== Xong! File kết quả: nfr/runs/demo/baseline_summary.json =="
elif [ "$MODE" = "op1" ]; then
  RATE=${RATE:-110}
  DUR=${DUR:-60s}
  WARM=${WARM:-15s}
  echo "== 3. Chạy demo OP-1 ở tải đỉnh ${RATE} req/s (${WARM} làm nóng + ${DUR} đo) =="
  docker compose run --rm --service-ports \
    $PROM_ENV \
    -e K6_WEB_DASHBOARD=true \
    -e K6_WEB_DASHBOARD_HOST=0.0.0.0 \
    -e K6_WEB_DASHBOARD_EXPORT=/runs/demo/k6_op1_report.html \
    -e MODE=const -e RATE="$RATE" -e WARM="$WARM" -e DURATION="$DUR" \
    -e OUT=/runs/demo/op1_summary.json \
    k6 run -o experimental-prometheus-rw /scripts/op1.js
  echo "== Xong! File kết quả: nfr/runs/demo/op1_summary.json =="
else
  echo "Dùng: bash tools/demo_live.sh [baseline|op1]" >&2
  exit 1
fi
