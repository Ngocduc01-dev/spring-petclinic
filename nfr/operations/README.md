# Các thao tác của PetClinic

Mỗi file là một thao tác (endpoint), giống units/u0001 bên Ceres. Sinh tự động bằng `node tools/operations.mjs`, đừng sửa tay.

| ID | Thao tác | Loại | Phân loại | p50 (ms) |
|---|---|---|---|---|
| [op01](op01-GET.md) | GET `/` | T1 xem trang | Đưa vào | 3,51 |
| [op02](op02-GET-oups.md) | GET `/oups` | không dùng | Loại | – |
| [op03](op03-GET-owners.md) | GET `/owners` | T2 tìm chủ nuôi | Đưa vào | 9,71 |
| [op04](op04-GET-owners-ownerId.md) | GET `/owners/{ownerId}` | T1 xem trang | Đưa vào | 4,16 |
| [op05](op05-GET-owners-ownerId-edit.md) | GET `/owners/{ownerId}/edit` | T1 xem trang | Đưa vào | 3,92 |
| [op06](op06-POST-owners-ownerId-edit.md) | POST `/owners/{ownerId}/edit` | T3 gửi form | Có điều kiện | 6,02 |
| [op07](op07-GET-owners-ownerId-pets-petId-edit.md) | GET `/owners/{ownerId}/pets/{petId}/edit` | T1 xem trang | Đưa vào | 5,31 |
| [op08](op08-POST-owners-ownerId-pets-petId-edit.md) | POST `/owners/{ownerId}/pets/{petId}/edit` | T3 gửi form | Có điều kiện | 5,60 |
| [op09](op09-GET-owners-ownerId-pets-petId-visits-new.md) | GET `/owners/{ownerId}/pets/{petId}/visits/new` | T1 xem trang | Đưa vào | 4,40 |
| [op10](op10-POST-owners-ownerId-pets-petId-visits-new.md) | POST `/owners/{ownerId}/pets/{petId}/visits/new` | T3 gửi form | Có điều kiện | 5,41 |
| [op11](op11-GET-owners-ownerId-pets-new.md) | GET `/owners/{ownerId}/pets/new` | T1 xem trang | Đưa vào | 4,69 |
| [op12](op12-POST-owners-ownerId-pets-new.md) | POST `/owners/{ownerId}/pets/new` | T3 gửi form | Có điều kiện | 6,38 |
| [op13](op13-GET-owners-find.md) | GET `/owners/find` | T1 xem trang | Đưa vào | 3,29 |
| [op14](op14-GET-owners-new.md) | GET `/owners/new` | T1 xem trang | Đưa vào | 3,22 |
| [op15](op15-POST-owners-new.md) | POST `/owners/new` | T3 gửi form | Có điều kiện | 3,42 |
| [op16](op16-GET-vets.md) | GET `/vets` | không dùng | Có điều kiện | 1,79 |
| [op17](op17-GET-vets-html.md) | GET `/vets.html` | T1 xem trang | Đưa vào | 4,11 |
