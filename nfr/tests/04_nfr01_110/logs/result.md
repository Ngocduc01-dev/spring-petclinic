# Kết quả `NFR-PERF-01` tải cao điểm `110 req/s` (`04_nfr01_110`) — k6 & Vegeta

- **Cấu hình chuẩn (`machine.txt`, `docker_limit.txt`):** `i5-12450H`, `.wslconfig`: `4 CPU / 8 GB RAM`, Docker `29.9.3`, PetClinic giới hạn `1 vCPU`, k6 `OP-1` `110 req/s` trong `300s`.
- **Thang `NFR-PERF-01` (`p95`, lỗi = `10.001 ms`):** Stretch `≤ 10 ms` / Goal `≤ 100 ms` / Fail `> 800 ms` / Survival `≤ 10.000 ms`.

## 1. Kết quả k6 (`1.5.0`, 3 lượt)

| Loại | Lần 1 (ms) | Lần 2 (ms) | Lần 3 (ms) | Trung vị (ms) | Mức đạt | Còn dư cho mạng (ms) |
|---|---|---|---|---|---|---|
| T1 | 6,20 | 5,76 | 7,24 | **6,20** | Vượt mục tiêu | 794 |
| T2 | 24,70 | 22,65 | 29,03 | **24,70** | Đạt mục tiêu | 775 |
| T3 | 4,07 | 4,13 | 5,17 | **4,13** | Vượt mục tiêu | 796 |

### Tài nguyên & cgroup CPU throttling

| Lần | Yêu cầu | Lỗi | Bỏ lượt | CPU PetClinic TB / max | RAM PetClinic max (MiB) | CPU k6 max | Bị hãm CPU (chu kỳ, giây) |
|---|---|---|---|---|---|---|---|
| 1 | 33000 | 0 | 0 | 36,7 / 81,8 % | 339 | 11,9 % | 143/3607, `7,5 s` |
| 2 | 33001 | 0 | 0 | 35,8 / 81,3 % | 344 | 9,2 % | 111/3606, `6,6 s` |
| 3 | 32981 | 0 | 20 | 40,6 / 109,5 % | 362 | 17,5 % | 234/3609, `22,7 s` |

## 2. Đối chứng Vegeta (`12.13.0`, cùng OP-1 `110 req/s`)

| Loại | Vegeta p95 (Lần 1 / 2 / 3) | Vegeta trung vị | k6 trung vị | Chênh (ms) | Yêu cầu / Lỗi / Thông lượng | Tỉ lệ T1 / T2 / T3 (%) |
|---|---|---|---|---|---|---|
| T1 | 6,62 / 6,92 / 6,94 | **6,92** | 6,20 | +0,73 | 33000 / 0 / `110,00 req/s` | 74,3 / 15,2 / 10,5 |
| T2 | 24,79 / 25,27 / 25,12 | **25,12** | 24,70 | +0,42 | 33000 / 0 / `110,00 req/s` | 74,3 / 15,2 / 10,5 |
| T3 | 4,28 / 4,59 / 4,49 | **4,49** | 4,13 | +0,36 | 33000 / 0 / `110,00 req/s` | 74,3 / 15,2 / 10,5 |

**Kết luận mức `110 req/s` (`NFR-PERF-01`):** **Đạt mục tiêu** (0 lỗi HTTP; p95 cao nhất ở T2 `24,70 ms ≪ 100 ms`; tải `110 req/s` bằng `~79%` năng lực tối đa `140 req/s`).

## 3. Tệp log đính kèm trong `logs/`

- `machine.txt`, `docker_limit.txt`, `run.log`, `vegeta_run.log`.
- `l110_1.json` .. `l110_3.json` — JSON tổng hợp k6.
- `k6_l110_1.log` .. `k6_l110_3.log` — console log k6.
- `stats_l110_1.csv` .. `stats_l110_3.csv` — `docker stats` từng lượt.
- `time_l110_1.txt` .. `time_l110_3.txt` — timestamp & cgroup `cpu.stat`.
- *(Raw Vegeta CSV `110_1.csv..110_3.csv` và `t_110.json` lưu tại `../../../results/duc/vegeta/`.)*
