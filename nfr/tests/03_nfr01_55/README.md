# Bài 03 — `NFR-PERF-01` Tải bình thường `55 req/s` (`03_nfr01_55`)

- **Vị trí báo cáo:** Mục `6.3` — Đánh giá `NFR-PERF-01` ở mức tải bình thường (`55 req/s` ≈ `275` người dùng đồng thời).
- **Công cụ sử dụng:** `k6` (`03_nfr01_55.k6.js`) và `Vegeta` (`03_nfr01_55.vegeta.mjs`).

---

## 1. Mục tiêu & Ngưỡng đánh giá

Kiểm chứng xem ở mức tải bình thường **`55 req/s`** duy trì liên tục **`300s`** theo hồ sơ `OP-1`, độ trễ `p95` của cả 3 nhóm giao dịch (`T1`, `T2`, `T3`) có đạt chuẩn **`NFR-PERF-01`** hay không:

- **Vượt mục tiêu (Stretch):** `p95 ≤ 10 ms`
- **Đạt mục tiêu (Goal):** `p95 ≤ 100 ms`
- **Không đạt (Fail):** `p95 > 800 ms` hoặc sai số/bỏ lượt vượt chuẩn
- **Sống sót (Survival):** `≤ 10.000 ms`

*(Yêu cầu lỗi được quy đổi `10.001 ms` theo đặc tả `spec/NFR-PERF.md`.)*

---

## 2. Kịch bản & Thông số cấu hình

| Tham số | `k6` (`03_nfr01_55.k6.js`) | `Vegeta` (`03_nfr01_55.vegeta.mjs`) |
|---|---|---|
| **Mô hình phát tải** | `constant-arrival-rate` (`OP-1`) | `vegeta attack -rate=55/1s -redirects=-1` |
| **Warmup** | `10 req/s` trong `60s` (`maxVUs: 100`) | `10/s` trong `60s` |
| **Đo chính thức** | **`55 req/s`** trong **`300s`** (`preAllocatedVUs: 55`, `maxVUs: 200`) | **`55/s`** trong **`300s`** (`workers: 55`, `max-workers: 200`) |
| **Tổng request dự kiến** | `55 × 300 = 16.500 requests` | `16.500 requests` |
| **Tỉ lệ nhóm `OP-1`** | `T1 = 74,3%`, `T2 = 15,2%`, `T3 = 10,5%` | Giống `OP-1` (`74.3 / 15.2 / 10.5%`) |

> **Lưu ý khi xem live trên Grafana:** Vì dùng `constant-arrival-rate` và thời gian xử lý mỗi request ở `55 req/s` vẫn rất thấp (`~4–12 ms`), số VU *đang active tức thời* (`k6_vus`) thường dao động quanh `0–2`, còn `k6_vus_max` giữ pool cấp sẵn (`65` -> `200`). Để xác nhận đúng bài đang chạy `55 req/s`, hãy xem panel **Request Rate (`http_reqs`)** (đúng `55/s`).

---

## 3. Cách chạy trực tiếp (PowerShell tại `nfr/`)

```powershell
.\tools\run_demo.ps1 -UpOnly

# Chạy đủ 60s + 300s (~6 phút)
.\tools\run_demo.ps1 -Tool k6 -Test 03_nfr01_55

# Chạy nhanh khi demo (10s + 30s)
.\tools\run_demo.ps1 -Tool k6 -Test 03_nfr01_55 -Quick

# Đối chiếu bằng Vegeta
.\tools\run_demo.ps1 -Tool vegeta -Test 03_nfr01_55 -Quick
```

---

## 4. Tóm tắt kết quả chính thức (3 lượt k6 + 3 lượt Vegeta)

- **k6 (`16.500–16.501 req/lượt`, `0` lỗi, `0` bỏ lượt):**
  - `T1`: trung vị **`4,25 ms`** (**Vượt mục tiêu**, còn dư `796 ms` cho mạng so với ngưỡng `800 ms`)
  - `T2`: trung vị **`11,56 ms`** (**Đạt mục tiêu**, còn dư `788 ms`)
  - `T3`: trung vị **`4,72 ms`** (**Vượt mục tiêu**, còn dư `795 ms`)
  - Tài nguyên PetClinic: CPU TB `17,9–19,5 %` (max `78,0 %`), RAM max `320–332 MiB`, thời gian bị hãm CPU cgroup chỉ `3,3–4,0 s` trên `300 s`.
- **Vegeta đối chiếu (`16.500 req/lượt`, `0` lỗi):** Trung vị `p95` `T1 = 4,38 ms`, `T2 = 11,80 ms`, `T3 = 4,56 ms` (khớp k6, chênh ≤ `0,23 ms`).
- **Kết luận mức `55 req/s`:** **Đạt mục tiêu**.

Chi tiết đầy đủ xem tại [`logs/result.md`](logs/result.md).
