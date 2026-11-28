# op11: GET /owners/{ownerId}/pets/new

Xử lý ở `PetController.initCreationForm` (owner/PetController.java). Loại tác vụ: T1 xem trang. Phân loại: **Đưa vào**.

Tham số: ownerId.

Kết quả có thể (đọc từ lệnh return): 200 HTML (pets/createOrUpdatePetForm).

Lý do phân loại: cần ownerId có trong dữ liệu mẫu (id sai → 500).

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/new.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/owners/1/pets/new` | – | 200 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| GET /owners/1/pets/new | 4,69 | 8,11 |
