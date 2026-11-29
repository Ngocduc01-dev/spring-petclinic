# Hướng dẫn Demo trên lớp (≤ 5 phút) — 5 bài chính thức với k6 & Vegeta trên Grafana

Bộ demo đã chuẩn bị sẵn **5 script `k6`** (`nfr/tools/demo/k6/`) và **5 script `Vegeta`** (`nfr/tools/demo/vegeta/`) tương ứng đủ 5 bài đo chính thức, cấu hình sẵn tham số chuẩn và đẩy số liệu **thời gian thực** lên **Grafana**. Khi trình bày, bạn chỉ cần chạy 1 lệnh và mở trình duyệt xem các chỉ số chạy trực tiếp trên dashboard.

---

## 1. Bảng 10 script đã dựng sẵn (5 `k6` + 5 `Vegeta`)

| Mã bài (`-Test`) | Nội dung | Script `k6` (`tools/demo/k6/`) | Script `Vegeta` (`tools/demo/vegeta/`) | Tham số chuẩn dựng sẵn |
| :--- | :--- | :--- | :--- | :--- |
| `01_baseline` | Đo nền 1 người dùng | `01_baseline.js` | `01_baseline.mjs` | `1 VU` (`constant-vus`) / `1 worker` `10 req/s`, `60s` nóng + `120s` đo |
| `02_bench_20` | Kiểm thử chuẩn (`20 req/s`) | `02_bench_20.js` | `02_bench_20.mjs` | `OP-1`, `20 req/s`, `60s` nóng + `300s` đo |
| `03_nfr01_55` | `NFR-PERF-01` Tải thường | `03_nfr01_55.js` | `03_nfr01_55.mjs` | `OP-1`, `55 req/s`, `60s` nóng + `300s` đo |
| `04_nfr01_110` | `NFR-PERF-01` Tải đỉnh | `04_nfr01_110.js` | `04_nfr01_110.mjs` | `OP-1`, `110 req/s`, `60s` nóng + `300s` đo |
| `05_nfr02_step` | `NFR-PERF-02` Bậc thang | `05_nfr02_step.js` | `05_nfr02_step.mjs` | `OP-1`, `60 → 240 req/s` (19 bậc × `60s`) |

---

## 2. Quy trình chạy demo tại `E:\Code\spring-petclinic\nfr` (PowerShell)

### Bước 1: Bật sẵn hệ thống & mở Dashboard trước khi thuyết trình
```powershell
.\tools\run_demo.ps1 -UpOnly
```
Mở sẵn các tab trình duyệt (không cần đăng nhập):
- **Dashboard 1 (`k6` — đúng thông số NFR `1 VU / 120s / T1-T2-T3`):** `http://localhost:3000/d/petclinic-k6-live`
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
  *(Bạn cũng có thể chạy trực tiếp từng script Vegeta bất kỳ bằng `node .\tools\demo\vegeta\04_nfr01_110.mjs` nếu muốn chạy đúng thời lượng chuẩn `60s + 300s`.)*

---

## 3. Tắt stack demo sau khi trình bày xong
```powershell
docker compose --profile demo down
```
