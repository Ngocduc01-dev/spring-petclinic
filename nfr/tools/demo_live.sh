#!/usr/bin/env bash
# Kịch bản demo trực tiếp trên lớp (≤ 5 phút) có bật k6 Web Dashboard (http://localhost:5665).
# Cách chạy trong Git Bash tại thư mục nfr/:
#   MSYS_NO_PATHCONV=1 bash tools/demo_live.sh baseline   # mặc định: đo nền 1 VU (60s nóng + 120s đo = 3 phút)
#   MSYS_NO_PATHCONV=1 bash tools/demo_live.sh op1        # mô hình mở OP-1 ở 110 req/s (15s nóng + 60s đo)
set -euo pipefail
cd "$(dirname "$0")/.."
export MSYS_NO_PATHCONV=1
MODE=${1:-baseline}

mkdir -p runs/demo
echo "== 1. Khởi động sạch Spring PetClinic (1 vCPU / 1 GiB) =="
docker compose up -d --force-recreate --wait petclinic

echo "== 2. Kiểm tra Actuator & giới hạn tài nguyên container =="
curl -sf http://localhost:8080/actuator/health && echo ""
docker inspect -f 'Container={{.Name}} NanoCpus={{.HostConfig.NanoCpus}} Memory={{.HostConfig.Memory}}' petclinic

if [ "$MODE" = "baseline" ]; then
  echo ""
  echo "== 3. Chạy đo nền: 1 VU cố định, 60s làm nóng + 120s đo =="
  echo "    Mở trình duyệt xem trực tiếp tại: http://localhost:5665"
  docker compose run --rm --service-ports \
    -e K6_WEB_DASHBOARD=true \
    -e K6_WEB_DASHBOARD_HOST=0.0.0.0 \
    -e K6_WEB_DASHBOARD_EXPORT=/runs/demo/k6_baseline_report.html \
    -e OUT=/runs/demo/baseline_summary.json \
    k6 run /scripts/baseline.js
  echo "== Xong! Báo cáo HTML chính chủ k6 lưu tại: nfr/runs/demo/k6_baseline_report.html =="
elif [ "$MODE" = "op1" ]; then
  RATE=${RATE:-110}
  DUR=${DUR:-60s}
  WARM=${WARM:-15s}
  echo ""
  echo "== 3. Chạy demo OP-1 ở tải đỉnh ${RATE} req/s (${WARM} làm nóng + ${DUR} đo) =="
  echo "    Mở trình duyệt xem trực tiếp tại: http://localhost:5665"
  docker compose run --rm --service-ports \
    -e K6_WEB_DASHBOARD=true \
    -e K6_WEB_DASHBOARD_HOST=0.0.0.0 \
    -e K6_WEB_DASHBOARD_EXPORT=/runs/demo/k6_op1_report.html \
    -e MODE=const -e RATE="$RATE" -e WARM="$WARM" -e DURATION="$DUR" \
    -e OUT=/runs/demo/op1_summary.json \
    k6 run /scripts/op1.js
  echo "== Xong! Báo cáo HTML chính chủ k6 lưu tại: nfr/runs/demo/k6_op1_report.html =="
else
  echo "Dùng: bash tools/demo_live.sh [baseline|op1]" >&2
  exit 1
fi
