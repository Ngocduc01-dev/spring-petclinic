# Đặc tả yêu cầu phi chức năng – Spring PetClinic (v1.1, 28/11/2026)

**Chuẩn tham chiếu (2):** ISO/IEC 25010:2023 (phân loại) · ISO/IEC/IEEE 29148:2018 (cách viết, kiểm chứng)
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
| Qualifier | PetClinic 1 vCPU / 1 GiB; k6 1 vCPU / 512 MiB; dữ liệu `data.sql`; hỗn hợp OP-1; lịch khám rải đều 13 thú, ngày = hôm nay + 7 |
| Past | 1 người dùng: p95 5,46 ms. Đo bậc thang ở 160 yêu cầu/giây: p95 5,27 ms, 0 % lỗi |
| Nguồn của tải | Tải đỉnh = bậc cao nhất còn ổn định khi đo bậc thang. Tải bình thường = ½ tải đỉnh (giả định) |
| Rủi ro | Trang chủ nuôi chậm dần khi lịch khám tăng (+11,5 ms / 1000 lịch khám); container bị hãm CPU khi gần bão hòa |
| Kiểm chứng | Test. Đạt khi cả 6 tiêu chí (3 loại × 2 mức tải) ở mức "chấp nhận được" trở lên |

| Mức | p95 | Căn cứ |
|---|---|---|
| Stretch | 10 ms | Past 5,46 ms làm tròn lên |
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
| Past | 160 yêu cầu/giây còn ổn định; 200 yêu cầu/giây đã bão hòa |
| Kiểm chứng | Test. Đạt khi ở mức "chấp nhận được" trở lên |

| Mức | Tốc độ (yêu cầu/giây) | Căn cứ |
|---|---|---|
| Stretch | 320 | 2 × tải đỉnh |
| Goal | 240 | 1,5 × tải đỉnh (dự phòng 50 %) |
| Fail | 160 | Tải đỉnh |
| Survival | 80 | Tải bình thường |

## 5. Còn mở
- **OP-1** (tỉ lệ T1 / T2 / T3 và thời gian nghỉ) do Phase 4 đề xuất và nhóm duyệt trước khi đo.
- Tải bình thường = ½ tải đỉnh là giả định; có số liệu sử dụng thật thì thay.
