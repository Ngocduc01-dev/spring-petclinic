# Bộ 5 bài test hiệu năng chính thức — Spring PetClinic

Thư mục này tổ chức lại gọn gàng đủ **5 bài đo chính thức** trong báo cáo (`Mục 6`), mỗi bài nằm trong một thư mục riêng gồm:
1. File kịch bản `k6` (`*.k6.js`)
2. File kịch bản `Vegeta` (`*.vegeta.mjs`)
3. File giải thích chi tiết (`README.md`: mục tiêu, cấu hình VUs/tốc độ/thời lượng, ngưỡng đánh giá, lệnh chạy)
4. Thư mục `logs/` chứa log chạy thật, JSON tổng hợp, `docker stats` và bảng kết quả của đúng bài đó.

---

## Tổng quan 5 bài đo

| Thư mục | Mục báo cáo | Mô hình & Thông số chuẩn | Kết quả chính thức |
| :--- | :--- | :--- | :--- |
| [01_baseline/](01_baseline/README.md) | 6.1 Đo nền | `constant-vus`: **`1 VU`**, `60s` nóng + `120s` đo (`~9,75 req/s`) | Trung vị `p95 = 5,46 ms`, `0` lỗi |
| [02_bench_20/](02_bench_20/README.md) | 6.2 Kiểm thử chuẩn | `constant-arrival-rate` (`OP-1`): **`20 req/s`**, `60s` + `300s` | `T1=4,61`, `T2=8,83`, `T3=5,89 ms`, `0` lỗi |
| [03_nfr01_55/](03_nfr01_55/README.md) | 6.3 `NFR-PERF-01` (Thường) | `constant-arrival-rate` (`OP-1`): **`55 req/s`**, `60s` + `300s` | `T1=4,25`, `T2=11,56`, `T3=4,72 ms`, `0` lỗi (**Đạt**) |
| [04_nfr01_110/](04_nfr01_110/README.md) | 6.3 `NFR-PERF-01` (Đỉnh) | `constant-arrival-rate` (`OP-1`): **`110 req/s`**, `60s` + `300s` | `T1=6,20`, `T2=24,70`, `T3=4,13 ms`, `0` lỗi (**Đạt mục tiêu**) |
| [05_nfr02_step/](05_nfr02_step/README.md) | 6.4 `NFR-PERF-02` (Quá tải) | `constant-arrival-rate` (`OP-1`): **`60 → 240 req/s`**, `60s`/bậc | Trung vị **`140 req/s`** (~700 users, **Chấp nhận được**) |

---

## Lưu ý nhanh về `VUs` trên Grafana khi xem live

- **Ở bài `01_baseline` (`constant-vus: 1`):** `1 VU` lặp liên tục 10 thao tác + `sleep(1)` nên biểu đồ `k6_vus` giữ phẳng ở **`1`**.
- **Ở các bài `02`–`05` (`constant-arrival-rate` — mô hình mở):** không có `sleep` và mỗi request PetClinic chỉ mất `~3–5 ms`. Ở `20 req/s`, hơn `90%` thời gian không có request nào đang chờ xử lý, nên đồng hồ `k6_vus` thường báo `0–1`, trong khi pool **`k6_vus_max`** vẫn cấp sẵn `30–120` VUs đứng chờ. Khi đẩy tải vượt `150 req/s` ở bài `05_nfr02_step`, lúc server nghẽn sẽ thấy `k6_vus` bật lên hàng trăm VUs.

## Chạy nhanh (PowerShell tại `nfr/`)

```powershell
# 1. Bật sẵn PetClinic + Prometheus + Pushgateway + Grafana
.\tools\run_demo.ps1 -UpOnly

# 2. Chọn bất kỳ bài nào để chạy (-Quick để rút gọn còn 1–2 phút khi demo)
.\tools\run_demo.ps1 -Tool k6 -Test 01_baseline
.\tools\run_demo.ps1 -Tool k6 -Test 03_nfr01_55 -Quick
.\tools\run_demo.ps1 -Tool vegeta -Test 04_nfr01_110 -Quick
```
