# op03: GET /owners

Xử lý ở `OwnerController.processFindForm` (owner/OwnerController.java). Loại tác vụ: T2 tìm chủ nuôi. Phân loại: **Đưa vào**.

Tham số: page (mặc định 1), lastName (gắn vào Owner).

Kết quả có thể (đọc từ lệnh return): 302 → /owners; 200 HTML (owners/findOwners); 302 → /owners/ + owner.getId(); 200 HTML (owners/ownersList).

Lý do phân loại: không có điều kiện gì đặc biệt.

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/owners` | – | 200 | – |
| GET `/owners?lastName=` | – | 200 | – |
| GET `/owners?lastName=Davis` | – | 200 | – |
| GET `/owners?lastName=Franklin` | – | 302 | /owners/1 |
| GET `/owners?lastName=Khongco` | – | 200 | – |
| GET `/owners?page=2` | – | 200 | – |
| GET `/owners?page=99` | – | 302 | /owners?page=1 |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| GET /owners?lastName= | 9,71 | 14,49 |
| GET /owners?lastName=Davis | 4,79 | 6,81 |
| GET /owners?lastName=Franklin | 2,38 | 3,04 |
