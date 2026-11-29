# Hướng dẫn Demo trên lớp (≤ 5 phút) — Live Grafana + Prometheus + API Docs

Tài liệu này hướng dẫn bật bộ công cụ live dashboard thật (`Prometheus + Grafana + k6`) khi demo trên lớp, đồng thời đối chiếu với API Docs và số liệu đã đo.

---

## 1. Kiến trúc công cụ khi demo (`--profile demo`)

- **Khi đo chính thức (`run_op1.sh`):** Không bật Prometheus/Grafana để tránh giành CPU với PetClinic trên máy `4 CPU / 8 GB RAM`.
- **Khi demo trước lớp (`demo_live.ps1` / `demo_live.sh`):** Bật cặp **Prometheus 2.55.1 + Grafana 11.3.1** (đã cài sẵn dashboard `petclinic-k6-live.json`), đẩy metric từ `k6 1.5.0` sang theo từng giây qua `-o experimental-prometheus-rw`.
- Ngoài ra vẫn mở song song:
  - **Grafana Dashboard 1 (NFR Proof — mặc định):** `http://localhost:3000/d/petclinic-k6-live` *(VUs, 120s measure, req/s, p95 vs 800ms, T1/T2/T3)*
  - **Grafana Dashboard 2 (HTTP Latency & Request Breakdown):** `http://localhost:3000/d/petclinic-http-latency` *(Avg/p50/p95/p99/Max, Timing Phases TTFB/Sending/Receiving, `GET` vs `POST`, `200` vs `302`, bảng chi tiết từng endpoint, Network I/O)*
  - **k6 Web Dashboard:** `http://localhost:5665` *(hiển thị khi k6 đang chạy)*
  - **API Docs (`18` endpoints + schemas + seed data):** `nfr/docs/endpoints.html` hoặc `nfr/docs/swagger.html`

---

## 2. Chạy demo trực tiếp (~1,5 đến 3 phút)

Mở **PowerShell** tại `E:\Code\spring-petclinic\nfr` (đảm bảo Docker Desktop đang chạy):

### Kịch bản A: Demo đúng bài Đo nền (`1 VU`, `60s` làm nóng + `120s` đo = 3 phút)
```powershell
.\tools\demo_live.ps1 baseline
```
Mở trình duyệt **`http://localhost:3000`** để giảng viên xem trực tiếp trên **Grafana**:
- **Số người dùng ảo (`VUs`):** giữ đúng mức **`1`** xuyên suốt.
- **Thời gian pha đo:** hiển thị đúng **`120 s`** (tách rõ sau `60 s` làm nóng trên biểu đồ tốc độ theo pha).
- **Tốc độ gửi:** khoảng **`9,75 req/s`** (`1.170` requests trong `120 s`).
- **Độ trễ `p95` & tỷ lệ đạt:** `p95` chỉ vài `ms` (`< 800 ms`), `100%` check đạt (`0%` lỗi).

### Kịch bản B: Demo nhanh `OP-1` ở tải đỉnh `110 req/s` (`15s` làm nóng + `60s` đo = 75 giây)
```powershell
.\tools\demo_live.ps1 op1
```
Trên **Grafana** (`http://localhost:3000`) sẽ thấy:
- `k6` giữ tốc độ **`110 req/s`** bằng mô hình mở.
- Biểu đồ `p95` tách rõ 3 nhóm `T1 (GET trang)`, `T2 (GET /owners tìm)`, `T3 (POST lưu)` đều nằm dưới vạch đỏ `800 ms`.
- Bảng dưới cùng liệt kê `p95` và số request của từng endpoint.

*(Nếu chạy bằng Git Bash trên Windows: dùng `E:\GIT\Git\bin\bash.exe tools/demo_live.sh baseline` hoặc `op1`.)*

---

## 3. Tắt stack demo sau khi trình bày xong
```powershell
docker compose --profile demo down
```
