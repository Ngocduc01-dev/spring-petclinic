# op17: GET /vets.html

Xử lý ở `VetController.showVetList` (vet/VetController.java). Loại tác vụ: T1 xem trang. Phân loại: **Đưa vào**.

Tham số: page (mặc định 1).

Kết quả có thể (đọc từ lệnh return): 302 → /vets.html; 200 HTML (vets/vetList).

Lý do phân loại: không có điều kiện gì đặc biệt.

Đường đi từ trang chủ: GET / → GET /vets.html.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/vets.html` | – | 200 | – |
| GET `/vets.html?page=2` | – | 200 | – |
| GET `/vets.html?page=99` | – | 302 | /vets.html?page=1 |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| GET /vets.html | 4,11 | 5,88 |
