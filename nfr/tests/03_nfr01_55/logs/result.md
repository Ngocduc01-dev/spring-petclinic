# Kết quả `NFR-PERF-01` tải bình thường `55 req/s` (`03_nfr01_55`) — k6 & Vegeta

- **Cấu hình chuẩn (`machine.txt`, `docker_limit.txt`):** `i5-12450H`, `.wslconfig`: `4 CPU / 8 GB RAM`, Docker `29.9.3`, PetClinic giới hạn `1 vCPU`, k6 `OP-1` `55 req/s` trong `300s`.
- **Thang `NFR-PERF-01` (`p95`, lỗi = `10.001 ms`):** Stretch `≤ 10 ms` / Goal `≤ 100 ms` / Fail `> 800 ms` / Survival `≤ 10.000 ms`.

## 1. Kết quả k6 (`1.5.0`, 3 lượt)

| Loại | Lần 1 (ms) | Lần 2 (ms) | Lần 3 (ms) | Trung vị (ms) | Mức đạt | Còn dư cho mạng (ms) |
|---|---|---|---|---|---|---|
| T1 | 4,20 | 4,25 | 4,27 | **4,25** | Vượt mục tiêu | 796 |
| T2 | 12,02 | 11,56 | 10,87 | **11,56** | Đạt mục tiêu | 788 |
| T3 | 4,46 | 4,72 | 4,82 | **4,72** | Vượt mục tiêu | 795 |

### Tài nguyên & cgroup CPU throttling

| Lần | Yêu cầu | Lỗi | Bỏ lượt | CPU PetClinic TB / max | RAM PetClinic max (MiB) | CPU k6 max | Bị hãm CPU (chu kỳ, giây) |
|---|---|---|---|---|---|---|---|
| 1 | 16501 | 0 | 0 | 17,9 / 51,3 % | 332 | 5,5 % | 50/3604, `3,9 s` |
| 2 | 16500 | 0 | 0 | 19,5 / 78,0 % | 325 | 5,0 % | 61/3607, `4,0 s` |
| 3 | 16501 | 0 | 0 | 18,4 / 42,0 % | 320 | 5,0 % | 57/3607, `3,3 s` |

## 2. Đối chứng Vegeta (`12.13.0`, cùng OP-1 `55 req/s`)

| Loại | Vegeta p95 (Lần 1 / 2 / 3) | Vegeta trung vị | k6 trung vị | Chênh (ms) | Yêu cầu / Lỗi / Thông lượng | Tỉ lệ T1 / T2 / T3 (%) |
|---|---|---|---|---|---|---|
| T1 | 4,34 / 4,38 / 4,44 | **4,38** | 4,25 | +0,13 | 16500 / 0 / `55,00 req/s` | 74,3 / 15,2 / 10,5 |
| T2 | 11,42 / 11,80 / 12,62 | **11,80** | 11,56 | +0,23 | 16500 / 0 / `55,00 req/s` | 74,3 / 15,2 / 10,5 |
| T3 | 4,49 / 4,59 / 4,56 | **4,56** | 4,72 | -0,17 | 16500 / 0 / `55,00 req/s` | 74,3 / 15,2 / 10,5 |

**Kết luận mức `55 req/s`:** **Đạt mục tiêu** (0 lỗi, 0 bỏ lượt, p95 cao nhất `11,56 ms ≪ 100 ms`).

## 3. Tệp log đính kèm trong `logs/`

- `machine.txt`, `docker_limit.txt`, `run.log`, `vegeta_run.log`.
- `l55_1.json` .. `l55_3.json` — JSON tổng hợp k6.
- `k6_l55_1.log` .. `k6_l55_3.log` — console log k6.
- `stats_l55_1.csv` .. `stats_l55_3.csv` — `docker stats` từng lượt.
- `time_l55_1.txt` .. `time_l55_3.txt` — timestamp & cgroup `cpu.stat`.
- *(Raw Vegeta CSV `55_1.csv..55_3.csv` và `t_55.json` lưu tại `../../../results/duc/vegeta/`.)*
