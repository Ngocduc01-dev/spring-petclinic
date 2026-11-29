# op16: GET /vets

Xử lý ở `VetController.showResourcesVetList` (vet/VetController.java). Loại tác vụ: không dùng. Phân loại: **Có điều kiện**.

Tham số: không có.

Kết quả có thể (đọc từ lệnh return): 200 JSON.

Lý do phân loại: không có liên kết nào trên giao diện dẫn tới (chỉ gọi trực tiếp).

Đường đi từ trang chủ: không có liên kết nào trên giao diện.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/vets` | – | 200 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| GET /vets | 1,79 | 2,17 |
