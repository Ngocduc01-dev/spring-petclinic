# op15: POST /owners/new

Xử lý ở `OwnerController.processCreationForm` (owner/OwnerController.java). Loại tác vụ: T3 gửi form. Phân loại: **Có điều kiện**.

Tham số: không có.

Kết quả có thể (đọc từ lệnh return): 200 HTML (owners/createOrUpdateOwnerForm); 302 → /owners/ + owner.getId().

Form Owner:
- `address` (String) @NotBlank @Size(max = 255)
- `city` (String) @NotBlank @Size(max = 80)
- `telephone` (String) @NotBlank @Pattern(regexp = "\\d{10}")
- `firstName` (String) @Size(max = 30) @NotBlank
- `lastName` (String) @Size(max = 30) @NotBlank

Lý do phân loại: mỗi lần gửi thêm 1 bản ghi → dữ liệu tăng dần; phải gửi đủ trường form Owner; sai thì trả 200 (không phải 4xx).

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners/new → POST /owners/new.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| POST `/owners/new` | hợp lệ | 302 | /owners/11 |
| POST `/owners/new` | lặp lại | 302 | /owners/12 |
| POST `/owners/new` | SĐT 5 số | 200 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| POST /owners/new | 3,42 | 4,98 |
