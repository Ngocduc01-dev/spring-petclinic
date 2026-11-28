# op06: POST /owners/{ownerId}/edit

Xử lý ở `OwnerController.processUpdateOwnerForm` (owner/OwnerController.java). Loại tác vụ: T3 gửi form. Phân loại: **Có điều kiện**.

Tham số: ownerId.

Kết quả có thể (đọc từ lệnh return): 200 HTML (owners/createOrUpdateOwnerForm); 302 → /owners/{ownerId}/edit; 302 → /owners/{ownerId}.

Form Owner:
- `address` (String) @NotBlank @Size(max = 255)
- `city` (String) @NotBlank @Size(max = 80)
- `telephone` (String) @NotBlank @Pattern(regexp = "\\d{10}")
- `firstName` (String) @Size(max = 30) @NotBlank
- `lastName` (String) @Size(max = 30) @NotBlank
- controller từ chối `id` khi `!Objects.equals(owner.getId(), ownerId)`

Lý do phân loại: cần ownerId có trong dữ liệu mẫu (id sai → 500); ghi đè bản ghi có sẵn; phải gửi đủ trường form Owner; sai thì trả 200 (không phải 4xx).

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/edit → POST /owners/{ownerId}/edit.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| POST `/owners/1/edit` | hợp lệ | 302 | /owners/1 |
| POST `/owners/1/edit` | lặp lại | 302 | /owners/1 |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| POST /owners/1/edit | 6,02 | 16,74 |
