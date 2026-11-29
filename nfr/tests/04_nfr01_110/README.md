# Bài 04 — `NFR-PERF-01` Tải cao điểm `110 req/s` (`04_nfr01_110`)

- **Vị trí báo cáo:** Mục `6.3` — Đánh giá `NFR-PERF-01` ở mức tải đỉnh (`110 req/s` ≈ `550` người dùng đồng thời).
- **Công cụ sử dụng:** `k6` (`04_nfr01_110.k6.js`) và `Vegeta` (`04_nfr01_110.vegeta.mjs`).

---

## 1. Mục tiêu & Ngưỡng đánh giá

Kiểm chứng ở mức tải cao điểm **`110 req/s`** trong **`300s`** (bằng `~79%` năng lực tối đa đo được của hệ thống) theo `OP-1`:
- Thời gian phản hồi `p95` của cả 3 nhóm `T1`, `T2`, `T3` có đạt **`NFR-PERF-01`** (`Goal ≤ 100 ms`, `Fail > 800 ms`) không?
- Tình trạng bỏ lượt (`dropped_iterations`) và mức hãm CPU cgroup (`nr_throttled`, `throttled_usec`) của container `1 vCPU` diễn biến thế nào?

---

## 2. Kịch bản & Thông số cấu hình

| Tham số | `k6` (`04_nfr01_110.k6.js`) | `Vegeta` (`04_nfr01_110.vegeta.mjs`) |
|---|---|---|
| **Mô hình phát tải** | `constant-arrival-rate` (`OP-1`) | `vegeta attack -rate=110/1s -redirects=-1` |
| **Warmup** | `10 req/s` trong `60s` (`maxVUs: 100`) | `10/s` trong `60s` |
| **Đo chính thức** | **`110 req/s`** trong **`300s`** (`preAllocatedVUs: 110`, `maxVUs: 400`) | **`110/s`** trong **`300s`** (`workers: 110`, `max-workers: 400`) |
| **Tổng request dự kiến** | `110 × 300 = 33.000 requests` | `33.000 requests` |
| **Ngân sách lỗi & bỏ lượt** | Lỗi tính `10.001 ms`; bỏ lượt ≤ `1%` | Lỗi tính `10.001 ms` |

> **Lưu ý Grafana (`VUs`):** Tương tự bài 02 và 03, ở `110 req/s` độ trễ `p95` vẫn ở mức `4–25 ms` nên phần lớn thời gian chỉ có `1–5` VUs đồng thời xử lý HTTP, còn pool `k6_vus_max` giữ tới `400` VU sẵn sàng phòng trường hợp server chậm đột biến.

---

## 3. Cách chạy trực tiếp (PowerShell tại `nfr/`)

```powershell
.\tools\run_demo.ps1 -UpOnly

# Chạy đủ 60s + 300s (~6 phút)
.\tools\run_demo.ps1 -Tool k6 -Test 04_nfr01_110

# Chạy nhanh khi demo (10s + 30s)
.\tools\run_demo.ps1 -Tool k6 -Test 04_nfr01_110 -Quick

# Chạy Vegeta đối chiếu (hỗ trợ -Quick: 10s + 30s)
.\tools\run_demo.ps1 -Tool vegeta -Test 04_nfr01_110 -Quick
```

---

## 4. Tóm tắt kết quả chính thức (3 lượt k6 + 3 lượt Vegeta)

- **k6 (`32.981–33.001 req/lượt`, `0` lỗi HTTP, lượt 3 bỏ `20/33.000 ≈ 0,06%`):**
  - `T1`: trung vị **`6,20 ms`** (**Vượt mục tiêu**, dư `794 ms`)
  - `T2`: trung vị **`24,70 ms`** (**Đạt mục tiêu**, dư `775 ms`)
  - `T3`: trung vị **`4,13 ms`** (**Vượt mục tiêu**, dư `796 ms`)
  - Tài nguyên PetClinic: CPU TB `35,8–40,6 %` (max `109,5 %` ở lượt 3), RAM max `339–362 MiB`, cgroup hãm CPU tăng lên `6,6–22,7 s`.
- **Vegeta đối chiếu (`33.000 req/lượt`, `0` lỗi):** Trung vị `p95` `T1 = 6,92 ms`, `T2 = 25,12 ms`, `T3 = 4,49 ms` (chênh k6 ≤ `0,73 ms`).
- **Kết luận chung `NFR-PERF-01` (gộp `55` + `110 req/s`):** **Đạt mục tiêu** (mức thấp nhất trong 6 tiêu chí là Đạt mục tiêu).

Chi tiết đầy đủ xem tại [`logs/result.md`](logs/result.md).
