# 1. NHIỆM VỤ

Bạn là kỹ sư kiểm thử hiệu năng. Hãy viết **một yêu cầu phi chức năng về hiệu năng** cho ứng dụng web ở mục 3, theo đặc tính *Performance efficiency* của ISO/IEC 25010, rồi viết **một file kịch bản k6** để đo yêu cầu đó.

- Yêu cầu phải có **số lượng tường minh**: với tải bao nhiêu, trên hạ tầng nào, thì phải đáp ứng con số nào. Không dùng các từ "nhanh", "tốt", "ổn định" thay cho con số.
- Kết quả đo phải kết luận được **đạt / không đạt** và **đạt ở mức nào**.

---

# 2. KHÁI NIỆM

- **ISO/IEC 25010 – Performance efficiency** gồm 3 đặc tính con:
  - *Time behaviour*: thời gian phản hồi và thông lượng đáp ứng yêu cầu.
  - *Resource utilization*: lượng và loại tài nguyên (CPU, RAM) sử dụng đáp ứng yêu cầu.
  - *Capacity*: giới hạn tối đa của một tham số (số người dùng đồng thời, số request/giây) đáp ứng yêu cầu.
- **ISO/IEC/IEEE 29148**: một yêu cầu tốt phải cần thiết, rõ nghĩa (chỉ hiểu được một cách), đầy đủ, đơn nhất (một yêu cầu một ý), khả thi, **kiểm chứng được**, nhất quán.
- **Planguage** (Tom Gilb): cách viết yêu cầu định lượng bằng các từ khoá:
  - `Tag`: tên ngắn của yêu cầu · `Gist`: ý chính một câu · `Ambition`: mục đích.
  - `Scale`: đơn vị đo, có tham số trong ngoặc vuông (ví dụ `p95 thời gian phản hồi (ms) của [kịch bản] khi có [số người dùng] trên [hạ tầng]`).
  - `Meter`: cách đo cụ thể (công cụ, thời lượng, cách tính).
  - `Fail` (hoặc `Must`): ngưỡng tối thiểu, vượt qua là **không đạt**.
  - `Goal` (hoặc `Plan`): mức mục tiêu mong muốn · `Stretch`: mức vượt kỳ vọng.
  - `Qualifier`: điều kiện áp dụng `[...]` · `Source`: căn cứ chọn con số.
- **Phân vị (percentile)**: p95 = 95% số request nhanh hơn giá trị này. Dùng p95, p99 thay cho trung bình vì trung bình che mất các request chậm.
- **Mô hình tải mở và đóng**: mô hình đóng (`constant-vus`, `ramping-vus`) — mỗi người dùng ảo chờ request trước xong mới gửi tiếp, nên khi hệ thống chậm thì tải tự giảm. Mô hình mở (`constant-arrival-rate`, `ramping-arrival-rate`) — request đến theo tốc độ cố định bất kể hệ thống chậm hay nhanh, giống người dùng thật trên Internet.
- **Ngưỡng k6 (thresholds)**: ví dụ `http_req_duration: ['p(95)<500']`, `http_req_failed: ['rate<0.01']`. Ngưỡng sai thì k6 thoát với mã khác 0, nghĩa là **không đạt**.

---

# 3. ĐẦU VÀO

## 3.1. Ứng dụng cần đo

{{APP}}

## 3.2. Các endpoint (lấy từ mã nguồn controller)

{{ENDPOINTS}}

## 3.3. Dữ liệu có sẵn khi khởi động

{{DATA}}

## 3.4. Hạ tầng đo (cố định, đã giới hạn bằng Docker)

{{ENV}}

## 3.5. Số đo nền (công cụ đo sẵn, 1 người dùng, không có tải)

{{BASELINE}}

## 3.6. Đo bậc thang sơ bộ (công cụ đo sẵn, tăng dần tải)

{{STEP}}

## 3.7. Phân loại thao tác (công cụ lọc, giống lọc đơn vị kiểm thử được)

{{OPS}}

## 3.8. Đồ thị chuyển trang (người dùng đi được từ đâu tới đâu)

{{FLOWS}}

---

# 4. YÊU CẦU ĐỐI VỚI YÊU CẦU PHI CHỨC NĂNG VÀ KỊCH BẢN

- Chỉ viết **một** yêu cầu chính về *Time behaviour* (thời gian phản hồi khi có tải), kèm **một** yêu cầu phụ về *Capacity* (tải tối đa vẫn giữ được ngưỡng của yêu cầu chính). Không viết thêm yêu cầu khác.
- Mỗi con số phải có **căn cứ** (`Source`): số đo nền ở mục 3.5, giới hạn hạ tầng ở mục 3.4, hoặc một ngưỡng phổ biến được công nhận (ví dụ ngưỡng 1 giây của Nielsen về sự liền mạch khi thao tác, Apdex). Không bịa nguồn.
- Tải phải **vừa sức máy sinh tải** ở mục 3.4 (không để máy sinh tải bị quá tải trước ứng dụng).
- Kịch bản người dùng phải giống người dùng thật của phòng khám: xem trang chủ, tìm chủ nuôi, xem chi tiết, xem danh sách bác sĩ, thêm lịch khám; có thời gian nghỉ giữa các thao tác. Chỉ dùng endpoint ở mục 3.2 và id có ở mục 3.3.
- File k6 phải:
  - đọc địa chỉ ứng dụng từ biến môi trường `BASE_URL`;
  - có **2 scenario**: `load` (tải mục tiêu của yêu cầu chính) và `capacity` (tăng dần tải để tìm giới hạn), chạy **lần lượt**, không chồng lên nhau (dùng `startTime`);
  - gắn tag cho từng request (`tags: { name: '...' }`) và tag scenario để tách số liệu theo scenario;
  - đặt `thresholds` đúng bằng ngưỡng `Fail` của yêu cầu chính, áp cho riêng scenario `load` (ví dụ `'http_req_duration{scenario:load}'`);
  - có `check` cho mã trạng thái HTTP;
  - xuất kết quả bằng `handleSummary` ra file `summary.json` (và vẫn in tóm tắt ra màn hình bằng `textSummary` từ `https://jslib.k6.io/k6-summary/0.0.2/index.js`);
  - tổng thời gian chạy **không quá 12 phút**.

---

# 5. CÁC BƯỚC THỰC HIỆN

1. Đọc số đo nền (mục 3.5) và hạ tầng (mục 3.4); ước lượng thông lượng tối đa của ứng dụng trên 1 vCPU.
2. Xác định tải mục tiêu (số người dùng đồng thời hoặc số request/giây) phù hợp với một phòng khám và với hạ tầng, giải thích cách tính.
3. Viết yêu cầu chính và yêu cầu phụ theo Planguage, mỗi con số có `Source`.
4. Thiết kế kịch bản người dùng và mô hình tải (chọn executor, giải thích vì sao mô hình mở hay đóng).
5. Viết file k6.

---

# 6. KẾT QUẢ CẦN TRẢ VỀ

Trả lời bằng tiếng Việt, đúng 4 phần sau:

**A. Yêu cầu phi chức năng (Planguage)** – 2 khối văn bản, mỗi khối có đủ `Tag`, `Gist`, `Scale`, `Meter`, `Fail`, `Goal`, `Stretch` (nếu có), `Qualifier`, `Source`.

**B. Mô hình tải và kịch bản người dùng** – bảng các bước của một người dùng (endpoint, thời gian nghỉ), executor và tham số của từng scenario, cách tính tải mục tiêu.

**C. Bảng tiêu chí đánh giá** – mỗi dòng một chỉ số: chỉ số, cách lấy từ kết quả k6 (tên metric và tag), ngưỡng Fail, Goal, Stretch. Cuối bảng ghi quy tắc kết luận: Fail → "không đạt"; qua Fail nhưng chưa tới Goal → "đạt mức tối thiểu"; tới Goal → "đạt mục tiêu"; tới Stretch → "vượt mục tiêu".

Ngay sau bảng, ghi lại bảng đó dưới dạng một khối ```json có dạng:
```json
{"criteria": [{"id": "...", "metric": "http_req_duration", "tags": {"scenario": "load"}, "stat": "p(95)", "unit": "ms", "better": "lower", "fail": 0, "goal": 0, "stretch": 0}]}
```
(`stat` là một trong `p(90)`, `p(95)`, `p(99)`, `avg`, `rate`, `count`; `better` là `lower` hoặc `higher`).

**D. File k6** – một khối ```javascript duy nhất, dòng đầu là `// FILE: load_test.js`.

---

# 7. LƯU Ý

- Không dùng endpoint `/oups` (cố ý gây lỗi).
- Request POST phải gửi đủ trường của form (xem mục 3.2) để không bị lỗi kiểm tra dữ liệu.
- Mỗi lần đo, ứng dụng được khởi động lại từ đầu, nên dữ liệu luôn đúng như mục 3.3.
- Không tự đặt ngưỡng chỉ để "cho đạt": ngưỡng phải xuất phát từ căn cứ, kết quả đo mới quyết định đạt hay không.
