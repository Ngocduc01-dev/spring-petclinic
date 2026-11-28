# Đặc tả yêu cầu phi chức năng – Spring PetClinic (v1.3, 28/11/2026)

**Chuẩn tham chiếu (2):** ISO/IEC 25010:2023 (phân loại) · ISO/IEC/IEEE 29148:2018 (cách viết, kiểm chứng).
Đối chiếu ISO/IEC 25023:2016 (đang ở trạng thái "sẽ sửa", https://www.iso.org/standard/35747.html): p95 ↔ PTb-2-G (đổi trung bình sang p95), thông lượng ↔ PTb-5-G, năng lực ↔ PCa-1-G.
**Mẫu viết:** Planguage (Gilb, 2005). **Căn cứ con số:** Nielsen (0,1 / 1 / 10 s), web.dev TTFB, lý thuyết hàng đợi, số đo của nhóm.

## 1. Loại thao tác
| Mã | Loại | Thao tác | Kết quả đúng |
|---|---|---|---|
| T1 | Xem trang | GET `/`, `/owners/find`, `/owners/new`, `/owners/{id}`, `/owners/{id}/edit`, `/owners/{id}/pets/new`, `/owners/{id}/pets/{petId}/edit`, `/owners/{id}/pets/{petId}/visits/new`, `/vets.html` | 200 |
| T2 | Tìm chủ nuôi | GET `/owners?lastName=…` | 200 hoặc 302 |
| T3 | Gửi form | POST `…/visits/new`, `/owners/new`, `/owners/{id}/pets/new`, `/owners/{id}/edit`, `/owners/{id}/pets/{petId}/edit` | 302 |

**Yêu cầu lỗi:** sai mã trạng thái, quá 10 s, lỗi kết nối hoặc phản hồi rỗng. Khi tính phân vị, yêu cầu lỗi được tính như > 10 000 ms.

## 2. Hồ sơ vận hành OP-1 (giả định của nhóm)
Một nhân viên phòng khám làm từng nhiệm vụ theo đường đi trên đồ thị chuyển trang (Phase 3), nghỉ khoảng 5 s giữa hai bước.

| Nhiệm vụ | Tỉ lệ | Các bước | T1 / T2 / T3 |
|---|---|---|---|
| A. Tra cứu chủ nuôi | 35 % | trang chủ → tìm chủ nuôi → tìm theo họ → trang chủ nuôi | 3 / 1 / 0 |
| B. Đặt lịch khám | 30 % | trang chủ → tìm → tìm theo họ → trang chủ nuôi → form lịch khám → gửi → trang chủ nuôi | 5 / 1 / 1 |
| C. Thêm thú mới | 10 % | … → trang chủ nuôi → form thêm thú → gửi → trang chủ nuôi | 5 / 1 / 1 |
| D. Thêm chủ nuôi mới | 10 % | trang chủ → tìm → form thêm chủ → gửi → trang chủ nuôi | 4 / 0 / 1 |
| E. Xem bác sĩ | 10 % | trang chủ → danh sách bác sĩ | 2 / 0 / 0 |
| F. Sửa thông tin chủ nuôi | 5 % | … → trang chủ nuôi → form sửa → gửi → trang chủ nuôi | 5 / 1 / 1 |

Trung bình mỗi nhiệm vụ có 5,25 yêu cầu. Hỗn hợp yêu cầu: **T1 74 %, T2 15 %, T3 10,5 %**.

Với bước tìm theo họ, chọn ngẫu nhiên trong các họ có sẵn; 10 % số lần để trống. Không đưa sửa thú vào vì giống sửa chủ nuôi.

Khi phát tải, k6 chọn ngẫu nhiên từng yêu cầu theo đúng tỉ lệ trên, với tốc độ cố định (mô hình mở). Máy chủ chỉ thấy tốc độ đến, nên không cần giả lập từng người đi đủ luồng.

Thời gian nghỉ chỉ dùng để quy ra người dùng: **người dùng ≈ tốc độ × (thời gian phản hồi + 5 s) ≈ tốc độ × 5** (định luật Little).

## 3. Mức tải
| Mức | Yêu cầu/giây | ≈ người dùng | Căn cứ |
|---|---|---|---|
| Kiểm thử chuẩn | 20 | 100 | khoảng 20 % tải đỉnh (giáo trình 10.3.2.2: 15–20 % tải dự kiến) |
| Tải bình thường | 55 | 275 | ½ tải đỉnh (giả định của nhóm) |
| Tải đỉnh | 110 | 550 | 70 % năng lực đã đo |

Tải đỉnh tính như sau:
1. **Năng lực đã đo:** đo bậc thang 1 lần, 160 yêu cầu/giây còn ổn định, 200 đã bão hòa ⇒ lấy cận dưới là 160.
2. **Lý thuyết hàng đợi:** thời gian phản hồi ≈ S / (1 − U), với S là thời gian xử lý một yêu cầu và U là mức sử dụng. Ở 70 % sử dụng, thời gian phản hồi tăng khoảng 3,3 lần so với lúc rảnh; ở 90 % tăng khoảng 10 lần.
3. **Khuyến nghị:** các nguồn về lập kế hoạch năng lực đặt điểm gãy ở khoảng 70–80 %, và khuyên tải đỉnh của hệ phục vụ người dùng nằm ở khoảng 60–75 % năng lực.

⇒ Tải đỉnh = 70 % × 160 = 112, lấy tròn xuống **110**.

## 4. Thang kết luận
| Mức | Càng nhỏ càng tốt (ms) | Càng lớn càng tốt (yêu cầu/giây) |
|---|---|---|
| Vượt mục tiêu | x ≤ Stretch | x ≥ Stretch |
| Đạt mục tiêu | Stretch < x ≤ Goal | Goal ≤ x < Stretch |
| Chấp nhận được | Goal < x < Fail | Fail < x < Goal |
| **Không đạt** | Fail ≤ x < Survival | Survival < x ≤ Fail |
| Thảm hoạ | x ≥ Survival | x ≤ Survival |

Quy tắc áp dụng thang:
- **Bằng Fail là không đạt.**
- **Đạt yêu cầu:** từ mức "chấp nhận được" trở lên.
- **Nhiều tiêu chí:** kết luận của yêu cầu là mức thấp nhất trong các tiêu chí.
- **Lặp lại:** đo 3 lần, lấy trung vị. Lần nào tụt xuống mức thấp hơn thì ghi "không ổn định (k/3)".

## 5. NFR-PERF-01 – Thời gian phản hồi dưới tải (Time behaviour)
**Câu yêu cầu:** Khi yêu cầu đến với tốc độ 55 yêu cầu/giây (tải bình thường) hoặc 110 yêu cầu/giây (tải đỉnh) theo hồ sơ OP-1, PetClinic phải trả kết quả đúng cho 95 % yêu cầu của từng loại T1, T2, T3 trong thời gian dưới 800 ms.

| Thuộc tính | Nội dung |
|---|---|
| Scale | p95 thời gian phản hồi (ms) của loại [T1 / T2 / T3] ở tải [55 / 110 yêu cầu/giây] theo OP-1 |
| Meter | k6 1.5.0, `constant-arrival-rate`. Làm nóng 60 s, đo 300 s mỗi mức tải. Khởi động lại container giữa các lần. Đo 3 lần, lấy trung vị. Bỏ lần đo nếu CPU k6 > 80 % |
| Qualifier | PetClinic 1 vCPU / 1 GiB; k6 1 vCPU / 512 MiB; mạng nội bộ Docker (< 1 ms); máy chuẩn của nhóm 4 luồng / 8 GB RAM (số đo trong bài lấy trên i5-12500H, container vẫn giới hạn như trên); dữ liệu `data.sql`; lịch khám rải đều cho 13 thú, ngày = hôm nay + 7 |
| Past | 1 người dùng (kịch bản Phase 2): p95 5,46 ms, đo 3 lần. Kiểm thử chuẩn 20 yêu cầu/giây theo OP-1: sẽ đo trên máy chuẩn |
| Quy ra người dùng | 55 và 110 yêu cầu/giây ≈ 275 và 550 người dùng cùng lúc (giả định nghỉ 5 s) |
| Rủi ro | Trang chủ nuôi chậm dần khi lịch khám tăng (Phase 3: +11,5 ms cho mỗi 1000 lịch khám; ở tải đỉnh, 5 phút thêm khoảng 1 900 lịch khám rải cho 13 thú, ảnh hưởng vài ms). Container bị hãm CPU khi gần bão hòa |
| Kiểm chứng | Test (29148 mục 6.5.2). Đạt khi cả 6 tiêu chí (3 loại × 2 mức tải) ở mức "chấp nhận được" trở lên |

| Mức | p95 | Căn cứ |
|---|---|---|
| Stretch | 10 ms | khoảng gấp đôi số đo nền 5,46 ms |
| Goal | 100 ms | Nielsen: 0,1 s là cảm giác tức thì |
| Fail | 800 ms | web.dev: TTFB tốt ≤ 0,8 s; chừa khoảng 0,2 s cho trình duyệt nhận và dựng trang trong mốc 1 s của Nielsen |
| Survival | 10 000 ms | Nielsen: 10 s là giới hạn giữ sự chú ý; cũng là thời gian chờ tối đa |

Về mạng:
- TTFB của web.dev đã gồm cả thời gian đi qua mạng. Nhóm đo trong mạng Docker (< 1 ms), nên số đo gần như chỉ là thời gian của máy chủ.
- Khi báo kết quả, ghi kèm phần còn dư cho mạng = 800 − p95.
- Chọn Fail là 700, 800 hay 1 000 ms gần như không đổi kết luận. Ở bậc thang Phase 2, p95 nhảy thẳng từ khoảng 5 ms (160 yêu cầu/giây) lên 5,7 s (200 yêu cầu/giây), không có bậc nào nằm giữa.

## 6. NFR-PERF-02 – Năng lực (Capacity)
**Câu yêu cầu:** Với hồ sơ OP-1, PetClinic phải giữ p95 của cả ba loại T1, T2, T3 dưới 800 ms khi tốc độ yêu cầu đến lớn hơn 110 yêu cầu/giây.

| Thuộc tính | Nội dung |
|---|---|
| Scale | Tốc độ đến cao nhất (yêu cầu/giây, bước 10) mà p95 của T1, T2, T3 đều < 800 ms trong suốt bậc 60 s, theo OP-1 |
| Meter | k6, mỗi bậc 60 s, từ 60 đến 240 yêu cầu/giây. Đo 3 lần, lấy trung vị. Bỏ bậc có CPU k6 > 80 % |
| Qualifier | Như NFR-PERF-01 |
| Past | Bậc thang 1 lần (hỗn hợp Phase 2, chưa phải OP-1): 160 còn ổn định, 200 đã bão hòa |
| Kiểm chứng | Test (29148 mục 6.5.2). Đạt khi ở mức "chấp nhận được" trở lên |

| Mức | Yêu cầu/giây | ≈ người dùng | Căn cứ |
|---|---|---|---|
| Stretch | 220 | 1 100 | 2 × tải đỉnh: lúc tải đỉnh mới dùng ≤ 50 % năng lực |
| Goal | 165 | 825 | 1,5 × tải đỉnh: lúc tải đỉnh dùng ≤ 67 % năng lực, nằm trong khoảng 60–75 % được khuyên dùng |
| Fail | 110 | 550 | bằng tải đỉnh |
| Survival | 55 | 275 | bằng tải bình thường |

Tải đỉnh được chốt trước, dựa vào cận dưới của lần đo cũ. Phép kiểm thật cho NFR-PERF-02 là lần đo 3 lần trên máy chuẩn với OP-1.

## 7. Cần làm trên máy chuẩn
- Kiểm thử chuẩn ở 20 yêu cầu/giây theo OP-1, đo 3 lần: lấy Past mới cho NFR-PERF-01 và kiểm kịch bản chạy đúng.
- NFR-PERF-01 ở 55 và 110 yêu cầu/giây, đo 3 lần.
- NFR-PERF-02 bậc thang từ 60 đến 240, đo 3 lần.
- Nếu năng lực đo được dưới 160 thì tính lại tải đỉnh theo quy tắc 70 % ở mục 3 và ghi rõ.
