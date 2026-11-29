# op04: GET /owners/{ownerId}

Xử lý ở `OwnerController.showOwner` (owner/OwnerController.java). Loại tác vụ: T1 xem trang. Phân loại: **Đưa vào**.

Tham số: ownerId.

Kết quả có thể (đọc từ lệnh return): 200 HTML (owners/ownerDetails).

Lý do phân loại: cần ownerId có trong dữ liệu mẫu (id sai → 500); đo: chậm dần khi chủ có thêm lịch khám (+11,5 ms p50 / 1000 lịch khám).

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners → GET /owners/{ownerId}.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/owners/1` | – | 200 | – |
| GET `/owners/999` | – | 500 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| GET /owners/1 | 4,16 | 5,40 |
