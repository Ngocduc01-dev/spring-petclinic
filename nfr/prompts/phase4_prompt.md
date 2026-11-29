# 1. NHIỆM VỤ

Bạn là kỹ sư kiểm thử hiệu năng. Nhóm đã chốt 2 yêu cầu phi chức năng về hiệu năng chịu tải cho ứng dụng web Spring PetClinic (mục 3.1). Hãy viết **một file kịch bản k6** để đo đúng 2 yêu cầu đó, và **một bảng tiêu chí chấm** khớp với yêu cầu.

Không được tự đặt lại con số. Mọi tốc độ tải, tỉ lệ thao tác, ngưỡng đều lấy từ mục 3.1.

---

# 2. KHÁI NIỆM

- **Mô hình tải mở** (`constant-arrival-rate` của k6): yêu cầu đến theo tốc độ cố định, kể cả khi ứng dụng chậm. Ngược lại với mô hình đóng (`constant-vus`), trong đó người dùng ảo chờ phản hồi rồi mới gửi tiếp, nên tải tự giảm khi ứng dụng chậm (coordinated omission).
- **p95**: 95 % yêu cầu nhanh hơn hoặc bằng giá trị này.
- **Hồ sơ vận hành (OP-1)**: tỉ lệ các nhiệm vụ của người dùng. Máy chủ chỉ thấy tốc độ đến, nên có thể phát từng yêu cầu độc lập, chọn ngẫu nhiên theo đúng tỉ lệ của OP-1, không cần giả lập từng người đi đủ luồng.
- **Planguage**: các mức Survival / Fail / Goal / Stretch. Bằng Fail là không đạt.
- **k6**: custom metric `Trend`, `Counter` trong `k6/metrics`; tag của scenario được gắn vào mọi metric phát ra trong scenario đó; `handleSummary(data)` trả về object {đường dẫn file: nội dung}.

---

# 3. ĐẦU VÀO

## 3.1. Yêu cầu đã chốt (spec/NFR-PERF.md)

{{SPEC}}

## 3.2. Thao tác, form và kết quả gửi thử (công cụ đọc từ mã nguồn)

{{ENDPOINTS}}

## 3.3. Dữ liệu có sẵn khi khởi động

{{DATA}}

## 3.4. Đồ thị chuyển trang

{{FLOWS}}

## 3.5. Hạ tầng đo

{{ENV}}

---

# 4. YÊU CẦU ĐỐI VỚI KỊCH BẢN

File k6 phải theo đúng giao diện sau, vì công cụ của nhóm sẽ chạy và chấm nó tự động:

- Đọc biến môi trường:
  - `BASE_URL` (mặc định `http://petclinic:8080`), `OUT` (đường dẫn file kết quả), `WARM` (mặc định `60s`).
  - `MODE=const`: thêm `RATE` (yêu cầu/giây) và `DURATION` (mặc định `300s`).
  - `MODE=step`: thêm `RATES` (danh sách tốc độ, cách nhau bằng dấu phẩy, mặc định `60,70,...,240`) và `STAGE` (mặc định `60` giây).
- Scenario:
  - một scenario làm nóng ở 10 yêu cầu/giây trong `WARM`, tag `stage: 'warm'`;
  - `MODE=const`: một scenario tag `stage: 'measure'`;
  - `MODE=step`: mỗi tốc độ r một scenario tên `r<r>`, tag `stage: 'r<r>'`, chạy lần lượt (dùng `startTime`), không chồng nhau.
  - Tất cả dùng `constant-arrival-rate`, mỗi lần lặp gửi đúng 1 yêu cầu, có `maxVUs` đủ lớn.
- Mỗi yêu cầu chọn theo đúng tỉ lệ của OP-1 (mục 3.1 phần 2). Chỉ dùng các thao tác của T1, T2, T3, chỉ dùng id có trong mục 3.3, gửi đủ trường form hợp lệ.
- Metric:
  - `Trend` tên `rt_T1`, `rt_T2`, `rt_T3` (bật chế độ thời gian), ghi thời gian phản hồi của từng loại. Yêu cầu lỗi (sai mã trạng thái mong đợi, quá 10 s, lỗi kết nối) ghi giá trị **10001**.
  - `Counter` tên `bad_requests`, cộng 1 cho mỗi yêu cầu lỗi.
  - Không theo dõi chuyển hướng (`redirects: 0`) để kiểm được mã 302; `timeout: '10s'`.
- `options.thresholds`: với mỗi stage s, có `rt_T1{stage:s}`, `rt_T2{stage:s}`, `rt_T3{stage:s}`, `bad_requests{stage:s}`, `http_reqs{stage:s}` (để k6 xuất số liệu theo stage). Với `stage:measure`, ngưỡng của `rt_T*` là p95 < Fail của NFR-PERF-01.
- `summaryTrendStats` có `med`, `p(95)`, `p(99)`, `max`, `count`.
- `handleSummary` ghi toàn bộ `data` dạng JSON ra `OUT`.

---

# 5. CÁC BƯỚC THỰC HIỆN

1. Đọc mục 3.1, ghi lại tỉ lệ yêu cầu của từng bước trong OP-1.
2. Với từng bước, tìm thao tác tương ứng ở mục 3.2, mã trạng thái đúng, trường form, và id hợp lệ ở mục 3.3.
3. Chú ý các ràng buộc: ngày lịch khám phải sau ngày hiện tại của máy chủ; tên thú không được trùng trong cùng một chủ; gửi form sai thì ứng dụng trả 200 chứ không phải 4xx.
4. Viết file k6 theo mục 4.
5. Viết bảng tiêu chí khớp với mục 3.1.

---

# 6. KẾT QUẢ CẦN TRẢ VỀ

Trả lời bằng tiếng Việt, đúng 4 phần:

**A. Nhận xét yêu cầu** – tối đa 5 dòng: yêu cầu ở mục 3.1 có chỗ nào mơ hồ, không kiểm chứng được hoặc mâu thuẫn theo ISO/IEC/IEEE 29148 không. Không có thì ghi "không có".

**B. Cách hiện thực OP-1** – bảng: bước, thao tác (phương thức + đường dẫn), loại T1/T2/T3, tỉ lệ yêu cầu, mã trạng thái đúng, dữ liệu gửi.

**C. Bảng tiêu chí** – một khối ```json duy nhất:
```json
{"criteria": [{"id": "NFR-PERF-01/T1/55", "metric": "rt_T1", "tags": {"stage": "measure"}, "rate": 55, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 0, "fail": 0, "goal": 0, "stretch": 0}]}
```
Gồm 6 tiêu chí của NFR-PERF-01 (3 loại × 2 mức tải) và 1 tiêu chí của NFR-PERF-02 (`"metric": "capacity"`, `"unit": "req/s"`, `"better": "higher"`).

**D. File k6** – một khối ```javascript duy nhất, dòng đầu là `// FILE: load_test.js`.

---

# 7. LƯU Ý

- Không dùng `/oups` và `/vets` (JSON).
- Không dùng id không có trong mục 3.3 (id sai làm ứng dụng trả 500).
- Không đặt ngày cố định cho lịch khám.
- Không đổi dữ liệu mẫu theo cách làm sai kết quả tìm kiếm (ví dụ sửa họ của chủ nuôi).
- Kịch bản phải tự đủ, không import thư viện ngoài `k6/*`.
