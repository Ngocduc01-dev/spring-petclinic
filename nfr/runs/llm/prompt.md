# 1. NHIỆM VỤ

Bạn là kỹ sư kiểm thử hiệu năng. Nhóm đã chốt 2 yêu cầu phi chức năng về hiệu năng chịu tải cho ứng dụng web Spring PetClinic (mục 3.1). Hãy viết **một file kịch bản k6** để đo đúng 2 yêu cầu đó, và **một bảng tiêu chí chấm** khớp với yêu cầu.

Không được tự đặt lại con số. Mọi tốc độ tải, tỉ lệ thao tác, ngưỡng đều lấy từ mục 3.1.

---

# 2. KHÁI NIỆM

- **Mô hình tải mở** (`constant-arrival-rate` của k6): yêu cầu đến theo tốc độ cố định, kể cả khi ứng dụng chậm. Ngược lại với mô hình đóng (`constant-vus`), trong đó người dùng ảo chờ phản hồi rồi mới gửi tiếp, nên tải tự giảm khi ứng dụng chậm (coordinated omission).
- **p95**: 95 % yêu cầu nhanh hơn hoặc bằng giá trị này.
- **Hồ sơ vận hành (OP-1)**: tỉ lệ các nhiệm vụ của người dùng. Máy chủ chỉ thấy tốc độ đến, nên có thể phát từng yêu cầu độc lập, chọn ngẫu nhiên theo đúng tỉ lệ của OP-1, không cần giả lập từng người đi đủ luồng.
- **Planguage**: các mức Survival / Fail / Goal / Stretch. Bằng Fail là không đạt.
- **k6**: custom metric `Trend`, `Counter` trong `k6/metrics`; tag của scenario được gắn vào mọi metric phát ra trong scenario đó; `handleSummary(data)` trả về object {đường dẫn file: nội dung}.

---

# 3. ĐẦU VÀO

## 3.1. Yêu cầu đã chốt (spec/NFR-PERF.md)

#### Đặc tả yêu cầu phi chức năng – Spring PetClinic (v1.3, 28/11/2026)

**Chuẩn tham chiếu (2):** ISO/IEC 25010:2023 (phân loại) · ISO/IEC/IEEE 29148:2018 (cách viết, kiểm chứng).
Đối chiếu ISO/IEC 25023:2016 (đang ở trạng thái "sẽ sửa", https://www.iso.org/standard/35747.html): p95 ↔ PTb-2-G (đổi trung bình sang p95), thông lượng ↔ PTb-5-G, năng lực ↔ PCa-1-G.
**Mẫu viết:** Planguage (Gilb, 2005). **Căn cứ con số:** Nielsen (0,1 / 1 / 10 s), web.dev TTFB, lý thuyết hàng đợi, số đo của nhóm.

## 1. Loại thao tác
| Mã | Loại | Thao tác | Kết quả đúng |
|---|---|---|---|
| T1 | Xem trang | GET `/`, `/owners/find`, `/owners/new`, `/owners/{id}`, `/owners/{id}/edit`, `/owners/{id}/pets/new`, `/owners/{id}/pets/{petId}/edit`, `/owners/{id}/pets/{petId}/visits/new`, `/vets.html` | 200 |
| T2 | Tìm chủ nuôi | GET `/owners?lastName=…` | 200 hoặc 302 |
| T3 | Gửi form | POST `…/visits/new`, `/owners/new`, `/owners/{id}/pets/new`, `/owners/{id}/edit`, `/owners/{id}/pets/{petId}/edit` | 302 |

**Yêu cầu lỗi:** sai mã trạng thái, quá 10 s, lỗi kết nối hoặc phản hồi rỗng. Khi tính phân vị, yêu cầu lỗi được tính như > 10 000 ms.

## 2. Hồ sơ vận hành OP-1 (giả định của nhóm)
Một nhân viên phòng khám làm từng nhiệm vụ theo đường đi trên đồ thị chuyển trang (Phase 3), nghỉ khoảng 5 s giữa hai bước.

| Nhiệm vụ | Tỉ lệ | Các bước | T1 / T2 / T3 |
|---|---|---|---|
| A. Tra cứu chủ nuôi | 35 % | trang chủ → tìm chủ nuôi → tìm theo họ → trang chủ nuôi | 3 / 1 / 0 |
| B. Đặt lịch khám | 30 % | trang chủ → tìm → tìm theo họ → trang chủ nuôi → form lịch khám → gửi → trang chủ nuôi | 5 / 1 / 1 |
| C. Thêm thú mới | 10 % | … → trang chủ nuôi → form thêm thú → gửi → trang chủ nuôi | 5 / 1 / 1 |
| D. Thêm chủ nuôi mới | 10 % | trang chủ → tìm → form thêm chủ → gửi → trang chủ nuôi | 4 / 0 / 1 |
| E. Xem bác sĩ | 10 % | trang chủ → danh sách bác sĩ | 2 / 0 / 0 |
| F. Sửa thông tin chủ nuôi | 5 % | … → trang chủ nuôi → form sửa → gửi → trang chủ nuôi | 5 / 1 / 1 |

Trung bình mỗi nhiệm vụ có 5,25 yêu cầu. Hỗn hợp yêu cầu: **T1 74 %, T2 15 %, T3 10,5 %**.

Với bước tìm theo họ, chọn ngẫu nhiên trong các họ có sẵn; 10 % số lần để trống. Không đưa sửa thú vào vì giống sửa chủ nuôi.

Khi phát tải, k6 chọn ngẫu nhiên từng yêu cầu theo đúng tỉ lệ trên, với tốc độ cố định (mô hình mở). Máy chủ chỉ thấy tốc độ đến, nên không cần giả lập từng người đi đủ luồng.

Thời gian nghỉ chỉ dùng để quy ra người dùng: **người dùng ≈ tốc độ × (thời gian phản hồi + 5 s) ≈ tốc độ × 5** (định luật Little).

## 3. Mức tải
| Mức | Yêu cầu/giây | ≈ người dùng | Căn cứ |
|---|---|---|---|
| Kiểm thử chuẩn | 20 | 100 | khoảng 20 % tải đỉnh (giáo trình 10.3.2.2: 15–20 % tải dự kiến) |
| Tải bình thường | 55 | 275 | ½ tải đỉnh (giả định của nhóm) |
| Tải đỉnh | 110 | 550 | 70 % năng lực đã đo |

Tải đỉnh tính như sau:
1. **Năng lực đã đo:** đo bậc thang 1 lần, 160 yêu cầu/giây còn ổn định, 200 đã bão hòa ⇒ lấy cận dưới là 160.
2. **Lý thuyết hàng đợi:** thời gian phản hồi ≈ S / (1 − U), với S là thời gian xử lý một yêu cầu và U là mức sử dụng. Ở 70 % sử dụng, thời gian phản hồi tăng khoảng 3,3 lần so với lúc rảnh; ở 90 % tăng khoảng 10 lần.
3. **Khuyến nghị:** các nguồn về lập kế hoạch năng lực đặt điểm gãy ở khoảng 70–80 %, và khuyên tải đỉnh của hệ phục vụ người dùng nằm ở khoảng 60–75 % năng lực.

⇒ Tải đỉnh = 70 % × 160 = 112, lấy tròn xuống **110**.

## 4. Thang kết luận
| Mức | Càng nhỏ càng tốt (ms) | Càng lớn càng tốt (yêu cầu/giây) |
|---|---|---|
| Vượt mục tiêu | x ≤ Stretch | x ≥ Stretch |
| Đạt mục tiêu | Stretch < x ≤ Goal | Goal ≤ x < Stretch |
| Chấp nhận được | Goal < x < Fail | Fail < x < Goal |
| **Không đạt** | Fail ≤ x < Survival | Survival < x ≤ Fail |
| Thảm hoạ | x ≥ Survival | x ≤ Survival |

Quy tắc áp dụng thang:
- **Bằng Fail là không đạt.**
- **Đạt yêu cầu:** từ mức "chấp nhận được" trở lên.
- **Nhiều tiêu chí:** kết luận của yêu cầu là mức thấp nhất trong các tiêu chí.
- **Lặp lại:** đo 3 lần, lấy trung vị. Lần nào tụt xuống mức thấp hơn thì ghi "không ổn định (k/3)".

## 5. NFR-PERF-01 – Thời gian phản hồi dưới tải (Time behaviour)
**Câu yêu cầu:** Khi yêu cầu đến với tốc độ 55 yêu cầu/giây (tải bình thường) hoặc 110 yêu cầu/giây (tải đỉnh) theo hồ sơ OP-1, PetClinic phải trả kết quả đúng cho 95 % yêu cầu của từng loại T1, T2, T3 trong thời gian dưới 800 ms.

| Thuộc tính | Nội dung |
|---|---|
| Scale | p95 thời gian phản hồi (ms) của loại [T1 / T2 / T3] ở tải [55 / 110 yêu cầu/giây] theo OP-1 |
| Meter | k6 1.5.0, `constant-arrival-rate`. Làm nóng 60 s, đo 300 s mỗi mức tải. Khởi động lại container giữa các lần. Đo 3 lần, lấy trung vị. Bỏ lần đo nếu CPU k6 > 80 % |
| Qualifier | PetClinic 1 vCPU / 1 GiB; k6 1 vCPU / 512 MiB; mạng nội bộ Docker (< 1 ms); máy chuẩn của nhóm 4 luồng / 8 GB RAM (số đo trong bài lấy trên i5-12500H, container vẫn giới hạn như trên); dữ liệu `data.sql`; lịch khám rải đều cho 13 thú, ngày = hôm nay + 7 |
| Past | 1 người dùng (kịch bản Phase 2): p95 5,46 ms, đo 3 lần. Kiểm thử chuẩn 20 yêu cầu/giây theo OP-1: sẽ đo trên máy chuẩn |
| Quy ra người dùng | 55 và 110 yêu cầu/giây ≈ 275 và 550 người dùng cùng lúc (giả định nghỉ 5 s) |
| Rủi ro | Trang chủ nuôi chậm dần khi lịch khám tăng (Phase 3: +11,5 ms cho mỗi 1000 lịch khám; ở tải đỉnh, 5 phút thêm khoảng 1 900 lịch khám rải cho 13 thú, ảnh hưởng vài ms). Container bị hãm CPU khi gần bão hòa |
| Kiểm chứng | Test (29148 mục 6.5.2). Đạt khi cả 6 tiêu chí (3 loại × 2 mức tải) ở mức "chấp nhận được" trở lên |

| Mức | p95 | Căn cứ |
|---|---|---|
| Stretch | 10 ms | khoảng gấp đôi số đo nền 5,46 ms |
| Goal | 100 ms | Nielsen: 0,1 s là cảm giác tức thì |
| Fail | 800 ms | web.dev: TTFB tốt ≤ 0,8 s; chừa khoảng 0,2 s cho trình duyệt nhận và dựng trang trong mốc 1 s của Nielsen |
| Survival | 10 000 ms | Nielsen: 10 s là giới hạn giữ sự chú ý; cũng là thời gian chờ tối đa |

Về mạng:
- TTFB của web.dev đã gồm cả thời gian đi qua mạng. Nhóm đo trong mạng Docker (< 1 ms), nên số đo gần như chỉ là thời gian của máy chủ.
- Khi báo kết quả, ghi kèm phần còn dư cho mạng = 800 − p95.
- Chọn Fail là 700, 800 hay 1 000 ms gần như không đổi kết luận. Ở bậc thang Phase 2, p95 nhảy thẳng từ khoảng 5 ms (160 yêu cầu/giây) lên 5,7 s (200 yêu cầu/giây), không có bậc nào nằm giữa.

## 6. NFR-PERF-02 – Năng lực (Capacity)
**Câu yêu cầu:** Với hồ sơ OP-1, PetClinic phải giữ p95 của cả ba loại T1, T2, T3 dưới 800 ms khi tốc độ yêu cầu đến lớn hơn 110 yêu cầu/giây.

| Thuộc tính | Nội dung |
|---|---|
| Scale | Tốc độ đến cao nhất (yêu cầu/giây, bước 10) mà p95 của T1, T2, T3 đều < 800 ms trong suốt bậc 60 s, theo OP-1 |
| Meter | k6, mỗi bậc 60 s, từ 60 đến 240 yêu cầu/giây. Đo 3 lần, lấy trung vị. Bỏ bậc có CPU k6 > 80 % |
| Qualifier | Như NFR-PERF-01 |
| Past | Bậc thang 1 lần (hỗn hợp Phase 2, chưa phải OP-1): 160 còn ổn định, 200 đã bão hòa |
| Kiểm chứng | Test (29148 mục 6.5.2). Đạt khi ở mức "chấp nhận được" trở lên |

| Mức | Yêu cầu/giây | ≈ người dùng | Căn cứ |
|---|---|---|---|
| Stretch | 220 | 1 100 | 2 × tải đỉnh: lúc tải đỉnh mới dùng ≤ 50 % năng lực |
| Goal | 165 | 825 | 1,5 × tải đỉnh: lúc tải đỉnh dùng ≤ 67 % năng lực, nằm trong khoảng 60–75 % được khuyên dùng |
| Fail | 110 | 550 | bằng tải đỉnh |
| Survival | 55 | 275 | bằng tải bình thường |

Tải đỉnh được chốt trước, dựa vào cận dưới của lần đo cũ. Phép kiểm thật cho NFR-PERF-02 là lần đo 3 lần trên máy chuẩn với OP-1.

## 7. Cần làm trên máy chuẩn
- Kiểm thử chuẩn ở 20 yêu cầu/giây theo OP-1, đo 3 lần: lấy Past mới cho NFR-PERF-01 và kiểm kịch bản chạy đúng.
- NFR-PERF-01 ở 55 và 110 yêu cầu/giây, đo 3 lần.
- NFR-PERF-02 bậc thang từ 60 đến 240, đo 3 lần.
- Nếu năng lực đo được dưới 160 thì tính lại tải đỉnh theo quy tắc 70 % ở mục 3 và ghi rõ.


## 3.2. Thao tác, form và kết quả gửi thử (công cụ đọc từ mã nguồn)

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

## 3.4. Đồ thị chuyển trang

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

## 3.5. Hạ tầng đo

- Máy chủ ứng dụng: container `petclinic` (image `petclinic:500158f`), giới hạn **1 vCPU, 1024 MiB RAM** (docker inspect). JVM 17.0.21.1+2 thấy 1 CPU, heap tối đa 596 MiB, bộ thu gom rác Serial (suy ra từ tên vùng nhớ heap: Eden Space, Survivor Space, Tenured Gen). Pool kết nối CSDL (HikariCP) tối đa 10 kết nối. 24 luồng JVM khi rảnh. (Số liệu đọc từ /actuator/metrics.)
- Máy sinh tải: container `k6` (image `grafana/k6:1.5.0`), giới hạn **1 vCPU, 512 MiB RAM** (docker compose config).
- Mạng: mạng nội bộ Docker (bridge) giữa 2 container, không giới hạn băng thông.
- Máy vật lý (máy mốc): 12th Gen Intel(R) Core(TM) i5-12500H, 12 lõi / 16 luồng, 15.7 GB RAM; Docker 29.8.0, máy ảo Docker 16 CPU / 7.6 GiB. Hai container bị giới hạn tài nguyên nên kết quả ít phụ thuộc máy vật lý.

---

# 4. YÊU CẦU ĐỐI VỚI KỊCH BẢN

File k6 phải theo đúng giao diện sau, vì công cụ của nhóm sẽ chạy và chấm nó tự động:

- Đọc biến môi trường:
  - `BASE_URL` (mặc định `http://petclinic:8080`), `OUT` (đường dẫn file kết quả), `WARM` (mặc định `60s`).
  - `MODE=const`: thêm `RATE` (yêu cầu/giây) và `DURATION` (mặc định `300s`).
  - `MODE=step`: thêm `RATES` (danh sách tốc độ, cách nhau bằng dấu phẩy, mặc định `60,70,...,240`) và `STAGE` (mặc định `60` giây).
- Scenario:
  - một scenario làm nóng ở 10 yêu cầu/giây trong `WARM`, tag `stage: 'warm'`;
  - `MODE=const`: một scenario tag `stage: 'measure'`;
  - `MODE=step`: mỗi tốc độ r một scenario tên `r<r>`, tag `stage: 'r<r>'`, chạy lần lượt (dùng `startTime`), không chồng nhau.
  - Tất cả dùng `constant-arrival-rate`, mỗi lần lặp gửi đúng 1 yêu cầu, có `maxVUs` đủ lớn.
- Mỗi yêu cầu chọn theo đúng tỉ lệ của OP-1 (mục 3.1 phần 2). Chỉ dùng các thao tác của T1, T2, T3, chỉ dùng id có trong mục 3.3, gửi đủ trường form hợp lệ.
- Metric:
  - `Trend` tên `rt_T1`, `rt_T2`, `rt_T3` (bật chế độ thời gian), ghi thời gian phản hồi của từng loại. Yêu cầu lỗi (sai mã trạng thái mong đợi, quá 10 s, lỗi kết nối) ghi giá trị **10001**.
  - `Counter` tên `bad_requests`, cộng 1 cho mỗi yêu cầu lỗi.
  - Không theo dõi chuyển hướng (`redirects: 0`) để kiểm được mã 302; `timeout: '10s'`.
- `options.thresholds`: với mỗi stage s, có `rt_T1{stage:s}`, `rt_T2{stage:s}`, `rt_T3{stage:s}`, `bad_requests{stage:s}`, `http_reqs{stage:s}` (để k6 xuất số liệu theo stage). Với `stage:measure`, ngưỡng của `rt_T*` là p95 < Fail của NFR-PERF-01.
- `summaryTrendStats` có `med`, `p(95)`, `p(99)`, `max`, `count`.
- `handleSummary` ghi toàn bộ `data` dạng JSON ra `OUT`.

---

# 5. CÁC BƯỚC THỰC HIỆN

1. Đọc mục 3.1, ghi lại tỉ lệ yêu cầu của từng bước trong OP-1.
2. Với từng bước, tìm thao tác tương ứng ở mục 3.2, mã trạng thái đúng, trường form, và id hợp lệ ở mục 3.3.
3. Chú ý các ràng buộc: ngày lịch khám phải sau ngày hiện tại của máy chủ; tên thú không được trùng trong cùng một chủ; gửi form sai thì ứng dụng trả 200 chứ không phải 4xx.
4. Viết file k6 theo mục 4.
5. Viết bảng tiêu chí khớp với mục 3.1.

---

# 6. KẾT QUẢ CẦN TRẢ VỀ

Trả lời bằng tiếng Việt, đúng 4 phần:

**A. Nhận xét yêu cầu** – tối đa 5 dòng: yêu cầu ở mục 3.1 có chỗ nào mơ hồ, không kiểm chứng được hoặc mâu thuẫn theo ISO/IEC/IEEE 29148 không. Không có thì ghi "không có".

**B. Cách hiện thực OP-1** – bảng: bước, thao tác (phương thức + đường dẫn), loại T1/T2/T3, tỉ lệ yêu cầu, mã trạng thái đúng, dữ liệu gửi.

**C. Bảng tiêu chí** – một khối ```json duy nhất:
```json
{"criteria": [{"id": "NFR-PERF-01/T1/55", "metric": "rt_T1", "tags": {"stage": "measure"}, "rate": 55, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 0, "fail": 0, "goal": 0, "stretch": 0}]}
```
Gồm 6 tiêu chí của NFR-PERF-01 (3 loại × 2 mức tải) và 1 tiêu chí của NFR-PERF-02 (`"metric": "capacity"`, `"unit": "req/s"`, `"better": "higher"`).

**D. File k6** – một khối ```javascript duy nhất, dòng đầu là `// FILE: load_test.js`.

---

# 7. LƯU Ý

- Không dùng `/oups` và `/vets` (JSON).
- Không dùng id không có trong mục 3.3 (id sai làm ứng dụng trả 500).
- Không đặt ngày cố định cho lịch khám.
- Không đổi dữ liệu mẫu theo cách làm sai kết quả tìm kiếm (ví dụ sửa họ của chủ nuôi).
- Kịch bản phải tự đủ, không import thư viện ngoài `k6/*`.
