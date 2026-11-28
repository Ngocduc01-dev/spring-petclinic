# op01: GET /

Xử lý ở `WelcomeController.welcome` (system/WelcomeController.java). Loại tác vụ: T1 xem trang. Phân loại: **Đưa vào**.

Tham số: không có.

Kết quả có thể (đọc từ lệnh return): 200 HTML (welcome).

Lý do phân loại: không có điều kiện gì đặc biệt.

Đường đi từ trang chủ: GET /.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/` | – | 200 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| GET / | 3,51 | 5,15 |
