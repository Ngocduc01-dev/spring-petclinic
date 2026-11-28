# op02: GET /oups

Xử lý ở `CrashController.triggerException` (system/CrashController.java). Loại tác vụ: không dùng. Phân loại: **Loại**.

Tham số: không có.

Kết quả có thể (đọc từ lệnh return): ném RuntimeException (cố ý gây lỗi 500).

Lý do phân loại: cố ý ném ngoại lệ (trang minh hoạ lỗi).

Đường đi từ trang chủ: GET / → GET /oups.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| GET `/oups` | – | 500 | – |

