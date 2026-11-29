# Kiểm thử phi chức năng: hiệu năng chịu tải của Spring PetClinic

Phần làm tuần 13 của nhóm. Cách làm giống bài unit test Ceres: công cụ lấy dữ kiện và đo, LLM viết yêu cầu và kịch bản, công cụ chấm. Mã nguồn ứng dụng là chính repo này (commit gốc `500158f`), thư mục `nfr/` chỉ chứa phần kiểm thử, không sửa code của app.

## Có gì trong này

```
nfr/
  spec/NFR-PERF.md        2 yêu cầu NFR-PERF-01, NFR-PERF-02 (v1.3, Planguage)
  docs/                   nghiên cứu, báo cáo cuối (BAO_CAO_TUAN_13.md) & API docs (endpoints.html, swagger.html, openapi.json)
  monitoring/             cấu hình Prometheus + Pushgateway + 3 Grafana dashboard (k6-live, http-latency, vegeta-live)
  docker-compose.yml      PetClinic 1 vCPU / 1 GiB, k6 & Vegeta 1 vCPU / 512 MiB; profile "demo" thêm Pushgateway (:9091), Prometheus (:9090) & Grafana (:3000)
  docker/                 Dockerfile build PetClinic & Vegeta 12.13.0
  tests/                  5 thư mục bài test chính thức (01_baseline..05_nfr02_step), mỗi bài gồm k6 + Vegeta + README + logs/
  tools/                  script đo nền, OP-1, Vegeta, chấm và run_demo.ps1
  context/                ngữ cảnh trích từ mã nguồn & /actuator/mappings
  operations/             17 file mô tả chi tiết từng endpoint
  prompts/                prompt chung (Phase 4)
  runs/                   kết quả đo nền (baseline/), đo từng thao tác (ops/), kiểm thử LLM (llm/)
  results/duc/            bộ kết quả đo chính thức 3 lần đầy đủ (k6 OP-1 + Vegeta) trên máy chuẩn 4 CPU / 8 GB RAM
  HUONG_DAN_DO.md         hướng dẫn chạy đầy đủ (~3 giờ) trên Windows + Docker
  HUONG_DAN_DEMO.md       hướng dẫn demo trực tiếp ≤ 5 phút với Grafana Live Dashboard (:3000)
```

## Kết quả chính thức (máy chuẩn 4 luồng CPU / 8 GB RAM, `results/duc/`)

- **Đo nền (1 người dùng, `120 s` sau `60 s` làm nóng):** trung vị `p50 = 2,72 ms`, `p95 = 5,46 ms`, `0` lỗi (`1.170` reqs/lần).
- **Kiểm thử chuẩn (`20 req/s`, `OP-1`, `300 s`):** trung vị `p95` `T1 = 4,61 ms`, `T2 = 8,83 ms`, `T3 = 5,89 ms`, `0` lỗi.
- **`NFR-PERF-01` (55 & 110 req/s, ngưỡng đạt `< 800 ms`):** **Đạt mục tiêu** (`p95` chậm nhất là `24,70 ms` ở nhóm tìm kiếm `T2` tại `110 req/s`, `0` lỗi).
- **`NFR-PERF-02` (bậc thang `60 → 240 req/s`):** năng lực `140 / 110 / 140 req/s`, trung vị **`140 req/s`** (≈ `700` người dùng) → **Chấp nhận được (không ổn định 1/3)**.
- **Đối chứng `Vegeta 12.13.0` (`20 / 55 / 110 req/s`):** `9/9` lượt `0` lỗi, chênh `p95` so với `k6 1.5.0` dưới `1 ms` (`-0,36` đến `+0,73 ms`).
- **Kiểm tự động kịch bản LLM sinh (Phase 4, `runs/llm/check.md`):** `3/3` lần chạy đạt kiểm tĩnh.

## Demo trực tiếp (`Prometheus + Pushgateway + Grafana` + `API Docs`)

1. Bật sẵn stack demo và 3 Grafana dashboard: `.\tools\run_demo.ps1 -UpOnly`
2. Chạy bất kỳ bài nào trong **5 script k6 + 5 script Vegeta** (`01_baseline`, `02_bench_20`, `03_nfr01_55`, `04_nfr01_110`, `05_nfr02_step`):
   - Đúng thông số chuẩn: `.\tools\run_demo.ps1 -Tool k6 -Test 01_baseline`
   - Demo nhanh trên lớp (`-Quick`): `.\tools\run_demo.ps1 -Tool k6 -Test 04_nfr01_110 -Quick` hoặc `-Tool vegeta`
3. Xem trực tiếp trên Grafana (`http://localhost:3000`):
   - `petclinic-k6-live`: chứng minh `VUs`, thời lượng đo `120 s`, `req/s`, `p95` vs `800 ms`, `T1/T2/T3`.
   - `petclinic-http-latency`: latency chuẩn APM (`Avg/p50/p95/p99/Max`, timing phases, `GET/POST`, `200/302`, từng endpoint).
   - `petclinic-vegeta-live`: đối chứng Vegeta theo thời gian thực (`RPS`, `p50/p95/p99`, `T1/T2/T3`, từng endpoint).
4. Mở `nfr/docs/endpoints.html` hoặc `nfr/docs/swagger.html` để trình bày danh sách API & schema. Chi tiết xem [HUONG_DAN_DEMO.md](HUONG_DAN_DEMO.md).
