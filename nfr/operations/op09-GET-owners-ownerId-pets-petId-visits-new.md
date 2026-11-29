# op09: GET /owners/{ownerId}/pets/{petId}/visits/new

Xử lý ở `VisitController.initNewVisitForm` (owner/VisitController.java). Loại tác vụ: T1 xem trang. Phân loại: **Đưa vào**.

Tham số: ownerId, petId.

Kết quả có thể (đọc từ lệnh return): 200 HTML (pets/createOrUpdateVisitForm).

Lý do phân loại: cần ownerId, petId có trong dữ liệu mẫu (id sai → 500); đo: chậm dần khi chủ có thêm lịch khám (+11,6 ms p50 / 1000 lịch khám).

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/{petId}/visits/new.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/owners/1/pets/1/visits/new` | – | 200 | – |
| GET `/owners/1/pets/2/visits/new` | – | 500 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| GET /owners/1/pets/1/visits/new | 4,40 | 6,32 |
