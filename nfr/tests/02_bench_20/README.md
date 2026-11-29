# Bài 02 — Kiểm thử chuẩn `20 req/s` (`02_bench_20`)

- **Vị trí báo cáo:** Mục `6.2` — Kiểm thử chuẩn theo hồ sơ vận hành `OP-1`.
- **Công cụ sử dụng:** `k6` (`02_bench_20.k6.js`) và `Vegeta` (`02_bench_20.vegeta.mjs` đối chứng độc lập).

---

## 1. Mục tiêu

- Xác minh hệ thống chạy đúng và ổn định dưới tải nhẹ **`20 req/s`** (~`100` người dùng đồng thời quy đổi theo `OP-1`: `5s/req/user`) trong **`300s`**.
- Thiết lập đường chuẩn (`rt_T1`, `rt_T2`, `rt_T3`) theo đúng tỉ lệ nghiệp vụ `OP-1` (`74,3%` T1 duyệt/mở form, `15,2%` T2 tìm kiếm, `10,5%` T3 ghi dữ liệu POST) trước khi tăng lên `55` và `110 req/s`.

---

## 2. Kịch bản & Thông số cấu hình

| Tham số | `k6` (`02_bench_20.k6.js`) | `Vegeta` (`02_bench_20.vegeta.mjs`) |
|---|---|---|
| **Executor / Mô hình** | `constant-arrival-rate` (mô hình mở `OP-1`) | `vegeta attack -rate=20/1s -redirects=-1` |
| **Giai đoạn làm nóng (`WARM`)** | `10 req/s` trong `60s` (`preAllocatedVUs: 10`, `maxVUs: 100`) | `10/s` trong `60s` |
| **Giai đoạn đo (`DURATION`)** | **`20 req/s`** trong **`300s`** (`preAllocatedVUs: 20`, `maxVUs: 100`) | **`20/s`** trong **`300s`** (`workers: 20`, `max-workers: 100`) |
| **Tổng request dự kiến (pha đo)** | `20 × 300 = 6.000 requests` | `6.000 requests` |
| **Chỉ số thu thập** | `rt_T1`, `rt_T2`, `rt_T3`, `bad_requests`, `dropped_iterations` | `p95` cho `T1`, `T2`, `T3`, thông lượng, tỉ lệ lỗi |

> **Giải thích tại sao Grafana chỉ thấy `k6_vus = 0–1` ở bài này:**  
> Vì `02_bench_20` dùng **mô hình mở (`constant-arrival-rate`)** — k6 tự phát đúng **`20 req/s`** bất chấp response nhanh hay chậm, và không có `sleep()`. Mỗi request PetClinic chỉ mất `~4 ms`, nghĩa là tổng thời gian server thực sự bận trong mỗi giây chỉ là `20 × 4 ms = 80 ms` (`8%`). Do `92%` thời gian còn lại không có request nào đang đợi, đồng hồ `k6_vus` (số VU *đang active*) gần như lúc nào cũng là **`0` hoặc `1`**, trong khi `k6_vus_max` (`10 + 20 = 30` ở pha warmup/measure, max `100`) vẫn đứng sẵn làm hồ chứa VU dự phòng. Thông lượng thực vẫn đạt chuẩn `20 req/s` (`6.000` reqs / `300s`).

---

## 3. Cách chạy trực tiếp (PowerShell tại `nfr/`)

```powershell
.\tools\run_demo.ps1 -UpOnly

# Chạy chuẩn k6 (60s + 300s ≈ 6 phút)
.\tools\run_demo.ps1 -Tool k6 -Test 02_bench_20

# Chạy nhanh khi demo (10s + 30s)
.\tools\run_demo.ps1 -Tool k6 -Test 02_bench_20 -Quick

# Chạy Vegeta đối chiếu
.\tools\run_demo.ps1 -Tool vegeta -Test 02_bench_20 -Quick
```

- Dashboard k6: `http://localhost:3000/d/petclinic-k6-live` và `http://localhost:3000/d/petclinic-http-latency`.
- Dashboard Vegeta: `http://localhost:3000/d/petclinic-vegeta-live`.

---

## 4. Tóm tắt kết quả chính thức (3 lượt k6 + 3 lượt Vegeta)

- **Cấu hình (`logs/machine.txt`, `logs/docker_limit.txt`):** Intel i5-12450H, `.wslconfig`: `4 CPU / 8 GB RAM`, Docker `29.9.3`, PetClinic `1 vCPU`.
- **k6 (3 lượt, `6.000–6.001 req/lượt`, `0` lỗi):** Trung vị `p95` `T1 = 4,61 ms`, `T2 = 8,83 ms`, `T3 = 5,89 ms`; CPU PetClinic TB `8,7–9,2 %`, CPU k6 max `2,0–2,2 %`.
- **Vegeta đối chiếu (3 lượt, `6.000 req/lượt`, `0` lỗi):** Trung vị `p95` `T1 = 4,40 ms`, `T2 = 8,97 ms`, `T3 = 5,53 ms` (chênh với k6 dưới `0,36 ms`).

Chi tiết đầy đủ xem tại [`logs/result.md`](logs/result.md).
