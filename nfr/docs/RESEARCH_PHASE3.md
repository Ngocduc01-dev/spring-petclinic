# Phase 3 – Nghiên cứu: chọn "cái gì để kiểm thử" khi kiểm thử hiệu năng

Mục đích: làm Phase 3 giống phần Ceres (công cụ liệt kê đơn vị → lọc cái kiểm thử được → lấy ngữ cảnh), nhưng theo cách người ta thực sự làm với kiểm thử hiệu năng.

## 1. Giáo trình (Giáo trình Kiểm thử phần mềm, chương 9 và 10)

| Mục | Ý chính | Áp dụng cho bài |
|---|---|---|
| 9.2 Kiến trúc bộ kiểm thử tự động | Gồm: sinh ca kiểm thử, sinh đầu ra mong muốn, so sánh kết quả, báo cáo, phân tích động, mô phỏng. Với phi chức năng thì **không so sánh đầu ra như kiểm thử chức năng được** (tr. 255) | LLM = bộ sinh kịch bản; ngưỡng Fail/Goal = "đầu ra mong muốn"; script chấm = bộ so sánh |
| 9.4.4–9.4.5 JMeter, LoadRunner | Công cụ chịu tải mô phỏng nhiều người dùng ảo thực hiện giao dịch | k6 cùng loại |
| 10.2.1 Lỗi giao diện, loại 7 | Vấn đề phi chức năng (tốc độ) thường chỉ lộ ra khi tích hợp | Đo cả hệ thống (ứng dụng + CSDL), không đo hàm riêng lẻ |
| 10.3 Kiểm thử hệ thống | Dựa trên **hành vi quan sát được**, không phụ thuộc cài đặt; phủ "ít nhất một ca cho mỗi tính năng" | Đơn vị kiểm thử là **thao tác / luồng người dùng**, không phải hàm |
| 10.3.2 Chất lượng hệ thống | Ví dụ: CSDL chậm dần khi số bản ghi tăng | PetClinic: mỗi lịch khám thêm vào làm trang chủ nuôi nạp nhiều hơn (quan hệ EAGER) |
| 10.3.2.2 Kiểm thử hiệu năng (theo [MFB+07]) | Các loại: **cơ sở** (1 người dùng, kiểm kịch bản đúng, có thời gian nghỉ), **chuẩn** (15–20 % tải dự kiến), **tải**, **quá tải** (tìm điểm gãy), **đột biến**, **độ bền** (70–80 % tải tối đa, thời gian dài) | Đã có: cơ sở (Phase 2), bậc thang ≈ quá tải. Thiếu: chuẩn 15–20 % |
| 10.4 Kiểm thử chấp nhận | **Hồ sơ vận hành** (operational profile): mô hình thống kê cách người dùng dùng hệ thống; tỉ lệ lỗi giao dịch ≠ tỉ lệ lỗi thao tác | Cần tỉ lệ từng thao tác trong kịch bản và đo theo cả giao dịch (luồng), không chỉ từng request |

[MFB+07] trong giáo trình là *Performance Testing Guidance for Web Applications* (Meier, Farre, Bansode, Barber, Rea – Microsoft patterns & practices, 2007).

## 2. Người ta chọn cái gì để kiểm thử hiệu năng như thế nào

### 2.1. Mô hình hoá tải (workload modeling) – Microsoft P&P 2007, chương 12
Các bước: xác định mục tiêu → **chọn kịch bản chính** → vẽ **đường đi** giữa các trang → **tỉ lệ** người dùng theo từng đường đi → dữ liệu và độ biến thiên của từng người dùng (thời gian nghỉ…) → mức tải.

Tiêu chí chọn kịch bản chính (đối chiếu với tiêu chí lọc unit của Ceres):
- bắt buộc theo hợp đồng / yêu cầu;
- ngụ ý từ mục tiêu kiểm thử;
- **dùng nhiều nhất**;
- **quan trọng với nghiệp vụ**;
- **tốn tài nguyên** (performance-intensive);
- **rủi ro kỹ thuật**;
- người liên quan quan tâm, dễ thấy.

(Scott Barber, đồng tác giả, tóm tắt các tiêu chí này thành chữ viết tắt FIBLOTS; chưa tìm được nguồn gốc để trích.)

### 2.2. Hồ sơ vận hành (Musa, 1993)
Tập các thao tác kèm xác suất xảy ra; chọn đầu vào kiểm thử ngẫu nhiên theo đúng tỉ lệ đó.

### 2.3. Trích tự động từ nhật ký (WESSBAS – Vögele và cộng sự, 2018)
Trích mô hình tải xác suất (chuỗi Markov giữa các trang, thời gian nghỉ, phân cụm nhóm người dùng) từ **nhật ký phiên của hệ thống thật**, rồi sinh kịch bản JMeter. PetClinic không có nhật ký thật nên **không dùng được trực tiếp**. Có thể học cách biểu diễn: đồ thị chuyển trang + xác suất.

### 2.4. LLM viết kịch bản tải
Chưa tìm thấy bài báo khoa học nào đánh giá việc LLM sinh kịch bản tải cho ứng dụng web. Chỉ có công cụ thương mại: Grafana k6 Script Authoring, Azure Load Testing (sinh từ bản ghi trình duyệt), và bài blog. Có bài nghiên cứu LLM sinh kiểm thử **chức năng** web từ đồ thị chuyển màn hình (arXiv 2506.02529). Ý này dùng được: đưa đồ thị chuyển trang làm ngữ cảnh cho LLM.

## 3. Đối chiếu Ceres ↔ hiệu năng

| Ceres (unit test) | Hiệu năng (PetClinic) |
|---|---|
| Đơn vị = hàm | Đơn vị = thao tác (endpoint); ca kiểm thử = luồng người dùng |
| libclang liệt kê hàm | Actuator `/actuator/mappings` (ứng dụng tự khai báo) + đối chiếu mã nguồn |
| Lọc hàm kiểm thử được | Lọc thao tác đo tải được: an toàn khi lặp, cần dữ liệu hợp lệ, có làm dữ liệu phình ra không, cố ý lỗi |
| Đồ thị dòng điều khiển (CFG) | **Đồ thị chuyển trang** (liên kết, form trong template) → các luồng người dùng |
| Ngữ cảnh: include, cách tạo đối tượng | Ngữ cảnh: tham số, trường form, id hợp lệ, mã trả về |
| Độ phủ nhánh | Độ phủ thao tác / đường đi trong đồ thị chuyển trang |
| Biên dịch thử | Gửi thử request (đã có) |

## 4. Đề xuất làm lại Phase 3

Giữ phần đã làm (trường form, dữ liệu mẫu, hạ tầng, gửi thử + kiểm chéo), thêm 4 bước:

1. **Liệt kê bằng công cụ chính thức:** lấy danh sách endpoint từ `/actuator/mappings`, đối chiếu với kết quả đọc mã (2 nguồn độc lập).
2. **Lọc và phân loại từng thao tác** (giống lọc unit Ceres), mỗi thao tác có kết luận "đưa vào / có điều kiện / loại" kèm lý do do công cụ suy ra: chỉ đọc hay ghi; lặp lại nhiều lần có còn thành công không; cần id hợp lệ không; có làm dữ liệu tăng dần không; cố ý gây lỗi.
3. **Đồ thị chuyển trang:** đọc `th:href` / `th:action` trong các template Thymeleaf → trang nào dẫn tới trang nào → liệt kê các luồng người dùng có thể (tương tự CFG và các đường đi).
4. **Số đo cho tiêu chí chọn:**
   - chi phí từng thao tác (từ số đo nền: thời gian, CPU) → "tốn tài nguyên";
   - đo thử dữ liệu phình ra: gửi N lịch khám rồi đo lại trang chủ nuôi → "rủi ro kỹ thuật".

Phần **chọn kịch bản chính và tỉ lệ** (hồ sơ vận hành) để LLM làm ở Phase 4, dựa trên bảng phân loại, đồ thị và số đo; công cụ kiểm lại lựa chọn của LLM có nằm trong danh sách hợp lệ không. Phase 5 bổ sung bài **chuẩn 15–20 %** theo giáo trình.

## Nguồn
- Giáo trình Kiểm thử phần mềm (file GiaoTrinhKiemThuPM_Final-1.pdf), chương 9, 10.
- Microsoft patterns & practices, *Performance Testing Guidance for Web Applications*, 2007, ch. 12 Modeling Application Usage: https://learn.microsoft.com/en-gb/previous-versions/msp-n-p/bb924359(v=pandp.10)
- Musa, J. D., "Operational Profiles in Software-Reliability Engineering", IEEE Software, 1993.
- Vögele et al., "WESSBAS…", Software and Systems Modeling 17(2), 2018: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5910480/
- Grafana k6 Script Authoring: https://grafana.com/blog/generate-test-scripts-from-natural-language-with-grafana-assistant-introducing-k6-script-authoring
- arXiv 2506.02529 (LLM + đồ thị chuyển màn hình, kiểm thử chức năng web): https://arxiv.org/pdf/2506.02529
