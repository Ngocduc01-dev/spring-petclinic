# op08: POST /owners/{ownerId}/pets/{petId}/edit

Xử lý ở `PetController.processUpdateForm` (owner/PetController.java). Loại tác vụ: T3 gửi form. Phân loại: **Có điều kiện**.

Tham số: ownerId, petId.

Kết quả có thể (đọc từ lệnh return): 200 HTML (pets/createOrUpdatePetForm); 302 → /owners/{ownerId}.

Form Pet:
- `birthDate` (LocalDate) @DateTimeFormat(pattern = "yyyy-MM-dd")
- `type` (PetType) 
- `name` (String) @NotBlank
- PetValidator từ chối `name` khi `!StringUtils.hasText(name)`
- PetValidator từ chối `name` khi `name.length() > MAX_NAME_LENGTH`
- PetValidator từ chối `type` khi `pet.isNew() && pet.getType() == null`
- PetValidator từ chối `birthDate` khi `pet.getBirthDate() == null`
- controller từ chối `name` khi `existingPet != null && !Objects.equals(existingPet.getId(), pet.getId())`
- controller từ chối `birthDate` khi `pet.getBirthDate() != null && pet.getBirthDate().isAfter(currentDate)`
- controller từ chối `name` khi `bắt ngoại lệ DataIntegrityViolationException`

Lý do phân loại: cần ownerId, petId có trong dữ liệu mẫu (id sai → 500); ghi đè bản ghi có sẵn; phải gửi đủ trường form Pet; sai thì trả 200 (không phải 4xx).

Đường đi từ trang chủ: GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/{petId}/edit → POST /owners/{ownerId}/pets/{petId}/edit.

Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):

| Request | Dữ liệu | Mã | Chuyển tới |
|---|---|---|---|
| POST `/owners/1/pets/1/edit` | hợp lệ | 302 | /owners/1 |
| POST `/owners/1/pets/1/edit` | lặp lại | 302 | /owners/1 |
| POST `/owners/1/pets/1/edit` | ngày sinh tương lai | 200 | – |

Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):

| Request | p50 (ms) | p95 (ms) |
|---|---|---|
| POST /owners/1/pets/1/edit | 5,60 | 8,82 |
