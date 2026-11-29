# Bài 05 — `NFR-PERF-02` Kiểm thử quá tải bậc thang `60 → 240 req/s` (`05_nfr02_step`)

- **Vị trí báo cáo:** Mục `6.4` — Tìm ngưỡng năng lực tối đa (`NFR-PERF-02`) và hành vi suy giảm khi quá tải.
- **Công cụ sử dụng:** `k6` (`05_nfr02_step.k6.js`) + script `Vegeta` bậc thang (`05_nfr02_step.vegeta.mjs`) phục vụ demo.

---

## 1. Mục tiêu & Quy tắc xác định năng lực

- Tăng tải liên tiếp qua **19 bậc** từ **`60` đến `240 req/s`** (mỗi bậc `+10 req/s`, giữ **`60s`**) để:
  1. Xác định chính xác điểm gãy (saturation point) của PetClinic trên giới hạn `1 vCPU / 1 GiB`.
  2. Quan sát cơ chế suy giảm khi CPU chạm ngưỡng `100%` (tăng trễ -> timeout `10s` -> bỏ lượt).
- **Định nghĩa năng lực của một lượt đo:** Bậc cao nhất *(đi liên tiếp từ `60 req/s` lên)* mà đồng thời thỏa:
  - `p95(T1) < 800 ms`, `p95(T2) < 800 ms`, `p95(T3) < 800 ms`
  - Tỉ lệ bỏ lượt (`dropped_iterations`) **≤ `1%`** (≤ `60` lượt với bậc `60s`)
- **Thang `NFR-PERF-02`:** `Survival = 55`, `Fail = 110`, `Goal = 165`, `Stretch = 220 req/s`.

---

## 2. Kịch bản & Thông số cấu hình

| Tham số | `k6` (`05_nfr02_step.k6.js`) | `Vegeta` (`05_nfr02_step.vegeta.mjs`) |
|---|---|---|
| **Warmup** | `10 req/s` trong `60s` (`WARM`) | `10/s` trong `60s` |
| **Các bậc tải (`RATES`)** | `60, 70, 80, ..., 240 req/s` (19 bậc) | Tương đương `60..240 req/s` |
| **Thời lượng mỗi bậc (`STAGE`)** | `60s` (tổng 1 lượt đầy đủ = `20 phút`) | `60s` (hoặc `15s` khi `-Quick`) |
| **Cấp phát VUs (`k6`)** | `preAllocatedVUs: min(r, 200)`, `maxVUs: 400` | Worker pool Go tự co giãn |

> **Tại sao bài này thấy `k6_vus` tăng vọt trên Grafana?**  
> Khi tải lên từ `60 → 140 req/s`, thời gian phản hồi vẫn thấp (`< 400 ms`), nên chỉ cần vài chục VUs hoạt động. Khi vượt điểm gãy **`150 req/s`**, PetClinic chạm `98–100%` CPU, các request kẹt tới timeout `10s` → **`k6_vus` nhảy lên mức hàng trăm VUs** (tới trần `400` VUs), xuất hiện `dropped_iterations` và thông lượng thực tụt ngược xuống `~83–103 req/s`.

---

## 3. Cách chạy trực tiếp (PowerShell tại `nfr/`)

```powershell
.\tools\run_demo.ps1 -UpOnly

# Chạy đủ 19 bậc (60s warm + 19×60s = 20 phút)
.\tools\run_demo.ps1 -Tool k6 -Test 05_nfr02_step

# Chạy rút gọn demo qua điểm gãy (4 bậc 100,130,150,180, mỗi bậc 15s ≈ 1 phút 10s)
.\tools\run_demo.ps1 -Tool k6 -Test 05_nfr02_step -Quick

# Chạy Vegeta bậc thang rút gọn
.\tools\run_demo.ps1 -Tool vegeta -Test 05_nfr02_step -Quick
```

*(Có thể tùy biến danh sách bậc bằng env `RATES="110,130,140,150,160"` và `STAGE="20"`.)*

---

## 4. Tóm tắt kết quả chính thức (3 lượt k6 đầy đủ)

- **Năng lực đo được qua 3 lượt:** `140` / `110` / `140 req/s`.
  - **Lượt 1 & Lượt 3:** Đạt hết bậc **`140 req/s`** (`p95`: `146,8 / 117,3 / 80,7 ms` ở lượt 1; `297,5 / 394,2 / 173,1 ms` ở lượt 3; `0` bỏ lượt), gãy ở **`150 req/s`** (`T2` timeout `10.001 ms`, CPU PetClinic `98,3–99,3 %`).
  - **Lượt 2:** Rớt sớm tại bậc **`120 req/s`** (`T1=4580,8 ms`, `336` bỏ lượt) rồi tự hồi phục ở `130–140 req/s` trước khi gãy hẳn ở `150 req/s`. Vì quy tắc lấy bậc liên tiếp từ dưới lên, năng lực lượt 2 ghi nhận **`110 req/s`**.
- **Trung vị năng lực:** **`140 req/s`** (≈ `700` người dùng đồng thời) — đạt ngưỡng **Chấp nhận được** (*không ổn định ở 1/3 lượt đo*). Mức tải đỉnh `110 req/s` chiếm `~79%` năng lực tối đa này.
- *(Ghi chú: bộ đối chứng Vegeta chính thức ở `results/duc/vegeta/` đo 3 mức cố định `20 / 55 / 110`; script `05_nfr02_step.vegeta.mjs` được bổ sung để chạy demo bậc thang trực tiếp).*

Chi tiết đầy đủ 19 bậc của cả 3 lượt xem tại [`logs/result.md`](logs/result.md).
