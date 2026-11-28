# op07: GET /owners/{ownerId}/pets/{petId}/edit

Xử lý ở `PetController.initUpdateForm` (owner/PetController.java). Loại tác vụ: T1 xem trang. Phân loại: **Đưa vào**.

Tham số: ownerId, petId.

Kết quả có thể (đọc từ lệnh return): 200 HTML (pets/createOrUpdatePetForm).

Lý do phân loại: cần ownerId, petId có trong dữ liệu mẫu (id sai → 500).

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/{petId}/edit.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/owners/1/pets/1/edit` | – | 200 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| GET /owners/1/pets/1/edit | 5,31 | 13,37 |
