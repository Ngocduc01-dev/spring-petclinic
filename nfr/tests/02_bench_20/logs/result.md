# Kết quả kiểm thử chuẩn `20 req/s` (`02_bench_20`) — k6 & Vegeta

- **Ngày đo k6:** `2026-11-28T21:53:06+07:00` (commit `b5b54e7a614f6c0de258978eb201515284f72a28`).
- **Cấu hình chuẩn (`machine.txt`, `docker_limit.txt`):** `12th Gen Intel(R) Core(TM) i5-12450H`, `15.7 GB RAM`, `.wslconfig`: `processors=4`, `memory=8GB`, `Docker 29.9.3 (VM: 4 CPU, 8330461184 bytes)`.

## 1. Kết quả k6 (`1.5.0`, OP-1 `20 req/s`, `300s`)

| Lần | Yêu cầu | Lỗi | p95 T1 (ms) | p95 T2 (ms) | p95 T3 (ms) | CPU PetClinic TB | CPU k6 max |
|---|---|---|---|---|---|---|---|
| 1 | 6000 | 0 | 4,44 | 9,46 | 5,82 | 8,9 % | 2,2 % |
| 2 | 6001 | 0 | 4,61 | 8,74 | 6,15 | 9,2 % | 2,0 % |
| 3 | 6001 | 0 | 4,68 | 8,83 | 5,89 | 8,7 % | 2,2 % |
| **Trung vị** | | **0** | **4,61** | **8,83** | **5,89** | | |

## 2. Đối chứng Vegeta (`12.13.0`, cùng OP-1 `20 req/s`, `-redirects=-1`)

| Loại | Vegeta p95 (Lần 1 / 2 / 3) | Vegeta trung vị | k6 trung vị | Chênh (ms) | Yêu cầu / Lỗi / Thông lượng | Tỉ lệ T1 / T2 / T3 (%) |
|---|---|---|---|---|---|---|
| T1 | 4,49 / 4,23 / 4,40 | **4,40** | 4,61 | -0,21 | 6000 / 0 / `20,00 req/s` | 74,3 / 15,2 / 10,5 |
| T2 | 9,74 / 7,91 / 8,97 | **8,97** | 8,83 | +0,14 | 6000 / 0 / `20,00 req/s` | 74,3 / 15,2 / 10,5 |
| T3 | 5,63 / 5,21 / 5,53 | **5,53** | 5,89 | -0,36 | 6000 / 0 / `20,00 req/s` | 74,3 / 15,2 / 10,5 |

## 3. Tệp log đính kèm trong `logs/`

- `machine.txt`, `docker_limit.txt`, `run.log` (log điều phối chung), `vegeta_run.log` (log chạy Vegeta).
- `bench_1.json` .. `bench_3.json` — JSON kết quả k6 từng lượt.
- `k6_bench_1.log` .. `k6_bench_3.log` — console log docker compose k6.
- `stats_bench_1.csv` .. `stats_bench_3.csv` — log `docker stats`.
- `time_bench_1.txt` .. `time_bench_3.txt` — log timestamp & cgroup CPU `cpu.stat`.
- *(Raw Vegeta CSV `20_1.csv..20_3.csv` và `t_20.json` lưu tại `../../../results/duc/vegeta/`.)*
