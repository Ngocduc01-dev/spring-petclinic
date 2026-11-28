# Kiểm thử phi chức năng: hiệu năng chịu tải của PetClinic

Phần làm tuần 13 của nhóm. Cách làm giống bài unit test Ceres: công cụ lấy dữ kiện và đo, LLM viết yêu cầu và kịch bản, công cụ chấm. Mã nguồn ứng dụng là chính repo này (commit gốc 500158f), thư mục `nfr/` chỉ chứa phần kiểm thử, ko sửa gì code của app.

Tài liệu chính trên Google Docs (tab Phase 1, 2, 3). Ở đây là code, kết quả đo và bản đặc tả.

## Có gì trong này

```
nfr/
  spec/NFR-PERF.md        2 yêu cầu NFR-PERF-01, 02 (Planguage, có số và ngưỡng)
  docs/                   nghiên cứu: chuẩn, công cụ, cách chọn thao tác, kế hoạch
  docker-compose.yml      PetClinic 1 vCPU / 1 GiB, k6 1 vCPU / 512 MiB
  docker/                 Dockerfile build app từ gốc repo
  tools/                  script đo và thu thập ngữ cảnh
  runs/                   kết quả đo (baseline, step, ops) và prompt đã điền
  context/                ngữ cảnh công cụ lấy từ code (md cho người đọc, json cho máy)
  operations/             mỗi thao tác 1 file (giống units/u0001 bên Ceres)
  prompts/                prompt chung cho LLM (Phase 4)
```

Phần Phase 2 của Đức ở gốc repo (`docker/`, `tools/baseline.js`, `runs/`) vẫn giữ nguyên. Bản trong `nfr/` là bản cấu hình chung đã thống nhất (k6 ghim 1.5.0, đo 3 lần, có thao tác ghi).

## Chạy lại

Cần Docker Desktop, Node 18+, Git Bash (Windows). Máy chuẩn của nhóm: 4 luồng CPU, 8 GB RAM. Chạy trong thư mục `nfr/`:

```bash
docker compose build petclinic                         # build image từ gốc repo, khoảng 5 phút lần đầu
MSYS_NO_PATHCONV=1 bash tools/run_baseline.sh          # Phase 2: đo nền 1 người dùng, 3 lần
node tools/summarize.mjs baseline                      # -> runs/baseline/result.md
MSYS_NO_PATHCONV=1 RATES=20,40,80,120,160,200,240 bash tools/run_step.sh   # đo bậc thang
node tools/summarize.mjs step                          # -> runs/step/result.md
node tools/context.mjs                                 # Phase 3: đọc code + gửi thử -> context/, runs/prompt.md
node tools/ops.mjs                                     # Phase 3: chi phí từng thao tác, dữ liệu phình -> runs/ops/
node tools/context.mjs && node tools/operations.mjs    # ghép số đo vào ngữ cảnh, sinh operations/
```

Đo theo spec v1.3 (k6 theo OP-1, đối chứng Vegeta, chấm 5 mức): xem `HUONG_DAN_DO.md`.

`tools/nfr.mjs` là bản nháp pipeline cho Phase 4–5 (gọi LLM, chạy kịch bản, chấm), chưa dùng.

## Kết quả tới giờ (máy i5-12500H)

- Đo nền 1 người dùng, 3 lần: p95 5,46 ms, ko lỗi.
- Đo bậc thang: tới 160 request/s p95 vẫn khoảng 5 ms; 200 request/s thì bão hòa (thông lượng chỉ 170, p95 5,7 s).
- 17 endpoint, đọc từ code và `/actuator/mappings` khớp nhau. Phân loại 10 đưa vào, 6 có điều kiện, 1 loại. Gửi thử 36 request, mã trả về khớp code 36/36.
- Thêm 2000 lịch khám cho một thú thì trang chủ nuôi đó từ 4,7 ms lên 27,9 ms (khoảng +11,5 ms mỗi 1000 lịch khám).
- 1 người dùng gửi liên tiếp ko nghỉ đã dùng hết 1 vCPU (khoảng 194 request/s), Docker hãm CPU, p99 lên 52 ms.

Còn lại: chốt hỗn hợp tải OP-1, cho LLM viết kịch bản (Phase 4), đo và chấm theo spec (Phase 5).
