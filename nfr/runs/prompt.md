# 1. NHIỆM VỤ

Bạn là kỹ sư kiểm thử hiệu năng. Hãy viết **một yêu cầu phi chức năng về hiệu năng** cho ứng dụng web ở mục 3, theo đặc tính *Performance efficiency* của ISO/IEC 25010, rồi viết **một file kịch bản k6** để đo yêu cầu đó.

- Yêu cầu phải có **số lượng tường minh**: với tải bao nhiêu, trên hạ tầng nào, thì phải đáp ứng con số nào. Không dùng các từ "nhanh", "tốt", "ổn định" thay cho con số.
- Kết quả đo phải kết luận được **đạt / không đạt** và **đạt ở mức nào**.

---

# 2. KHÁI NIỆM

- **ISO/IEC 25010 – Performance efficiency** gồm 3 đặc tính con:
  - *Time behaviour*: thời gian phản hồi và thông lượng đáp ứng yêu cầu.
  - *Resource utilization*: lượng và loại tài nguyên (CPU, RAM) sử dụng đáp ứng yêu cầu.
  - *Capacity*: giới hạn tối đa của một tham số (số người dùng đồng thời, số request/giây) đáp ứng yêu cầu.
- **ISO/IEC/IEEE 29148**: một yêu cầu tốt phải cần thiết, rõ nghĩa (chỉ hiểu được một cách), đầy đủ, đơn nhất (một yêu cầu một ý), khả thi, **kiểm chứng được**, nhất quán.
- **Planguage** (Tom Gilb): cách viết yêu cầu định lượng bằng các từ khoá:
  - `Tag`: tên ngắn của yêu cầu · `Gist`: ý chính một câu · `Ambition`: mục đích.
  - `Scale`: đơn vị đo, có tham số trong ngoặc vuông (ví dụ `p95 thời gian phản hồi (ms) của [kịch bản] khi có [số người dùng] trên [hạ tầng]`).
  - `Meter`: cách đo cụ thể (công cụ, thời lượng, cách tính).
  - `Fail` (hoặc `Must`): ngưỡng tối thiểu, vượt qua là **không đạt**.
  - `Goal` (hoặc `Plan`): mức mục tiêu mong muốn · `Stretch`: mức vượt kỳ vọng.
  - `Qualifier`: điều kiện áp dụng `[...]` · `Source`: căn cứ chọn con số.
- **Phân vị (percentile)**: p95 = 95% số request nhanh hơn giá trị này. Dùng p95, p99 thay cho trung bình vì trung bình che mất các request chậm.
- **Mô hình tải mở và đóng**: mô hình đóng (`constant-vus`, `ramping-vus`) — mỗi người dùng ảo chờ request trước xong mới gửi tiếp, nên khi hệ thống chậm thì tải tự giảm. Mô hình mở (`constant-arrival-rate`, `ramping-arrival-rate`) — request đến theo tốc độ cố định bất kể hệ thống chậm hay nhanh, giống người dùng thật trên Internet.
- **Ngưỡng k6 (thresholds)**: ví dụ `http_req_duration: ['p(95)<500']`, `http_req_failed: ['rate<0.01']`. Ngưỡng sai thì k6 thoát với mã khác 0, nghĩa là **không đạt**.

---

# 3. ĐẦU VÀO

## 3.1. Ứng dụng cần đo

Spring PetClinic (https://github.com/spring-projects/spring-petclinic, commit 500158f, 2026-09-29): ứng dụng web quản lý phòng khám thú y, Spring Boot 4.1.0, Java 17, giao diện HTML (Thymeleaf), cổng 8080.

Đặc điểm ảnh hưởng hiệu năng (công cụ đọc từ mã nguồn):
- `Owner.pets` (List<Pet>) nạp kiểu EAGER: mỗi lần nạp Owner là nạp luôn toàn bộ pets.
- `OwnerController`: 5 dòng / trang.
- `Pet.visits` (Set<Visit>) nạp kiểu EAGER: mỗi lần nạp Pet là nạp luôn toàn bộ visits.
- `Vet.specialties` (Set<Specialty>) nạp kiểu EAGER: mỗi lần nạp Vet là nạp luôn toàn bộ specialties.
- `VetController`: 5 dòng / trang.
- Bộ nhớ đệm `@Cacheable("vets")` trên `VetRepository.findAll()` (vet/VetRepository.java).
- Bộ nhớ đệm `@Cacheable("vets")` trên `VetRepository.findAll(Pageable pageable)` (vet/VetRepository.java).
- `spring.jpa.open-in-view=false` (application.properties).
- `spring.jpa.properties.hibernate.default_batch_fetch_size=16` (application.properties).
- `database=h2` (application.properties).
- Không cấu hình `server.tomcat.*` → dùng mặc định của Spring Boot.
- Không cấu hình `spring.datasource.hikari.*` → dùng mặc định của Spring Boot.

## 3.2. Các endpoint (lấy từ mã nguồn controller)

| Phương thức | Đường dẫn | Tham số | Kết quả có thể (đọc từ lệnh return) | Xử lý tại |
|---|---|---|---|---|
| GET | `/` | – | 200 HTML (welcome) | WelcomeController.welcome |
| GET | `/oups` **(không dùng)** | – | ném RuntimeException (cố ý gây lỗi 500) | CrashController.triggerException |
| GET | `/owners` | page (mặc định 1), lastName (gắn vào Owner) | 302 → /owners; 200 HTML (owners/findOwners); 302 → /owners/ + owner.getId(); 200 HTML (owners/ownersList) | OwnerController.processFindForm |
| GET | `/owners/{ownerId}` | ownerId | 200 HTML (owners/ownerDetails) | OwnerController.showOwner |
| GET | `/owners/{ownerId}/edit` | ownerId | 200 HTML (owners/createOrUpdateOwnerForm) | OwnerController.initUpdateOwnerForm |
| POST | `/owners/{ownerId}/edit` | ownerId | 200 HTML (owners/createOrUpdateOwnerForm); 302 → /owners/{ownerId}/edit; 302 → /owners/{ownerId} | OwnerController.processUpdateOwnerForm |
| GET | `/owners/{ownerId}/pets/{petId}/edit` | ownerId, petId | 200 HTML (pets/createOrUpdatePetForm) | PetController.initUpdateForm |
| POST | `/owners/{ownerId}/pets/{petId}/edit` | ownerId, petId | 200 HTML (pets/createOrUpdatePetForm); 302 → /owners/{ownerId} | PetController.processUpdateForm |
| GET | `/owners/{ownerId}/pets/{petId}/visits/new` | ownerId, petId | 200 HTML (pets/createOrUpdateVisitForm) | VisitController.initNewVisitForm |
| POST | `/owners/{ownerId}/pets/{petId}/visits/new` | ownerId, petId | 200 HTML (pets/createOrUpdateVisitForm); 302 → /owners/{ownerId} | VisitController.processNewVisitForm |
| GET | `/owners/{ownerId}/pets/new` | ownerId | 200 HTML (pets/createOrUpdatePetForm) | PetController.initCreationForm |
| POST | `/owners/{ownerId}/pets/new` | ownerId | 200 HTML (pets/createOrUpdatePetForm); 302 → /owners/{ownerId} | PetController.processCreationForm |
| GET | `/owners/find` | – | 200 HTML (owners/findOwners) | OwnerController.initFindForm |
| GET | `/owners/new` | – | 200 HTML (owners/createOrUpdateOwnerForm) | OwnerController.initCreationForm |
| POST | `/owners/new` | – | 200 HTML (owners/createOrUpdateOwnerForm); 302 → /owners/ + owner.getId() | OwnerController.processCreationForm |
| GET | `/vets` | – | 200 JSON | VetController.showResourcesVetList |
| GET | `/vets.html` | page (mặc định 1) | 302 → /vets.html; 200 HTML (vets/vetList) | VetController.showVetList |

Trường của form gửi lên (POST), lấy từ chú thích trên entity, Validator và lệnh `rejectValue` trong controller:

- **Owner** (dùng ở POST `/owners/{ownerId}/edit`, POST `/owners/new`):
  - `address` (String) @NotBlank @Size(max = 255)
  - `city` (String) @NotBlank @Size(max = 80)
  - `telephone` (String) @NotBlank @Pattern(regexp = "\\d{10}")
  - `firstName` (String) @Size(max = 30) @NotBlank
  - `lastName` (String) @Size(max = 30) @NotBlank
  - OwnerController.processUpdateOwnerForm: `id` bị từ chối (mismatch) khi `!Objects.equals(owner.getId(), ownerId)`

- **Pet** (dùng ở POST `/owners/{ownerId}/pets/{petId}/edit`, POST `/owners/{ownerId}/pets/new`):
  - `birthDate` (LocalDate) @DateTimeFormat(pattern = "yyyy-MM-dd")
  - `type` (PetType) 
  - `name` (String) @NotBlank
  - PetValidator: `name` bị từ chối (required) khi `!StringUtils.hasText(name)`
  - PetValidator: `name` bị từ chối (size) khi `name.length() > MAX_NAME_LENGTH` (tối đa 30 ký tự)
  - PetValidator: `type` bị từ chối (required) khi `pet.isNew() && pet.getType() == null`
  - PetValidator: `birthDate` bị từ chối (required) khi `pet.getBirthDate() == null`
  - PetController.processUpdateForm: `name` bị từ chối (duplicate) khi `existingPet != null && !Objects.equals(existingPet.getId(), pet.getId())`
  - PetController.processUpdateForm: `birthDate` bị từ chối (typeMismatch.birthDate) khi `pet.getBirthDate() != null && pet.getBirthDate().isAfter(currentDate)`
  - PetController.processUpdateForm: `name` bị từ chối (duplicate) khi `bắt ngoại lệ DataIntegrityViolationException`
  - PetController.processCreationForm: `name` bị từ chối (duplicate) khi `StringUtils.hasText(pet.getName()) && pet.isNew() && owner.getPet(pet.getName(), true) != null`
  - PetController.processCreationForm: `birthDate` bị từ chối (typeMismatch.birthDate) khi `pet.getBirthDate() != null && pet.getBirthDate().isAfter(currentDate)`
  - PetController.processCreationForm: `name` bị từ chối (duplicate) khi `bắt ngoại lệ DataIntegrityViolationException`

- **Visit** (dùng ở POST `/owners/{ownerId}/pets/{petId}/visits/new`):
  - `date` (LocalDate) @DateTimeFormat(pattern = "yyyy-MM-dd")
  - `description` (String) @NotBlank @Size(max = 255)
  - VisitController.processNewVisitForm: `date` bị từ chối (typeMismatch.visitDate) khi `visit.getDate() != null && !visit.getDate().isAfter(LocalDate.now())`

- `PetType` trong form được gửi bằng **tên (name)** (PetTypeFormatter).
- Khi form không hợp lệ, ứng dụng trả lại trang form với mã 200 (không phải 4xx), nên phải kiểm cả mã 302 khi gửi thành công.

### Kết quả gửi thử

Công cụ gửi thử từng request tới ứng dụng vừa khởi động lại (1 lần mỗi request, không phải phép đo). Ngày hiện tại của container (UTC): **2026-11-28**.

| Request | Dữ liệu gửi | Mã | Chuyển tới | Loại | Byte |
|---|---|---|---|---|---|
| GET `/` | – | 200 | – | text/html | 2751 |
| GET `/owners/find` | – | 200 | – | text/html | 3360 |
| GET `/owners/new` | – | 200 | – | text/html | 5040 |
| GET `/owners` | – | 200 | – | text/html | 4792 |
| GET `/owners?lastName=` | – | 200 | – | text/html | 4792 |
| GET `/owners?lastName=Davis` | – | 200 | – | text/html | 3420 |
| GET `/owners?lastName=Franklin` | – | 302 | /owners/1 | – | 0 |
| GET `/owners?lastName=Khongco` | – | 200 | – | text/html | 3433 |
| GET `/owners?page=2` | – | 200 | – | text/html | 4785 |
| GET `/owners?page=99` | – | 302 | /owners?page=1 | – | 0 |
| GET `/owners/1` | – | 200 | – | text/html | 4343 |
| GET `/owners/999` | – | 500 | – | application/json | 106 |
| GET `/owners/1/edit` | – | 200 | – | text/html | 5092 |
| GET `/owners/1/pets/new` | – | 200 | – | text/html | 4650 |
| GET `/owners/1/pets/1/edit` | – | 200 | – | text/html | 4683 |
| GET `/owners/1/pets/1/visits/new` | – | 200 | – | text/html | 4357 |
| GET `/owners/1/pets/2/visits/new` | – | 500 | – | application/json | 122 |
| GET `/vets.html` | – | 200 | – | text/html | 4083 |
| GET `/vets.html?page=2` | – | 200 | – | text/html | 3575 |
| GET `/vets.html?page=99` | – | 302 | /vets.html?page=1 | – | 0 |
| GET `/vets` | – | 200 | – | application/json | 797 |
| GET `/oups` | – | 500 | – | application/json | 100 |
| POST `/owners/1/pets/1/visits/new` | ngày = mai: `date=2026-11-29&description=kham+dinh+ky` | 302 | /owners/1 | – | 0 |
| POST `/owners/1/pets/1/visits/new` | lặp lại: `date=2026-11-29&description=kham+dinh+ky` | 302 | /owners/1 | – | 0 |
| POST `/owners/1/pets/1/visits/new` | ngày = hôm nay: `date=2026-11-28&description=kham+dinh+ky` | 200 | – | text/html | 4642 |
| POST `/owners/1/pets/1/visits/new` | thiếu mô tả: `date=2026-11-29&description=` | 200 | – | text/html | 4615 |
| POST `/owners/new` | hợp lệ: `firstName=An&lastName=Nguyen&address=1+Le+Loi&city=Ha+Noi&telephone=0912345678` | 302 | /owners/11 | – | 0 |
| POST `/owners/new` | lặp lại: `firstName=An&lastName=Nguyen&address=1+Le+Loi&city=Ha+Noi&telephone=0912345678` | 302 | /owners/12 | – | 0 |
| POST `/owners/new` | SĐT 5 số: `firstName=An&lastName=Nguyen&address=1+Le+Loi&city=Ha+Noi&telephone=12345` | 200 | – | text/html | 5189 |
| POST `/owners/1/pets/new` | hợp lệ: `name=Probe&birthDate=2020-01-01&type=cat` | 302 | /owners/1 | – | 0 |
| POST `/owners/1/pets/new` | trùng tên: `name=Probe&birthDate=2020-01-01&type=cat` | 200 | – | text/html | 4789 |
| POST `/owners/1/edit` | hợp lệ: `firstName=George&lastName=Franklin&address=110+W.+Liberty+St.&city=Madison&telephone=6085551023` | 302 | /owners/1 | – | 0 |
| POST `/owners/1/edit` | lặp lại: `firstName=George&lastName=Franklin&address=110+W.+Liberty+St.&city=Madison&telephone=6085551023` | 302 | /owners/1 | – | 0 |
| POST `/owners/1/pets/1/edit` | hợp lệ: `name=Leo&birthDate=2010-09-07&type=cat` | 302 | /owners/1 | – | 0 |
| POST `/owners/1/pets/1/edit` | lặp lại: `name=Leo&birthDate=2010-09-07&type=cat` | 302 | /owners/1 | – | 0 |
| POST `/owners/1/pets/1/edit` | ngày sinh tương lai: `name=Leo&birthDate=2026-12-28&type=cat` | 200 | – | text/html | 4782 |


Kiểm chéo mã nguồn ↔ gửi thử: 36/36 request có mã trạng thái đúng như đọc từ mã; 17/17 endpoint đã được gửi thử. Id không tồn tại hoặc thú không thuộc chủ → ứng dụng ném IllegalArgumentException và trả **500** (bị tính là lỗi khi đo).

## 3.3. Dữ liệu có sẵn khi khởi động

CSDL H2 trong bộ nhớ, nạp lại từ `db/h2/data.sql` mỗi lần khởi động: 10 chủ nuôi, 13 thú cưng, 6 bác sĩ, 4 lịch khám, 6 loại thú (cat, dog, lizard, snake, bird, hamster).

| Id chủ | Họ tên | Thú cưng (id: tên, loại, số lịch khám) |
|---|---|---|
| 1 | George Franklin | 1: Leo, cat, 0 |
| 2 | Betty Davis | 2: Basil, hamster, 0 |
| 3 | Eduardo Rodriquez | 3: Rosy, dog, 0; 4: Jewel, dog, 0 |
| 4 | Harold Davis | 5: Iggy, lizard, 0 |
| 5 | Peter McTavish | 6: George, snake, 0 |
| 6 | Jean Coleman | 7: Samantha, cat, 2; 8: Max, cat, 2 |
| 7 | Jeff Black | 9: Lucky, bird, 0 |
| 8 | Maria Escobito | 10: Mulligan, dog, 0 |
| 9 | David Schroeder | 11: Freddy, bird, 0 |
| 10 | Carlos Estaban | 12: Lucky, dog, 0; 13: Sly, cat, 0 |

Cặp (id chủ, id thú) hợp lệ cho đường dẫn lịch khám: (1,1) (2,2) (3,3) (3,4) (4,5) (5,6) (6,7) (6,8) (7,9) (8,10) (9,11) (10,12) (10,13). Thú phải thuộc đúng chủ.

Tìm theo họ (`/owners?lastName=`, tìm theo tiền tố, không phân biệt hoa thường): Franklin → 1 người (id 1); Davis → 2 người (id 2, 4); Rodriquez → 1 người (id 3); McTavish → 1 người (id 5); Coleman → 1 người (id 6); Black → 1 người (id 7); Escobito → 1 người (id 8); Schroeder → 1 người (id 9); Estaban → 1 người (id 10). Để trống → cả 10 người.

Bác sĩ: James Carter; Helen Leary (radiology); Linda Douglas (surgery, dentistry); Rafael Ortega (surgery); Henry Stevens (radiology); Sharon Jenkins.

## 3.4. Hạ tầng đo (cố định, đã giới hạn bằng Docker)

- Máy chủ ứng dụng: container `petclinic` (image `petclinic:500158f`), giới hạn **1 vCPU, 1024 MiB RAM** (docker inspect). JVM 17.0.21.1+2 thấy 1 CPU, heap tối đa 596 MiB, bộ thu gom rác Serial (suy ra từ tên vùng nhớ heap: Eden Space, Survivor Space, Tenured Gen). Pool kết nối CSDL (HikariCP) tối đa 10 kết nối. 24 luồng JVM khi rảnh. (Số liệu đọc từ /actuator/metrics.)
- Máy sinh tải: container `k6` (image `grafana/k6:1.5.0`), giới hạn **1 vCPU, 512 MiB RAM** (docker compose config).
- Mạng: mạng nội bộ Docker (bridge) giữa 2 container, không giới hạn băng thông.
- Máy vật lý (máy mốc): 12th Gen Intel(R) Core(TM) i5-12500H, 12 lõi / 16 luồng, 15.7 GB RAM; Docker 29.8.0, máy ảo Docker 16 CPU / 7.6 GiB. Hai container bị giới hạn tài nguyên nên kết quả ít phụ thuộc máy vật lý.

## 3.5. Số đo nền (công cụ đo sẵn, 1 người dùng, không có tải)

Đo nền: 1 người dùng ảo (k6), làm nóng 60 s rồi đo 120 s, mỗi vòng 10 thao tác rồi nghỉ 1 s; 3 lần, mỗi lần khởi động lại ứng dụng; lấy trung vị.


| Trang / thao tác | p50 (ms) | p90 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Số mẫu/lần |
|---|---|---|---|---|---|---|
| / | 2,20 | 2,65 | 3,17 | 4,17 | 6,07 | 117 |
| /owners/find | 2,24 | 2,82 | 3,54 | 5,02 | 5,86 | 117 |
| /owners?lastName= | 5,39 | 6,94 | 7,50 | 8,10 | 9,57 | 117 |
| /owners?lastName=Davis | 3,32 | 4,36 | 4,78 | 5,40 | 5,83 | 117 |
| /owners/1 | 2,78 | 3,57 | 3,90 | 5,15 | 5,17 | 117 |
| /owners/6 | 2,78 | 3,56 | 4,05 | 4,95 | 5,22 | 117 |
| /vets.html | 2,49 | 3,13 | 3,74 | 4,76 | 5,17 | 117 |
| /vets | 0,93 | 1,15 | 1,24 | 1,45 | 1,52 | 117 |
| visit_form | 2,79 | 3,53 | 3,91 | 4,71 | 5,08 | 117 |
| visit_submit | 3,44 | 4,35 | 4,58 | 5,08 | 5,38 | 117 |
| **Tất cả (pha đo)** | 2,72 | 4,83 | 5,46 | 6,99 | 10,14 | 1170 |

| Lần | p50 | p95 | p99 | Max | Số yêu cầu | Lỗi | Checks đạt |
|---|---|---|---|---|---|---|---|
| 1 | 2,66 | 5,25 | 6,64 | 10,14 | 1170 | 0.00 % | 100.00 % |
| 2 | 2,72 | 5,59 | 6,99 | 11,70 | 1170 | 0.00 % | 100.00 % |
| 3 | 2,73 | 5,46 | 7,12 | 8,27 | 1170 | 0.00 % | 100.00 % |

Tài nguyên (docker stats 2 s/lần; CPU theo % của 1 lõi; RAM MiB):

| Lần | Pha | PetClinic CPU TB / max | PetClinic RAM max | k6 CPU TB / max | k6 RAM max |
|---|---|---|---|---|---|
| 1 | làm nóng | 16,91 / 54,22 % | 282,20 | 0,74 / 1,12 % | 13,06 |
| 1 | đo | 6,76 / 14,84 % | 301,20 | 0,67 / 0,93 % | 14,96 |
| 2 | làm nóng | 11,19 / 24,35 % | 285,10 | 0,75 / 1,03 % | 13,51 |
| 2 | đo | 5,87 / 16,49 % | 315,40 | 0,79 / 1,51 % | 14,90 |
| 3 | làm nóng | 13,41 / 43,78 % | 285,20 | 0,82 / 1,77 % | 13,57 |
| 3 | đo | 6,88 / 19,55 % | 302,00 | 0,68 / 0,93 % | 14,41 |


## 3.6. Đo bậc thang sơ bộ (công cụ đo sẵn, tăng dần tải)

Đo bậc thang sơ bộ (1 lần, chưa lặp lại): mô hình tải mở, mỗi yêu cầu chọn ngẫu nhiên 1 trong 10 thao tác của đo nền.

Mỗi bậc 90 s, mô hình tải mở (constant-arrival-rate), hỗn hợp 10 thao tác của đo nền.

| Tốc độ đặt (yêu cầu/s) | Thông lượng đạt (yêu cầu/s) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Lỗi | Bỏ lượt (dropped) | CPU PetClinic TB / max | RAM PetClinic max (MiB) | CPU k6 max |
|---|---|---|---|---|---|---|---|---|---|---|
| 20 | 20,01 | 3,16 | 6,07 | 7,78 | 10,53 | 0.00 % | 0 | 11,42 / 31,45 % | 320,30 | 2,81 % |
| 40 | 40,01 | 2,56 | 4,79 | 5,87 | 13,87 | 0.00 % | 0 | 17,05 / 34,98 % | 317,60 | 6,75 % |
| 80 | 80,01 | 2,24 | 4,49 | 5,77 | 13,67 | 0.00 % | 0 | 22,33 / 30,64 % | 318,00 | 6,14 % |
| 120 | 120,01 | 2,34 | 4,63 | 5,94 | 19,41 | 0.00 % | 0 | 30,63 / 46,22 % | 326,20 | 12,63 % |
| 160 | 160,01 | 2,44 | 5,27 | 6,63 | 41,51 | 0.00 % | 0 | 43,21 / 54,33 % | 332,70 | 8,69 % |
| 200 | 169,90 | 696,45 | 5746,54 | 9205,52 | 10019,01 | 0.65 % | 2710 | 99,19 / 103,99 % | 553,40 | 18,31 % |
| 240 | 157,70 | 808,14 | 6396,34 | 9998,83 | 10008,11 | 1.13 % | 7408 | 98,72 / 106,34 % | 583,10 | 14,39 % |


## 3.7. Phân loại thao tác (công cụ lọc, giống lọc đơn vị kiểm thử được)

Danh sách thao tác lấy từ 2 nguồn độc lập: đọc mã nguồn (17) và `/actuator/mappings` của ứng dụng đang chạy (17). **Khớp hoàn toàn.**

Công cụ phân loại từng thao tác theo các tiêu chí: đọc hay ghi; cần id hợp lệ không; gửi lặp lại cùng dữ liệu có còn thành công không (gửi thử 2 lần); có thêm bản ghi mới không; có liên kết trên giao diện không (đồ thị chuyển trang); chi phí xử lý (đo 1 người dùng, không nghỉ).

| Thao tác | Đọc / ghi | Số bước từ trang chủ | Lặp lại được | Thêm bản ghi | Chi phí p50 / p95 (ms) | Kết luận | Lý do |
|---|---|---|---|---|---|---|---|
| GET / | đọc | 0 | có | không | 3,51 / 5,15 | **Đưa vào** | – |
| GET /oups | đọc | 1 | có | không | – | **Loại** | cố ý ném ngoại lệ (trang minh hoạ lỗi) |
| GET /owners | đọc | 2 | có | không | 9,71 / 14,49 | **Đưa vào** | – |
| GET /owners/{ownerId} | đọc | 3 | có | không | 4,16 / 5,40 | **Đưa vào** | cần ownerId có trong dữ liệu mẫu (id sai → 500); đo: chậm dần khi chủ có thêm lịch khám (+11,5 ms p50 / 1000 lịch khám) |
| GET /owners/{ownerId}/edit | đọc | 4 | có | không | 3,92 / 5,02 | **Đưa vào** | cần ownerId có trong dữ liệu mẫu (id sai → 500) |
| POST /owners/{ownerId}/edit | ghi | 5 | có | không | 6,02 / 16,74 | **Có điều kiện** | cần ownerId có trong dữ liệu mẫu (id sai → 500); ghi đè bản ghi có sẵn; phải gửi đủ trường form Owner; sai thì trả 200 (không phải 4xx) |
| GET /owners/{ownerId}/pets/{petId}/edit | đọc | 4 | có | không | 5,31 / 13,37 | **Đưa vào** | cần ownerId, petId có trong dữ liệu mẫu (id sai → 500) |
| POST /owners/{ownerId}/pets/{petId}/edit | ghi | 5 | có | không | 5,60 / 8,82 | **Có điều kiện** | cần ownerId, petId có trong dữ liệu mẫu (id sai → 500); ghi đè bản ghi có sẵn; phải gửi đủ trường form Pet; sai thì trả 200 (không phải 4xx) |
| GET /owners/{ownerId}/pets/{petId}/visits/new | đọc | 4 | có | không | 4,40 / 6,32 | **Đưa vào** | cần ownerId, petId có trong dữ liệu mẫu (id sai → 500); đo: chậm dần khi chủ có thêm lịch khám (+11,6 ms p50 / 1000 lịch khám) |
| POST /owners/{ownerId}/pets/{petId}/visits/new | ghi | 5 | có | có | 5,41 / 7,54 | **Có điều kiện** | cần ownerId, petId có trong dữ liệu mẫu (id sai → 500); mỗi lần gửi thêm 1 bản ghi → dữ liệu tăng dần; phải gửi đủ trường form Visit; sai thì trả 200 (không phải 4xx); đo: mỗi 1000 lịch khám thêm cho 1 chủ làm trang của chủ đó chậm thêm ~11,5 ms (p50) |
| GET /owners/{ownerId}/pets/new | đọc | 4 | có | không | 4,69 / 8,11 | **Đưa vào** | cần ownerId có trong dữ liệu mẫu (id sai → 500) |
| POST /owners/{ownerId}/pets/new | ghi | 5 | **không** | có | 6,38 / 9,47 | **Có điều kiện** | cần ownerId có trong dữ liệu mẫu (id sai → 500); mỗi lần gửi thêm 1 bản ghi → dữ liệu tăng dần; gửi lại cùng dữ liệu bị từ chối (trùng tên) → mỗi lần phải đổi dữ liệu; phải gửi đủ trường form Pet; sai thì trả 200 (không phải 4xx) |
| GET /owners/find | đọc | 1 | có | không | 3,29 / 4,87 | **Đưa vào** | – |
| GET /owners/new | đọc | 2 | có | không | 3,22 / 4,48 | **Đưa vào** | – |
| POST /owners/new | ghi | 3 | có | có | 3,42 / 4,98 | **Có điều kiện** | mỗi lần gửi thêm 1 bản ghi → dữ liệu tăng dần; phải gửi đủ trường form Owner; sai thì trả 200 (không phải 4xx) |
| GET /vets | đọc | không có liên kết | có | không | 1,79 / 2,17 | **Có điều kiện** | không có liên kết nào trên giao diện dẫn tới (chỉ gọi trực tiếp) |
| GET /vets.html | đọc | 1 | có | không | 4,11 / 5,88 | **Đưa vào** | – |

Tổng: 10 đưa vào, 6 có điều kiện, 1 loại.

### Số đo chi phí và dữ liệu phình ra

1 người dùng ảo, ứng dụng vừa khởi động lại; làm nóng 60 s bằng các trang GET (đo GET trước), rồi 20 lần mỗi thao tác POST (đo POST sau).

Sau mỗi request được đo, người dùng ảo nghỉ 50 ms. Lý do: gửi liên tiếp không nghỉ thì 1 người dùng ảo đã dùng hết hạn mức 1 vCPU và container bị hãm CPU (kiểm riêng: GET /owners/1 liên tiếp 30 s → 194 request/s, hãm 258/317 chu kỳ 100 ms, p99 52 ms; nghỉ 50 ms → không bị hãm, p95 4,3 ms), khi đó p95 phản ánh việc bị hãm chứ không phải chi phí thao tác. Cả lần đo này (gồm làm nóng và thêm dữ liệu, 2 phần gửi liên tiếp): hãm 868/1888 chu kỳ, tổng 74,3 s.

#### Chi phí từng thao tác (50 lần mỗi thao tác, xếp từ tốn nhất theo p50)

| Thao tác | Mã mong đợi | Đúng mã | p50 (ms) | p95 (ms) | Max (ms) |
|---|---|---|---|---|---|
| GET /owners?lastName= | 200 | 100 % | 9,71 | 14,49 | 18,09 |
| POST /owners/1/pets/new | 302 | 100 % | 6,38 | 9,47 | 15,33 |
| POST /owners/1/edit | 302 | 100 % | 6,02 | 16,74 | 40,52 |
| POST /owners/1/pets/1/edit | 302 | 100 % | 5,60 | 8,82 | 13,25 |
| POST /owners/1/pets/1/visits/new | 302 | 100 % | 5,41 | 7,54 | 12,04 |
| GET /owners/1/pets/1/edit | 200 | 100 % | 5,31 | 13,37 | 34,94 |
| GET /owners?lastName=Davis | 200 | 100 % | 4,79 | 6,81 | 7,73 |
| GET /owners/1/pets/new | 200 | 100 % | 4,69 | 8,11 | 10,10 |
| GET /owners/1/pets/1/visits/new | 200 | 100 % | 4,40 | 6,32 | 11,67 |
| GET /owners/1 | 200 | 100 % | 4,16 | 5,40 | 6,99 |
| GET /vets.html | 200 | 100 % | 4,11 | 5,88 | 9,61 |
| GET /owners/1/edit | 200 | 100 % | 3,92 | 5,02 | 6,44 |
| GET / | 200 | 100 % | 3,51 | 5,15 | 7,09 |
| POST /owners/new | 302 | 100 % | 3,42 | 4,98 | 5,67 |
| GET /owners/find | 200 | 100 % | 3,29 | 4,87 | 6,12 |
| GET /owners/new | 200 | 100 % | 3,22 | 4,48 | 7,93 |
| GET /owners?lastName=Franklin | 302 | 100 % | 2,38 | 3,04 | 4,96 |
| GET /vets | 200 | 100 % | 1,79 | 2,17 | 2,44 |

#### Dữ liệu phình ra: thêm lịch khám cho thú 7 (chủ 6), 40 mẫu mỗi mức

Gửi lịch khám thành công: 100,0 %. `/owners/2` là trang đối chứng (chủ khác, không thêm dữ liệu).

| Số lịch khám thêm | /owners/6 p50 / p95 (ms) | /owners/6/pets/7/visits/new p50 / p95 (ms) | /owners?lastName=Coleman p50 / p95 (ms) | /owners/2 p50 / p95 (ms) |
|---|---|---|---|---|
| 0 | 4,73 / 6,42 | 4,71 / 6,17 | 2,45 / 3,27 | 4,62 / 10,01 |
| 250 | 7,61 / 13,93 | 6,94 / 10,99 | 2,83 / 3,75 | 4,37 / 6,10 |
| 500 | 11,97 / 19,22 | 10,61 / 16,65 | 3,34 / 4,60 | 4,71 / 6,65 |
| 1000 | 17,49 / 24,29 | 17,54 / 25,83 | 3,30 / 4,26 | 4,20 / 5,61 |
| 2000 | 27,87 / 38,95 | 27,44 / 38,86 | 4,16 / 6,47 | 3,70 / 4,66 |

Độ dốc p50 (bình phương tối thiểu): `/owners/6` 11,54 ms / 1000 lịch khám; `/owners/6/pets/7/visits/new` 11,61 ms / 1000 lịch khám; `/owners?lastName=Coleman` 0,77 ms / 1000 lịch khám; `/owners/2` -0,46 ms / 1000 lịch khám. Nghĩa là kịch bản tải có gửi lịch khám sẽ làm các trang của chủ nuôi đó chậm dần theo thời gian chạy; kết quả phụ thuộc thời lượng đo và cách phân bổ lịch khám cho các thú.


## 3.8. Đồ thị chuyển trang (người dùng đi được từ đâu tới đâu)

Công cụ đọc liên kết (`th:href`), form (`th:action`, `method="post"`) và menu chung trong các template Thymeleaf, ghép với trang mà mỗi endpoint trả về và lệnh chuyển hướng (302) trong controller. Nút = thao tác, cạnh = người dùng đi được từ thao tác này sang thao tác kia.

| Từ | Tới | Bằng |
|---|---|---|
| GET /owners | GET /owners/new | liên kết |
| GET /owners | GET / | liên kết, menu |
| GET /owners | GET /owners/{ownerId} | liên kết, chuyển hướng |
| GET /owners/{ownerId} | GET /owners/{ownerId}/edit | liên kết |
| GET /owners/{ownerId} | GET /owners/{ownerId}/pets/new | liên kết |
| GET /owners/{ownerId} | GET /owners/{ownerId}/pets/{petId}/edit | liên kết |
| GET /owners/{ownerId} | GET /owners/{ownerId}/pets/{petId}/visits/new | liên kết |
| GET /owners/{ownerId} | GET / | liên kết, menu |
| GET /owners/{ownerId}/edit | POST /owners/{ownerId}/edit | gửi form |
| GET /owners/{ownerId}/edit | GET / | liên kết, menu |
| POST /owners/{ownerId}/edit | GET /owners/{ownerId}/edit | chuyển hướng sau khi gửi |
| POST /owners/{ownerId}/edit | GET /owners/{ownerId} | chuyển hướng sau khi gửi |
| GET /owners/{ownerId}/pets/{petId}/edit | POST /owners/{ownerId}/pets/{petId}/edit | gửi form |
| GET /owners/{ownerId}/pets/{petId}/edit | GET / | liên kết, menu |
| POST /owners/{ownerId}/pets/{petId}/edit | GET /owners/{ownerId} | chuyển hướng sau khi gửi |
| GET /owners/{ownerId}/pets/{petId}/visits/new | POST /owners/{ownerId}/pets/{petId}/visits/new | gửi form |
| GET /owners/{ownerId}/pets/{petId}/visits/new | GET / | liên kết, menu |
| POST /owners/{ownerId}/pets/{petId}/visits/new | GET /owners/{ownerId} | chuyển hướng sau khi gửi |
| GET /owners/{ownerId}/pets/new | POST /owners/{ownerId}/pets/new | gửi form |
| GET /owners/{ownerId}/pets/new | GET / | liên kết, menu |
| POST /owners/{ownerId}/pets/new | GET /owners/{ownerId} | chuyển hướng sau khi gửi |
| GET /owners/find | GET /owners/new | liên kết |
| GET /owners/find | GET /owners | form tìm kiếm |
| GET /owners/find | GET / | liên kết, menu |
| GET /owners/new | POST /owners/new | gửi form |
| GET /owners/new | GET / | liên kết, menu |
| POST /owners/new | GET /owners/{ownerId} | chuyển hướng sau khi gửi |
| GET /vets.html | GET / | liên kết, menu |

Ngoài ra mọi trang dùng khung chung đều có menu tới: GET /owners/find, GET /vets.html, GET /oups.

Đường đi ngắn nhất từ trang chủ tới từng thao tác (giống liệt kê đường đi trên đồ thị dòng điều khiển):

| Thao tác | Số bước | Đường đi |
|---|---|---|
| GET / | 0 | GET / |
| GET /oups | 1 | GET / → GET /oups |
| GET /owners | 2 | GET / → GET /owners/find → GET /owners |
| GET /owners/{ownerId} | 3 | GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} |
| GET /owners/{ownerId}/edit | 4 | GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/edit |
| POST /owners/{ownerId}/edit | 5 | GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/edit → POST /owners/{ownerId}/edit |
| GET /owners/{ownerId}/pets/{petId}/edit | 4 | GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/{petId}/edit |
| POST /owners/{ownerId}/pets/{petId}/edit | 5 | GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/{petId}/edit → POST /owners/{ownerId}/pets/{petId}/edit |
| GET /owners/{ownerId}/pets/{petId}/visits/new | 4 | GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/{petId}/visits/new |
| POST /owners/{ownerId}/pets/{petId}/visits/new | 5 | GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/{petId}/visits/new → POST /owners/{ownerId}/pets/{petId}/visits/new |
| GET /owners/{ownerId}/pets/new | 4 | GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/new |
| POST /owners/{ownerId}/pets/new | 5 | GET / → GET /owners/find → GET /owners → GET /owners/{ownerId} → GET /owners/{ownerId}/pets/new → POST /owners/{ownerId}/pets/new |
| GET /owners/find | 1 | GET / → GET /owners/find |
| GET /owners/new | 2 | GET / → GET /owners/find → GET /owners/new |
| POST /owners/new | 3 | GET / → GET /owners/find → GET /owners/new → POST /owners/new |
| GET /vets | – | **không đi tới được từ giao diện** |
| GET /vets.html | 1 | GET / → GET /vets.html |


---

# 4. YÊU CẦU ĐỐI VỚI YÊU CẦU PHI CHỨC NĂNG VÀ KỊCH BẢN

- Chỉ viết **một** yêu cầu chính về *Time behaviour* (thời gian phản hồi khi có tải), kèm **một** yêu cầu phụ về *Capacity* (tải tối đa vẫn giữ được ngưỡng của yêu cầu chính). Không viết thêm yêu cầu khác.
- Mỗi con số phải có **căn cứ** (`Source`): số đo nền ở mục 3.5, giới hạn hạ tầng ở mục 3.4, hoặc một ngưỡng phổ biến được công nhận (ví dụ ngưỡng 1 giây của Nielsen về sự liền mạch khi thao tác, Apdex). Không bịa nguồn.
- Tải phải **vừa sức máy sinh tải** ở mục 3.4 (không để máy sinh tải bị quá tải trước ứng dụng).
- Kịch bản người dùng phải giống người dùng thật của phòng khám: xem trang chủ, tìm chủ nuôi, xem chi tiết, xem danh sách bác sĩ, thêm lịch khám; có thời gian nghỉ giữa các thao tác. Chỉ dùng endpoint ở mục 3.2 và id có ở mục 3.3.
- File k6 phải:
  - đọc địa chỉ ứng dụng từ biến môi trường `BASE_URL`;
  - có **2 scenario**: `load` (tải mục tiêu của yêu cầu chính) và `capacity` (tăng dần tải để tìm giới hạn), chạy **lần lượt**, không chồng lên nhau (dùng `startTime`);
  - gắn tag cho từng request (`tags: { name: '...' }`) và tag scenario để tách số liệu theo scenario;
  - đặt `thresholds` đúng bằng ngưỡng `Fail` của yêu cầu chính, áp cho riêng scenario `load` (ví dụ `'http_req_duration{scenario:load}'`);
  - có `check` cho mã trạng thái HTTP;
  - xuất kết quả bằng `handleSummary` ra file `summary.json` (và vẫn in tóm tắt ra màn hình bằng `textSummary` từ `https://jslib.k6.io/k6-summary/0.0.2/index.js`);
  - tổng thời gian chạy **không quá 12 phút**.

---

# 5. CÁC BƯỚC THỰC HIỆN

1. Đọc số đo nền (mục 3.5) và hạ tầng (mục 3.4); ước lượng thông lượng tối đa của ứng dụng trên 1 vCPU.
2. Xác định tải mục tiêu (số người dùng đồng thời hoặc số request/giây) phù hợp với một phòng khám và với hạ tầng, giải thích cách tính.
3. Viết yêu cầu chính và yêu cầu phụ theo Planguage, mỗi con số có `Source`.
4. Thiết kế kịch bản người dùng và mô hình tải (chọn executor, giải thích vì sao mô hình mở hay đóng).
5. Viết file k6.

---

# 6. KẾT QUẢ CẦN TRẢ VỀ

Trả lời bằng tiếng Việt, đúng 4 phần sau:

**A. Yêu cầu phi chức năng (Planguage)** – 2 khối văn bản, mỗi khối có đủ `Tag`, `Gist`, `Scale`, `Meter`, `Fail`, `Goal`, `Stretch` (nếu có), `Qualifier`, `Source`.

**B. Mô hình tải và kịch bản người dùng** – bảng các bước của một người dùng (endpoint, thời gian nghỉ), executor và tham số của từng scenario, cách tính tải mục tiêu.

**C. Bảng tiêu chí đánh giá** – mỗi dòng một chỉ số: chỉ số, cách lấy từ kết quả k6 (tên metric và tag), ngưỡng Fail, Goal, Stretch. Cuối bảng ghi quy tắc kết luận: Fail → "không đạt"; qua Fail nhưng chưa tới Goal → "đạt mức tối thiểu"; tới Goal → "đạt mục tiêu"; tới Stretch → "vượt mục tiêu".

Ngay sau bảng, ghi lại bảng đó dưới dạng một khối ```json có dạng:
```json
{"criteria": [{"id": "...", "metric": "http_req_duration", "tags": {"scenario": "load"}, "stat": "p(95)", "unit": "ms", "better": "lower", "fail": 0, "goal": 0, "stretch": 0}]}
```
(`stat` là một trong `p(90)`, `p(95)`, `p(99)`, `avg`, `rate`, `count`; `better` là `lower` hoặc `higher`).

**D. File k6** – một khối ```javascript duy nhất, dòng đầu là `// FILE: load_test.js`.

---

# 7. LƯU Ý

- Không dùng endpoint `/oups` (cố ý gây lỗi).
- Request POST phải gửi đủ trường của form (xem mục 3.2) để không bị lỗi kiểm tra dữ liệu.
- Mỗi lần đo, ứng dụng được khởi động lại từ đầu, nên dữ liệu luôn đúng như mục 3.3.
- Không tự đặt ngưỡng chỉ để "cho đạt": ngưỡng phải xuất phát từ căn cứ, kết quả đo mới quyết định đạt hay không.
