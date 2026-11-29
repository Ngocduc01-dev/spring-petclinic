# Kết quả đo nền 1 người dùng (`01_baseline`) — 3 lượt k6

- **Ngày đo:** `2026-11-28T02:21:54+07:00`
- **Cấu hình máy (`machine.txt`):** `12th Gen Intel(R) Core(TM) i5-12500H`, `15.7 GB RAM`, `Docker 29.8.0, VM: 16 CPU, 8185057280 bytes`, `Docker Compose v5.5.1`.
- **Giới hạn container SUT:** Spring PetClinic `1 vCPU / 1 GiB`.
- **Cấu hình k6:** `1 VU`, warmup `60s` + measure `120s`.

## 1. Độ trễ theo từng endpoint (trung vị 3 lượt, pha đo)

| Trang / thao tác | p50 (ms) | p90 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Số mẫu/lần |
|---|---|---|---|---|---|---|
| `/` | 2,20 | 2,65 | 3,17 | 4,17 | 6,07 | 117 |
| `/owners/find` | 2,24 | 2,82 | 3,54 | 5,02 | 5,86 | 117 |
| `/owners?lastName=` | 5,39 | 6,94 | 7,50 | 8,10 | 9,57 | 117 |
| `/owners?lastName=Davis` | 3,32 | 4,36 | 4,78 | 5,40 | 5,83 | 117 |
| `/owners/1` | 2,78 | 3,57 | 3,90 | 5,15 | 5,17 | 117 |
| `/owners/6` | 2,78 | 3,56 | 4,05 | 4,95 | 5,22 | 117 |
| `/vets.html` | 2,49 | 3,13 | 3,74 | 4,76 | 5,17 | 117 |
| `/vets` | 0,93 | 1,15 | 1,24 | 1,45 | 1,52 | 117 |
| `visit_form` | 2,79 | 3,53 | 3,91 | 4,71 | 5,08 | 117 |
| `visit_submit` | 3,44 | 4,35 | 4,58 | 5,08 | 5,38 | 117 |
| **Tất cả (pha đo)** | **2,72** | **4,83** | **5,46** | **6,99** | **10,14** | **1170** |

## 2. Tổng hợp 3 lượt chạy & Tài nguyên (`docker stats` 2s/lần)

| Lần | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Số yêu cầu | Lỗi | Checks đạt |
|---|---|---|---|---|---|---|---|
| 1 | 2,66 | 5,25 | 6,64 | 10,14 | 1170 | 0,00 % | 100,00 % |
| 2 | 2,72 | 5,59 | 6,99 | 11,70 | 1170 | 0,00 % | 100,00 % |
| 3 | 2,73 | 5,46 | 7,12 | 8,27 | 1170 | 0,00 % | 100,00 % |

| Lần | Pha | PetClinic CPU TB / max | PetClinic RAM max (MiB) | k6 CPU TB / max | k6 RAM max (MiB) |
|---|---|---|---|---|---|
| 1 | làm nóng | 16,91 / 54,22 % | 282,20 | 0,74 / 1,12 % | 13,06 |
| 1 | đo | 6,76 / 14,84 % | 301,20 | 0,67 / 0,93 % | 14,96 |
| 2 | làm nóng | 11,19 / 24,35 % | 285,10 | 0,75 / 1,03 % | 13,51 |
| 2 | đo | 5,87 / 16,49 % | 315,40 | 0,79 / 1,51 % | 14,90 |
| 3 | làm nóng | 13,41 / 43,78 % | 285,20 | 0,82 / 1,77 % | 13,57 |
| 3 | đo | 6,88 / 19,55 % | 302,00 | 0,68 / 0,93 % | 14,41 |

## 3. Tệp log đính kèm trong `logs/`

- `machine.txt` — thông số phần cứng & Docker host.
- `summary_1.json` .. `summary_3.json` — JSON tổng hợp từng lượt k6.
- `stats_1.csv` .. `stats_3.csv` — log `docker stats` chu kỳ `2s`.
- `time_1.txt` .. `time_3.txt` — mốc thời gian `k6_start` / `k6_end`.
- *(Nguồn gốc lưu trữ: `../../../runs/baseline/`.)*
