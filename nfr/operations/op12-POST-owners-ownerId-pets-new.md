# op12: POST /owners/{ownerId}/pets/new

Xử lý ở `PetController.processCreationForm` (owner/PetController.java). Loại tác vụ: T3 gửi form. Phân loại: **Có điều kiện**.

Tham số: ownerId.

Kết quả có thể (đọc từ lệnh return): 200 HTML (pets/createOrUpdatePetForm); 302 → /owners/{ownerId}.

Form Pet:
- `birthDate` (LocalDate) @DateTimeFormat(pattern = "yyyy-MM-dd")
- `type` (PetType) 
- `name` (String) @NotBlank
- PetValidator từ chối `name` khi `!StringUtils.hasText(name)`
- PetValidator từ chối `name` khi `name.length() > MAX_NAME_LENGTH`
- PetValidator từ chối `type` khi `pet.isNew() && pet.getType() == null`
- PetValidator từ chối `birthDate` khi `pet.getBirthDate() == null`
- controller từ chối `name` khi `StringUtils.hasText(pet.getName()) && pet.isNew() && owner.getPet(pet.getName(), true) != null`
- controller từ chối `birthDate` khi `pet.getBirthDate() != null && pet.getBirthDate().isAfter(currentDate)`
- controller từ chối `name` khi `bắt ngoại lệ DataIntegrityViolationException`

Lý do phân loại: cần ownerId có trong dữ liệu mẫu (id sai → 500); mỗi lần gửi thêm 1 bản ghi → dữ liệu tăng dần; gửi lại cùng dữ liệu bị từ chối (trùng tên) → mỗi lần phải đổi dữ liệu; phải gửi đủ trường form Pet; sai thì trả 200 (không phải 4xx).

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/new → POST /owners/{ownerId}/pets/new.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| POST `/owners/1/pets/new` | hợp lệ | 302 | /owners/1 |
| POST `/owners/1/pets/new` | trùng tên | 200 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| POST /owners/1/pets/new | 6,38 | 9,47 |
