# op10: POST /owners/{ownerId}/pets/{petId}/visits/new

Xử lý ở `VisitController.processNewVisitForm` (owner/VisitController.java). Loại tác vụ: T3 gửi form. Phân loại: **Có điều kiện**.

Tham số: ownerId, petId.

Kết quả có thể (đọc từ lệnh return): 200 HTML (pets/createOrUpdateVisitForm); 302 → /owners/{ownerId}.

Form Visit:
- `date` (LocalDate) @DateTimeFormat(pattern = "yyyy-MM-dd")
- `description` (String) @NotBlank @Size(max = 255)
- controller từ chối `date` khi `visit.getDate() != null && !visit.getDate().isAfter(LocalDate.now())`

Lý do phân loại: cần ownerId, petId có trong dữ liệu mẫu (id sai → 500); mỗi lần gửi thêm 1 bản ghi → dữ liệu tăng dần; phải gửi đủ trường form Visit; sai thì trả 200 (không phải 4xx); đo: mỗi 1000 lịch khám thêm cho 1 chủ làm trang của chủ đó chậm thêm ~11,5 ms (p50).

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/{petId}/visits/new → POST /owners/{ownerId}/pets/{petId}/visits/new.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| POST `/owners/1/pets/1/visits/new` | ngày = mai | 302 | /owners/1 |
| POST `/owners/1/pets/1/visits/new` | lặp lại | 302 | /owners/1 |
| POST `/owners/1/pets/1/visits/new` | ngày = hôm nay | 200 | – |
| POST `/owners/1/pets/1/visits/new` | thiếu mô tả | 200 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| POST /owners/1/pets/1/visits/new | 5,41 | 7,54 |
