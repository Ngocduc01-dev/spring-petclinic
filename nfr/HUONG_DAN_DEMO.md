# Hướng dẫn Demo trên lớp (≤ 5 phút) — 5 bài chính thức với k6 & Vegeta trên Grafana

Bộ demo được tổ chức gọn thành **5 thư mục bài đo trong `nfr/tests/`**, mỗi thư mục chứa đủ: kịch bản `k6` (`*.k6.js`), kịch bản `Vegeta` (`*.vegeta.mjs`), tài liệu giải thích (`README.md`) và toàn bộ log thực tế (`logs/`). Khi trình bày, bạn chỉ cần chạy `run_demo.ps1` và mở Grafana xem các chỉ số theo thời gian thực.

---

## 1. Bảng 5 thư mục test đã chuẩn bị sẵn (`nfr/tests/`)

| Mã bài (`-Test`) | Nội dung | Script `k6` (`tests/<test>/`) | Script `Vegeta` (`tests/<test>/`) | Tham số chuẩn dựng sẵn |
| :--- | :--- | :--- | :--- | :--- |
| `01_baseline` | Đo nền 1 người dùng | `01_baseline.k6.js` | `01_baseline.vegeta.mjs` | `1 VU` (`constant-vus`) / `1 worker` `10 req/s`, `60s` nóng + `120s` đo |
| `02_bench_20` | Kiểm thử chuẩn (`20 req/s`) | `02_bench_20.k6.js` | `02_bench_20.vegeta.mjs` | `OP-1`, `20 req/s`, `60s` nóng + `300s` đo |
| `03_nfr01_55` | `NFR-PERF-01` Tải thường | `03_nfr01_55.k6.js` | `03_nfr01_55.vegeta.mjs` | `OP-1`, `55 req/s`, `60s` nóng + `300s` đo |
| `04_nfr01_110` | `NFR-PERF-01` Tải đỉnh | `04_nfr01_110.k6.js` | `04_nfr01_110.vegeta.mjs` | `OP-1`, `110 req/s`, `60s` nóng + `300s` đo |
| `05_nfr02_step` | `NFR-PERF-02` Bậc thang | `05_nfr02_step.k6.js` | `05_nfr02_step.vegeta.mjs` | `OP-1`, `60 → 240 req/s` (19 bậc × `60s`) |

*(Lưu ý: ở bài `02`–`05` dùng `constant-arrival-rate` không `sleep()`, vì response chỉ mất ~4 ms nên đồng hồ `k6_vus` thường báo `0–1` trong khi `k6_vus_max` vẫn cấp sẵn pool VU; xem panel **`req/s`** và giải thích chi tiết trong từng `tests/<test>/README.md`.)*

---

## 2. Quy trình chạy demo tại `E:\Code\spring-petclinic\nfr` (PowerShell)

### Bước 1: Bật sẵn hệ thống & mở Dashboard trước khi thuyết trình
```powershell
.\tools\run_demo.ps1 -UpOnly
```
Mở sẵn các tab trình duyệt (không cần đăng nhập):
- **Dashboard 1 (`k6` — đúng thông số NFR `VUs / 120s / req/s / T1-T2-T3`):** `http://localhost:3000/d/petclinic-k6-live`
- **Dashboard 2 (`k6` — Latency chuẩn APM `Avg/p50/p95/p99/Max`, chia theo `GET/POST` & endpoint):** `http://localhost:3000/d/petclinic-http-latency`
- **Dashboard 3 (`Vegeta` — RPS, Latency `p50/p95/p99`, `T1/T2/T3`, từng endpoint):** `http://localhost:3000/d/petclinic-vegeta-live`
- **API Docs (18 endpoints):** mở file `nfr/docs/endpoints.html` hoặc `nfr/docs/swagger.html`

### Bước 2: Chọn 1 vài bài để chạy live và chỉ xem trên Grafana
- **Chạy với đúng thông số chuẩn** (ví dụ Đo nền đúng `1 VU`, `60s + 120s` = 3 phút):
  ```powershell
  .\tools\run_demo.ps1 -Tool k6 -Test 01_baseline
  ```
- **Hoặc bật cờ `-Quick` để rút ngắn thời gian khi demo các bài `300s` / bậc thang trên lớp (~1–2 phút):**
  ```powershell
  # Demo tải đỉnh 110 req/s bằng k6 (15s nóng + 60s đo)
  .\tools\run_demo.ps1 -Tool k6 -Test 04_nfr01_110 -Quick

  # Demo đối chứng tải đỉnh 110 req/s bằng Vegeta (15s nóng + 60s đo)
  .\tools\run_demo.ps1 -Tool vegeta -Test 04_nfr01_110 -Quick

  # Demo bài bậc thang 60 -> 160 req/s bằng k6 thấy rõ điểm gãy CPU ở 150 req/s (~2 phút)
  .\tools\run_demo.ps1 -Tool k6 -Test 05_nfr02_step -Quick
  ```
  *(Bạn cũng có thể chạy trực tiếp từng script Vegeta bất kỳ bằng `node .\tests\04_nfr01_110\04_nfr01_110.vegeta.mjs` nếu muốn chạy đúng thời lượng chuẩn `60s + 300s`.)*

---

## 3. Tắt stack demo sau khi trình bày xong
```powershell
docker compose --profile demo down
```
