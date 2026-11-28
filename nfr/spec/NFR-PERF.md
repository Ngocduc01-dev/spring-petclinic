# Đặc tả yêu cầu phi chức năng – Spring PetClinic (v1.2, 28/11/2026)

**Chuẩn tham chiếu (2):** ISO/IEC 25010:2023 (phân loại) · ISO/IEC/IEEE 29148:2018 (cách viết, kiểm chứng). Đối chiếu ISO/IEC 25023:2016 (đang ở trạng thái "sẽ sửa", https://www.iso.org/standard/35747.html): p95 ↔ PTb-2-G (đổi trung bình sang p95), thông lượng ↔ PTb-5-G, năng lực ↔ PCa-1-G
**Mẫu viết:** Planguage (Gilb, 2005) · **Căn cứ con số:** Nielsen (0,1 / 1 / 10 s) và số đo của nhóm

## 1. Loại tác vụ
| Mã | Loại | Thao tác | Kết quả đúng |
|---|---|---|---|
| T1 | Xem trang | GET `/`, `/owners/find`, `/owners/new`, `/owners/{id}`, `/owners/{id}/edit`, `/owners/{id}/pets/new`, `/owners/{id}/pets/{petId}/edit`, `/owners/{id}/pets/{petId}/visits/new`, `/vets.html` | 200 |
| T2 | Tìm chủ nuôi | GET `/owners?lastName=…` | 200 hoặc 302 |
| T3 | Gửi form | POST `…/visits/new`, `/owners/new`, `/owners/{id}/pets/new`, `/owners/{id}/edit`, `/owners/{id}/pets/{petId}/edit` | 302 |

**Yêu cầu lỗi** là yêu cầu có một trong các dấu hiệu sau:
- sai mã trạng thái;
- quá 10 s;
- lỗi kết nối;
- phản hồi rỗng.

Khi tính phân vị, yêu cầu lỗi được tính như **> 10 000 ms**.

## 2. Thang kết luận
| Mức | Càng nhỏ càng tốt (ms) | Càng lớn càng tốt (yêu cầu/giây) |
|---|---|---|
| Vượt mục tiêu | x ≤ Stretch | x ≥ Stretch |
| Đạt mục tiêu | Stretch < x ≤ Goal | Goal ≤ x < Stretch |
| Chấp nhận được | Goal < x < Fail | Fail < x < Goal |
| **Không đạt** | Fail ≤ x < Survival | Survival < x ≤ Fail |
| Thảm hoạ | x ≥ Survival | x ≤ Survival |

Quy tắc áp dụng thang:
- **Bằng Fail là không đạt.**
- **Đạt yêu cầu** khi ở mức "chấp nhận được" trở lên.
- **Nhiều tiêu chí:** kết luận của một yêu cầu là mức thấp nhất trong các tiêu chí của nó.
- **Lặp lại:** đo 3 lần, lấy trung vị. Lần nào rơi xuống mức thấp hơn thì ghi "không ổn định (k/3)".

## 3. NFR-PERF-01 – Thời gian phản hồi dưới tải (Time behaviour)
**Câu yêu cầu:** Khi yêu cầu đến với tốc độ 80 yêu cầu/giây (tải bình thường) hoặc 160 yêu cầu/giây (tải đỉnh) theo hỗn hợp OP-1, PetClinic phải trả kết quả đúng cho 95 % yêu cầu của từng loại tác vụ T1, T2, T3 trong thời gian dưới 1 000 ms.

| Thuộc tính | Nội dung |
|---|---|
| Scale | p95 thời gian phản hồi (ms) của loại [T1 / T2 / T3] ở tải [80 / 160 yêu cầu/giây] |
| Meter | k6 1.5.0, `constant-arrival-rate`. Làm nóng 60 s, đo 300 s mỗi mức tải. Khởi động lại container giữa các lần đo. 3 lần, lấy trung vị |
| Qualifier | PetClinic 1 vCPU / 1 GiB; k6 1 vCPU / 512 MiB; mạng nội bộ Docker (< 1 ms); máy chuẩn chung 12 luồng / 16 GB RAM; dữ liệu `data.sql`; hỗn hợp OP-1; lịch khám rải đều 13 thú, ngày = hôm nay + 7 |
| Past | 1 người dùng: p95 5,46 ms (3 lần). Đo bậc thang 1 lần, ở 160 yêu cầu/giây: p95 5,27 ms, 0 % lỗi |
| Nguồn của tải | Tải đỉnh = bậc cao nhất còn ổn định khi đo bậc thang. Tải bình thường = ½ tải đỉnh (giả định) |
| Quy ra người dùng | Little: người dùng ≈ tốc độ × (thời gian phản hồi + nghỉ). Giả định nghỉ 5 s: 80 và 160 yêu cầu/giây ≈ 400 và 800 người dùng cùng lúc |
| Rủi ro | Trang chủ nuôi chậm dần khi lịch khám tăng (+11,5 ms / 1000 lịch khám, Phase 3); container bị hãm CPU khi gần bão hòa (Phase 3) |
| Kiểm chứng | Test (29148 mục 6.5.2). Đạt khi cả 6 tiêu chí (3 loại × 2 mức tải) ở mức "chấp nhận được" trở lên |

| Mức | p95 | Căn cứ |
|---|---|---|
| Stretch | 10 ms | khoảng gấp đôi Past (5,46 ms) |
| Goal | 100 ms | Nielsen: 0,1 s là cảm giác tức thì |
| Fail | 1 000 ms | Nielsen: 1 s; ví dụ "95 % … dưới 1 s" của ISO 29148 mục 9.6.14 |
| Survival | 10 000 ms | Nielsen: 10 s là giới hạn giữ sự chú ý |

## 4. NFR-PERF-02 – Năng lực (Capacity)
**Câu yêu cầu:** Với hỗn hợp OP-1, PetClinic phải giữ p95 của cả ba loại tác vụ T1, T2, T3 dưới 1 000 ms khi tốc độ yêu cầu đến lớn hơn 160 yêu cầu/giây.

| Thuộc tính | Nội dung |
|---|---|
| Scale | Tốc độ đến cao nhất (yêu cầu/giây, bước 10) mà p95 của T1, T2, T3 đều < 1 000 ms trong suốt bậc 60 s |
| Meter | k6, mỗi bậc 60 s, từ 100 đến 250 yêu cầu/giây. 3 lần, lấy trung vị. Loại bậc có CPU k6 > 80 % |
| Qualifier | Như NFR-PERF-01 |
| Past | Bậc thang 1 lần: 160 yêu cầu/giây còn ổn định; 200 đã bão hòa; năng lực thật trong khoảng 160–200 |
| Quy ra người dùng | Kết quả × 5 (giả định nghỉ 5 s) |
| Kiểm chứng | Test (29148 mục 6.5.2). Đạt khi ở mức "chấp nhận được" trở lên |

| Mức | Tốc độ (yêu cầu/giây) | Căn cứ |
|---|---|---|
| Stretch | 320 (≈ 1 600 người) | 2 × tải đỉnh, giả định của nhóm |
| Goal | 240 (≈ 1 200 người) | 1,5 × tải đỉnh (dư 50 %), giả định của nhóm |
| Fail | 160 (≈ 800 người) | Tải đỉnh |
| Survival | 80 (≈ 400 người) | Tải bình thường |

## 5. Còn mở (nhóm cần cùng quyết)
- Tải đỉnh 160 sát điểm bão hòa: giữ (nói rõ lý do) hay hạ về 100–120 rồi tính lại NFR-PERF-02. Chốt sau khi đo lại bậc thang 3 lần.
- Fail 1 000 ms là thời gian người dùng cảm thấy; đo ở máy chủ qua mạng Docker. Trừ mạng và dựng trang (giả định 100 + 200 ms) thì máy chủ còn khoảng 700 ms. Giữ hay hạ.
- Kiểm thử chuẩn 15–20 % tải dự kiến (giáo trình 10.3.2.2): làm hay bỏ.
- **OP-1** (tỉ lệ T1 / T2 / T3 và thời gian nghỉ) do Phase 4 đề xuất và nhóm duyệt trước khi đo.
- Tải bình thường = ½ tải đỉnh là giả định; có số liệu sử dụng thật thì thay.
