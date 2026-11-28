# op14: GET /owners/new

Xử lý ở `OwnerController.initCreationForm` (owner/OwnerController.java). Loại tác vụ: T1 xem trang. Phân loại: **Đưa vào**.

Tham số: không có.

Kết quả có thể (đọc từ lệnh return): 200 HTML (owners/createOrUpdateOwnerForm).

Lý do phân loại: không có điều kiện gì đặc biệt.

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners/new.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/owners/new` | – | 200 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| GET /owners/new | 3,22 | 4,48 |
