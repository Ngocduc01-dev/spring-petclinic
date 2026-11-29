# Bài 01 — Đo nền 1 người dùng (`01_baseline`)

- **Vị trí báo cáo:** Mục `6.1` — Đo nền 1 người dùng.
- **Công cụ chính:** `k6` (`01_baseline.k6.js`) — kèm kịch bản `Vegeta` tương đương 1 worker tuần tự (`01_baseline.vegeta.mjs`) để demo đối chiếu.

---

## 1. Mục tiêu

- Xác định thời gian phản hồi nền (baseline latency) và mức tiêu thụ CPU/RAM của Spring PetClinic (`1 vCPU / 1 GiB`) khi **không có tranh chấp đồng thời** (chỉ 1 người dùng truy cập tuần tự).
- Là cơ sở phân tách: khi tăng tải lên `20`, `55`, `110 req/s`, độ trễ tăng thêm bao nhiêu là do xếp hàng/tranh chấp CPU chứ không phải bản chất câu truy vấn chậm.

---

## 2. Kịch bản & Thông số cấu hình

| Tham số | `k6` (`01_baseline.k6.js`) | `Vegeta` (`01_baseline.vegeta.mjs`) |
|---|---|---|
| **Executor / Mô hình** | `constant-vus` (mô hình đóng) | `rate = 10/s`, `workers = 1`, `maxWorkers = 1` |
| **Số VUs** | **`1 VU`** suốt pha làm nóng & pha đo | 1 worker tuần tự (không theo redirect) |
| **Làm nóng (`WARM`)** | `60s` (`__ENV.WARM`) | `60s` |
| **Đo chính thức (`DURATION`)** | `120s` (`__ENV.DURATION`) | `120s` |
| **Luồng 10 thao tác / vòng** | 8 `GET` (`/`, `/owners/find`, `/owners?lastName=`, `/owners?lastName=Davis`, `/owners/1`, `/owners/6`, `/vets.html`, `/vets`) + `visit_form` + `POST visit_submit` + `sleep(1)` | 10 endpoint tương đương theo tỉ trọng đều |
| **Ngưỡng kiểm tra (`thresholds`)** | `http_req_duration{scenario:measure}: p(95)<800`, `checks{scenario:measure}: rate>0.99` | Kiểm tra HTTP 200/302 (`redirects = -1`) |

> **Ghi chú về `k6_vus` trên Grafana:** Đây là bài duy nhất dùng **`constant-vus: 1`**, nên trên biểu đồ `k6_vus` (dashboard `PetClinic — k6 Live`), đường VUs luôn giữ phẳng đúng **`1`** và thông lượng ổn định ở **`~9,75 req/s`** (`1170` requests / `120s`).

---

## 3. Cách chạy trực tiếp (PowerShell tại `nfr/`)

```powershell
# Đảm bảo stack đã lên (PetClinic + Prometheus + Pushgateway + Grafana)
.\tools\run_demo.ps1 -UpOnly

# Chạy đầy đủ (60s warmup + 120s measure ≈ 3 phút)
.\tools\run_demo.ps1 -Tool k6 -Test 01_baseline

# Chạy nhanh khi demo (10s warmup + 30s measure)
.\tools\run_demo.ps1 -Tool k6 -Test 01_baseline -Quick

# Chạy bằng Vegeta để đối chiếu
.\tools\run_demo.ps1 -Tool vegeta -Test 01_baseline -Quick
```

- Dashboard theo dõi live: `http://localhost:3000/d/petclinic-k6-live` và `http://localhost:3000/d/petclinic-http-latency`.

---

## 4. Tóm tắt kết quả chính thức (3 lượt đo k6)

- **Máy đo (`logs/machine.txt`):** Intel i5-12500H, `15,7 GB RAM`, Docker `29.8.0` (`16 CPU`), container PetClinic giới hạn `1 vCPU / 1 GiB`.
- **Tổng số yêu cầu:** `1170 req / lượt` (`~9,75 req/s`), **`0,00%` lỗi**, **`100,00%` checks đạt**.
- **Độ trễ trung vị toàn pha đo:** `p50 = 2,72 ms`, `p95 = 5,46 ms`, `p99 = 6,99 ms`, `max = 10,14 ms`.
- **Tài nguyên pha đo (3 lượt):** PetClinic CPU TB `5,87–6,88 %` (`max 19,55 %`), RAM `301,20–315,40 MiB`.

Chi tiết từng lượt và từng endpoint xem tại [`logs/result.md`](logs/result.md).
