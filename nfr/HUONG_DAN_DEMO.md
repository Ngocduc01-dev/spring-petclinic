# Hướng dẫn Demo trên lớp (≤ 5 phút) và Đối chiếu Bằng chứng

Tài liệu này liệt kê trình tự demo ngắn gọn trên lớp và nơi mở bằng chứng cho từng số liệu trong báo cáo (`nfr/docs/BAO_CAO_TUAN_13.md`).

---

## 1. Bộ trang web & tài liệu mở sẵn trước khi lên trình bày

Mở sẵn 3 trang tĩnh (mở trực tiếp qua `file://`, không cần chạy backend hay mạng khi dùng bản offline):

1. **`nfr/docs/dashboard.html`** — **Evidence Dashboard** (tổng hợp toàn bộ số liệu đo thật đã chạy 3 giờ trên cấu hình chuẩn `4 CPU / 8 GB RAM`):
   - Tab **Tổng quan**: kết quả `NFR-PERF-01` (**Đạt mục tiêu**) & `NFR-PERF-02` (**Chấp nhận được — `140 req/s`**), bảng cấu hình **số VUs và thời lượng** của từng file script k6.
   - Tab **Đo nền (`1 VU, 120s`)**: chứng minh trực tiếp từ `runs/baseline/summary_1..3.json` & `stats_1..3.csv` đúng **`vus: 1`**, đúng **`60s` làm nóng + `120s` đo**, **`1.170` reqs (`9,75 req/s`)**, **`p95 = 5,46 ms`**, `0%` lỗi, kèm biểu đồ CPU/RAM theo từng `2s`.
   - Tab **Kiểm thử chuẩn & NFR-PERF-01**: đối chiếu `20`, `55`, `110 req/s`, số `vus_max` k6 mở rộng (`30–33` / `65–66` / `120–140`), tỷ lệ `74,3% T1 / 15,2% T2 / 10,5% T3`, và bộ đếm hãm CPU Docker.
   - Tab **NFR-PERF-02 (Bậc thang)**: biểu đồ đường từ `60 → 240 req/s` thấy rõ thông lượng tụt và `p95` dựng đứng khi PetClinic chạm trần `98–100%` của `1 vCPU` tại bậc `150 req/s` (và lý giải lần 2 vấp bậc `120`).
   - Tab **Đối chứng Vegeta**: so sánh 9 lượt `Vegeta 12.13.0` với `k6 1.5.0` (chênh lệch `< 1 ms`, `0` lỗi).
   - Tab **Log & Cấu hình thật**: `docker_limit.txt` (`.wslconfig` `processors=4, memory=8GB`), `machine.txt`, `run.log` và kiểm tra Phase 4 LLM (`3/3` kịch bản sinh đạt kiểm tĩnh).
2. **`nfr/docs/endpoints.html`** (và **`nfr/docs/swagger.html`** / **`openapi.json`**) — **API Docs**:
   - Dùng để chứng minh đủ **17 MVC endpoints** (+ `/actuator/health`), 3 form schemas (`Owner`, `Pet`, `Visit`), các bẫy validate (form lỗi trả `200`, thành công trả `302`, ngày khám `> hôm nay`), dữ liệu mẫu `10` chủ / `13` thú và `56` luồng chuyển trang làm cơ sở dựng `OP-1`.

---

## 2. Demo chạy trực tiếp bằng công cụ (`k6 Web Dashboard`) — ~3 phút

Trước khi demo, đảm bảo **Docker Desktop** đang mở (`Engine running`). Mở **Git Bash** tại thư mục `nfr/`:

### Kịch bản A: Demo đúng bài Đo nền (`1 VU`, `60s` làm nóng + `120s` đo)
```bash
MSYS_NO_PATHCONV=1 bash tools/demo_live.sh baseline
```
Ngay khi dòng chữ `Mở trình duyệt xem trực tiếp tại: http://localhost:5665` hiện ra:
- Mở tab trình duyệt vào **`http://localhost:5665`** (**k6 Web Dashboard** chính chủ của `grafana/k6:1.5.0`) để giảng viên thấy:
  - Đúng **`1` Virtual User (`constant-vus`)** đang chạy;
  - Đúng **`60s` làm nóng + `120s` đo**, tốc độ **`~9,75 req/s`**, `0%` lỗi;
  - Hết giờ, file báo cáo HTML chính chủ k6 tự xuất tại `nfr/runs/demo/k6_baseline_report.html`.

### Kịch bản B: Demo nhanh tải đỉnh `OP-1` (`110 req/s`, `60s`) — ~1,5 phút
```bash
MSYS_NO_PATHCONV=1 bash tools/demo_live.sh op1
```
Mở `http://localhost:5665` để xem mô hình mở (`constant-arrival-rate`) giữ chặt tốc độ **`110 req/s`**, k6 tự điều chỉnh VUs, `p95` giữ ở mức vài chục `ms` (< ngưỡng `800 ms`).

---

## 3. Checklist trả lời câu hỏi phản biện nhanh

| Câu hỏi có thể gặp | Mở gì & trả lời ngắn |
| :--- | :--- |
| **"Làm sao biết đúng 1 user, 120s, mấy req/s khi đo nền?"** | Mở tab **Đo nền** trong `dashboard.html` (hoặc chạy `demo_live.sh baseline` xem `http://localhost:5665`): script `baseline.js` cấu hình `constant-vus` với `vus: 1`, `warmup: 60s`, `measure: 120s` → tổng `1.170` request trong pha đo = `9,75 req/s`, `0` lỗi. |
| **"Tại sao không dùng Prometheus + Grafana?"** | Trên máy chuẩn `4 CPU / 8 GB RAM` (PetClinic chỉ được `1 vCPU`), chạy thêm cụm Prometheus + Grafana lúc đo sẽ giành CPU làm méo độ trễ. Nhóm dùng `docker stats` + `cpu.stat` + JSON/CSV lúc đo chính thức, và bật **k6 Web Dashboard** (tích hợp sẵn, rất nhẹ) khi cần xem biểu đồ trực tiếp lúc demo. |
| **"Danh sách endpoint và tải OP-1 lấy ở đâu ra?"** | Mở `endpoints.html` / `swagger.html`: quét tự động từ 6 controller Java và khớp `/actuator/mappings` (`17/17`), bỏ `/oups` (cố ý lỗi 500) và `/vets` (JSON không có link UI), giữ `15` route chia `T1/T2/T3`. |
| **"Tại sao k6 OP-1 không cần giữ 550 VU ngủ 5s?"** | `op1.js` dùng mô hình mở `constant-arrival-rate` (`preAllocatedVUs: 20/55/110`, `maxVUs: 400`) để giữ tốc độ đến `20/55/110 req/s` ổn định (thực tế k6 chỉ mở `30–140` VUs), tránh k6 tự hụt RAM `512 MiB` mà phía PetClinic vẫn nhận đúng lưu lượng. |
| **"Sao biết số liệu k6 không bị sai lệch?"** | Mở tab **Đối chứng Vegeta** trong `dashboard.html` (`results/duc/vegeta/result.md`): chạy độc lập bằng `Vegeta 12.13.0` cho 20/55/110 req/s, `0` lỗi, chênh lệch `p95` so với k6 dưới `1 ms`. |
