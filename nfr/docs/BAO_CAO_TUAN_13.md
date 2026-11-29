# BÁO CÁO TUẦN 13: KIỂM THỬ HIỆU NĂNG CHỊU TẢI CỦA SPRING PETCLINIC

## 1. Mục tiêu

Mục tiêu của nhóm trong tuần 13 là chọn một ứng dụng web trên GitHub, chọn đặc tính **hiệu năng chịu tải**, đặt ra các ngưỡng định lượng cụ thể (gắn với cấu hình máy và mức tải rõ ràng), rồi dùng công cụ đo để kết luận ứng dụng đạt hay không đạt và đạt ở mức nào. Mọi đánh giá chỉ dựa trên số đo thực tế và bảng ngưỡng chốt sẵn trước khi chạy, không dùng các nhận xét cảm tính như *"nhanh"*, *"tốt"* hay *"ổn định"*.

Ứng dụng nhóm chọn là **Spring PetClinic**. Toàn bộ bài đo chạy trong Docker để thành viên nào cũng dựng lại được trên cấu hình máy chung của nhóm (`4 luồng CPU, 8 GB RAM`). Code, kịch bản đo, bản đặc tả và dữ liệu chạy nằm trong repo [https://github.com/Ngocduc01-dev/spring-petclinic](https://github.com/Ngocduc01-dev/spring-petclinic) (nhánh `nfr-phase1-3`, thư mục `nfr/`).

## 2. Cách xây dựng yêu cầu và đặt ngưỡng

Nhóm kết hợp hai chuẩn quốc tế để vừa chọn đúng thứ cần đo, vừa viết ra thành các con số kiểm chứng được:

| Chuẩn                       | Vai trò                               | Phần áp dụng                                                                                                                             |
| :-------------------------- | :------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------- |
| **ISO/IEC 25010:2023**      | Chọn đặc tính chất lượng cần kiểm thử | Chọn mảng *Hiệu năng*: đo tốc độ phản hồi của từng thao tác và sức chịu tải tối đa của hệ thống.                                         |
| **ISO/IEC/IEEE 29148:2018** | Viết yêu cầu rõ nghĩa, đo kiểm được   | Tránh dùng từ mơ hồ; tách thành từng tiêu chí riêng lẻ, mỗi tiêu chí gắn một đại lượng đo và chạy kiểm tra ở cả tải thường lẫn cao điểm. |

Thay vì chỉ chấm *Đạt* hoặc *Trượt* ở một ngưỡng duy nhất, nhóm trình bày yêu cầu theo mẫu **Planguage** (Gilb, 2005) và quy trình đánh giá phân mức của **ISO/IEC 25040**: mỗi yêu cầu chia thành 4 ngưỡng từ tốt đến xấu (*Vượt mục tiêu*, *Mục tiêu*, *Ngưỡng đạt*, *Giới hạn dùng được*), gắn với cảm nhận thật của người dùng khi thao tác trên trình duyệt (bấm xong thấy ngay, chờ mở trang trong khoảng 1 giây, hay chờ quá 10 giây thì bỏ trang).

## 3. Các khái niệm chính dùng trong báo cáo

Trong báo cáo này, **request** là một lượt trình duyệt gửi yêu cầu tới máy chủ và nhận kết quả trả về (tốc độ tính bằng `req/s` – số request mỗi giây), còn **yêu cầu** dùng để chỉ yêu cầu phi chức năng (`NFR-PERF-01`, `NFR-PERF-02`).

* **Số người dùng và tốc độ gửi (`req/s`):** Giả sử mỗi nhân viên phòng khám dừng khoảng `5 giây` giữa hai lần thao tác. Khi máy chủ xử lý nhanh, theo định luật Little, tốc độ `1 req/s` tương đương khoảng `5` người đang dùng cùng lúc.
* **Thời gian phản hồi (`p95`):** Là mốc thời gian mà `95%` lượt gửi hoàn thành nhanh hơn hoặc bằng mức đó. Nhóm không dùng số trung bình vì nó dễ che mất các lượt bị chậm: ví dụ `95` lượt mất `5 ms` và `5` lượt mất `2 giây` vẫn cho trung bình `105 ms`, nhưng thực tế cứ 20 lượt thao tác lại có 1 người phải chờ tới `2 giây`. Ngoài ra, mọi lượt bị lỗi đều bị tính như chậm quá `10 giây` để lỗi không thể lọt qua bài chấm.
* **Điểm quá tải (bão hòa):** Khi còn đủ sức xử lý, ứng dụng trả hết các request gửi tới; nhưng khi CPU chạm trần, các request đến sau phải xếp hàng chờ làm thời gian phản hồi tăng vọt. Vì vậy tải cao điểm luôn phải đặt thấp hơn ngưỡng giới hạn này một khoảng an toàn.
* **5 mức kết luận:** Dựa vào vị trí số đo so với 4 ngưỡng đã chốt trước khi đo:

| Mức kết luận        | Tiêu chí thời gian (càng nhỏ càng tốt) | Tiêu chí năng lực (càng lớn càng tốt) |
| :------------------ | :------------------------------------- | :------------------------------------ |
| **Vượt mục tiêu**   | `x ≤ Stretch`                          | `x ≥ Stretch`                         |
| **Đạt mục tiêu**    | `Stretch < x ≤ Goal`                   | `Goal ≤ x < Stretch`                  |
| **Chấp nhận được**  | `Goal < x < Fail`                      | `Fail < x < Goal`                     |
| **Không đạt**       | `Fail ≤ x < Survival`                  | `Survival < x ≤ Fail`                 |
| **Không dùng được** | `x ≥ Survival`                         | `x ≤ Survival`                        |

Yêu cầu được tính là **đạt** từ mức *"Chấp nhận được"* trở lên (bằng đúng ngưỡng `Fail` là không đạt). Mỗi bài đo chạy lặp `3` lần và lấy **trung vị**; nếu có lần bị tụt xuống mức thấp hơn kết luận chung thì ghi chú *"không ổn định"*.

## 4. Project: Spring PetClinic

**Spring PetClinic** là ứng dụng web quản lý phòng khám thú y (tìm chủ nuôi, xem thú cưng, đặt lịch khám, xem danh sách bác sĩ), chạy trên Spring Boot 4.1.0 và Java 17 (cố định tại commit `500158f`). Các trang HTML được dựng trực tiếp từ máy chủ và dùng cơ sở dữ liệu nằm trong bộ nhớ với dữ liệu mẫu ban đầu gồm `10` chủ nuôi, `13` thú cưng, `6` bác sĩ và `4` lịch khám.

PetClinic phù hợp với bài kiểm thử này vì có đủ luồng web nhiều người dùng truy cập qua mạng, lại nhẹ để đóng gói Docker và tự reset dữ liệu sạch sẽ mỗi lần khởi động lại container.

## 5. Quá trình thực hiện

### 5.1. Đổi từ Ceres sang PetClinic và chọn hiệu năng chịu tải

Ban đầu nhóm tính làm tiếp trên **Ceres Solver** của tuần 11, nhưng Ceres chỉ là thư viện tính toán C++ chạy nội bộ, không có máy chủ web và cũng không có chuẩn hiệu năng công khai để chấm đạt hay không đạt. Vì vậy nhóm chuyển sang **Spring PetClinic**.

Khi cân nhắc các mảng kiểm thử khác nhau trên PetClinic, nhóm so sánh nhanh khả năng đo và phân mức của từng loại:

| Đặc tính                    | Kết quả đo                   | Đánh giá khả năng áp dụng                                                     |
| :-------------------------- | :--------------------------- | :---------------------------------------------------------------------------- |
| **Hiệu năng**               | `ms`, `req/s`                | Ra số liệu liên tục, so thẳng được với các mốc trải nghiệm người dùng.        |
| **Bảo mật**                 | Danh sách lỗi theo mức độ    | Khó quy về một thang điểm liên tục để chia nhiều mức đạt/không đạt.           |
| **Độ tin cậy**              | Thời gian phục hồi sau sự cố | Ứng dụng chạy đơn lẻ và tắt là mất dữ liệu tạm, ít tình huống phục hồi để đo. |
| **Trợ năng**                | Số lỗi giao diện             | Chỉ kiểm tra HTML, không đụng tới bài toán nhiều người dùng và tải máy chủ.   |
| **Tương thích trình duyệt** | Đúng / sai theo trình duyệt  | Gần như chỉ có đạt hoặc hỏng, không chia được nhiều mức.                      |

Từ bảng trên, nhóm chốt làm mảng **hiệu năng chịu tải**, vừa đo tốc độ phản hồi dưới tải thật (`NFR-PERF-01`), vừa đo giới hạn chịu tải tối đa của ứng dụng (`NFR-PERF-02`).

### 5.2. Chọn các bài kiểm thử phù hợp

Đọc giáo trình Kiểm thử phần mềm (mục 10.3.2.2), nhóm thấy kiểm thử hiệu năng được chia thành 6 dạng tùy theo mức tải và thời lượng chạy. Nhóm chọn 4 bài đo bám sát hai yêu cầu đã đặt và bỏ 2 bài không phù hợp với đặc thù đồ án:

| Loại kiểm thử         | Nội dung chính                                           | Nhóm có làm không                              | Mục đích                                                                         |
| :-------------------- | :------------------------------------------------------- | :--------------------------------------------- | :------------------------------------------------------------------------------- |
| **Đo nền (1 người)**  | Chỉ có 1 người dùng gửi lần lượt lúc server đang rảnh.   | Có (`3` lần, mỗi lần `120 s`)                  | Lấy mốc tốc độ tốt nhất lúc rảnh để đặt ngưỡng *Vượt mục tiêu*.                  |
| **Kiểm thử chuẩn**    | Chạy ở tải nhẹ (~20% tải cao điểm).                      | Có (`20 req/s`, `300 s`, `3` lần)              | Kiểm tra kịch bản chạy đúng, không phát sinh lỗi trước khi nâng tải.             |
| **Kiểm thử tải**      | Giữ ổn định ở tải bình thường và tải cao điểm.           | Có (`55` và `110 req/s`, `300 s`, `3` lần)     | Đo tốc độ thực tế để chấm `NFR-PERF-01`.                                         |
| **Kiểm thử quá tải**  | Tăng dần tốc độ gửi cho tới khi web bị chậm vượt ngưỡng. | Có (`60 → 240 req/s`, mỗi bậc `60 s`, `3` lần) | Tìm sức chịu tải tối đa của hệ thống cho `NFR-PERF-02`.                          |
| **Kiểm thử đột biến** | Cho tải tăng vọt bất ngờ rồi hạ xuống ngay.              | Không làm                                      | Phòng khám không có đặc thù bùng nổ truy cập tức thời.                           |
| **Kiểm thử độ bền**   | Giữ tải liên tục trong nhiều giờ.                        | Không làm                                      | Chạy quá lâu khó demo; dữ liệu thêm liên tục làm độ trễ tăng dần theo thời gian. |

### 5.3. Chọn công cụ đo

Nhóm khảo sát 17 công cụ đo tải phổ biến. Lúc đầu nhóm định dùng **JMeter** (vì ngay trong repo PetClinic có sẵn kịch bản `.jmx`) hoặc **Locust**. Tuy nhiên, khi đọc bài viết *"How NOT to Measure Latency"* của G. Tene và tài liệu của k6 về hiệu ứng **coordinated omission**, nhóm phát hiện hai công cụ này mặc định gửi theo kiểu *"đợi server trả lời xong mới gửi tiếp"*. Cách chạy này có một bẫy lớn: khi ứng dụng bắt đầu chậm đi, công cụ tự động giảm tốc độ gửi theo, làm số đo thu được trông nhanh hơn thực tế rất nhiều.

Để tránh sai lệch đó, nhóm chuyển sang **k6** (làm công cụ chính) và **Vegeta** (chạy đối chứng), vì cả hai giữ đúng tốc độ gửi đã đặt bất chấp ứng dụng phản hồi nhanh hay chậm:

| Công cụ     | Viết kịch bản              | Tự chấm ngưỡng      | Kết luận                                                                     |
| :---------- | :------------------------- | :------------------ | :--------------------------------------------------------------------------- |
| **k6**      | JavaScript, ngắn gọn       | Có sẵn              | **Dùng chính:** giữ đúng tốc độ gửi đặt trước, nhẹ máy, có sẵn Docker image. |
| **Vegeta**  | Danh sách URL              | Tự viết script chấm | **Dùng đối chứng:** chạy độc lập để kiểm chéo số liệu với k6.                |
| **JMeter**  | Giao diện kéo thả, XML dài | Phải cấu hình thêm  | **Loại:** mặc định đợi phản hồi mới gửi tiếp và khá nặng cho container nhỏ.  |
| **Gatling** | Java/Scala, phải biên dịch | Có sẵn              | **Loại:** làm được nhưng nặng và mất công biên dịch lại khi sửa kịch bản.    |
| **Locust**  | Python                     | Không có sẵn        | **Loại:** mặc định đợi phản hồi mới gửi tiếp.                                |

### 5.4. Dựng môi trường Docker và những vấn đề gặp khi chạy thử

Để kết quả không phụ thuộc vào máy mạnh hay yếu của từng thành viên, nhóm đóng gói toàn bộ trong Docker theo cấu hình máy chuẩn của nhóm (`4 luồng CPU, 8 GB RAM`):

| Lớp                       | Cấu hình                 | Mục đích                                                                 |
| :------------------------ | :----------------------- | :----------------------------------------------------------------------- |
| **Máy thật**              | 4 luồng CPU, 8 GB RAM    | Mốc cấu hình chung để cả nhóm chạy ra cùng một kết quả.                  |
| **Máy ảo Docker (WSL 2)** | Giới hạn 4 CPU, 8 GB RAM | Máy nào mạnh hơn đều phải khóa giới hạn Docker về đúng mức này.          |
| **Container PetClinic**   | 1 vCPU, 1 GB RAM         | Chạy ứng dụng được kiểm thử.                                             |
| **Container k6 / Vegeta** | 1 vCPU, 512 MB RAM       | Chạy công cụ gửi tải (hai công cụ chạy tách riêng, không chạy cùng lúc). |

Trong quá trình chạy thử ban đầu, nhóm gặp liên tiếp 3 vấn đề thực tế và đã xử lý ngay:

1. **Máy cá nhân mạnh hơn máy chuẩn:** Các lượt chạy thử đầu tiên thực hiện trên máy 16 luồng khi chưa khóa giới hạn Docker nên kết quả không đại diện cho cấu hình chung `4` luồng. Nhóm thiết lập tệp `.wslconfig` để ép giới hạn về đúng `4` luồng (lưu ý máy 8 GB RAM thật chỉ nên cấp 4 GB cho Docker để Windows không bị thiếu bộ nhớ) và xác định sẽ đo lại toàn bộ bảng kết quả mục 6 trên cấu hình chuẩn.
2. **Java mới khởi động chạy chậm:** Những lượt gửi đầu tiên ngay sau khi bật container mất gần `1 giây` vì Java chưa chạy ổn định. Nhóm thêm pha làm nóng `60 giây` ở tải nhẹ `10 req/s` trước mỗi bài đo và bỏ phần này khỏi kết quả.
3. **Chọn mức tải cao điểm từ lần đo dò giới hạn:** Khi đo thử tăng dần tải, PetClinic xử lý rất mượt quanh `5 ms` tới mức `160 req/s`, nhưng tới `200 req/s` thì CPU của container chạm trần, tốc độ xử lý tụt xuống quanh `170 req/s` và thời gian phản hồi vọt lên `5,7 giây`. Tham khảo lý thuyết hàng đợi (`R. Jain`, 1991) và tài liệu *Capacity Planning*, nhóm thấy không thể đặt tải cao điểm sát vùng `160 req/s` (vì khi CPU vượt khoảng `70–80%` thì độ trễ tăng vọt rất nhanh). Do đó nhóm lấy tải cao điểm ở khoảng **70% mức ổn định (`110 req/s`)** và tải bình thường bằng một nửa (**`55 req/s`**).

### 5.5. Quét code tìm danh sách thao tác và xử lý bẫy dữ liệu

Làm tương tự cách dùng công cụ phân tích mã nguồn (`libclang`) ở tuần 11, thay vì liệt kê tay từng đường dẫn dễ sót, nhóm viết script tự quét code PetClinic và đối chiếu với `/actuator/mappings` của ứng dụng đang chạy, khớp đủ `17/17` địa chỉ API. Từ đó nhóm bỏ 2 địa chỉ không dùng khi đo tải (`/oups` cố tình ném lỗi để demo trang lỗi và `/vets` trả JSON không có nút bấm trên giao diện), giữ lại `15` đường dẫn chia thành 3 nhóm theo độ nặng xử lý:

| Nhóm (ký hiệu)                                  | Chức năng và các endpoint cụ thể                                                                                                                                                                                                                                                                     | Kết quả đúng                                                          |
| :---------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| **`T1` – `GET` mở trang & form (`9` endpoint)** | Mở trang chủ (`/`), trang tìm (`/owners/find`), chi tiết chủ nuôi (`/owners/{ownerId}`), danh sách bác sĩ (`/vets.html`) và 5 trang form (`/owners/new`, `/owners/{ownerId}/edit`, `/owners/{ownerId}/pets/new`, `/owners/{ownerId}/pets/{petId}/edit`, `/owners/{ownerId}/pets/{petId}/visits/new`) | `200` (mở trang thành công)                                           |
| **`T2` – `GET` tìm kiếm (`1` endpoint)**        | Tìm chủ nuôi theo họ (`GET /owners?lastName=...`, có truy vấn CSDL)                                                                                                                                                                                                                                  | `200` (danh sách) hoặc `302` → `/owners/{ownerId}` (nếu khớp 1 người) |
| **`T3` – `POST` lưu dữ liệu (`5` endpoint)**    | Thêm/sửa chủ nuôi (`POST /owners/new`, `/owners/{ownerId}/edit`), thêm/sửa thú (`POST .../pets/new`, `.../pets/{petId}/edit`) và đặt lịch khám (`POST .../visits/new`)                                                                                                                               | `302` → `/owners/{ownerId}` (lưu xong, chuyển về trang chủ nuôi)      |

Khi cho script gửi thử `36` request mẫu gồm cả dữ liệu đúng và sai, nhóm phát hiện ra 4 điểm bắt buộc phải xử lý để kịch bản đo không bị đếm nhầm:
* **Gửi form sai vẫn trả mã `200`:** PetClinic hiện lại trang form kèm dòng báo lỗi chứ không trả mã `4xx`, nên với `POST` bắt buộc phải kiểm tra đúng mã chuyển hướng `302` mới tính là thành công.
* **Ngày đặt lịch khám phải ở tương lai:** Nếu gán một ngày cố định thì qua hôm sau kịch bản sẽ hỏng, nên script luôn tự tính bằng `hôm nay + 7 ngày`.
* **ID giả gây lỗi `500` và tên thú không được trùng trong cùng một chủ:** Script chỉ chọn các ID có thật trong dữ liệu mẫu và tự sinh tên thú mới không trùng ở mỗi lượt thêm.
* **Càng thêm nhiều dữ liệu trang càng chậm:** Thử thêm nhiều lịch khám vào cùng một thú cho thấy cứ thêm `1.000` lịch khám thì trang chi tiết chủ nuôi chậm đi khoảng `11,5 ms`. Vì thế **trước mỗi bài đo bắt buộc phải khởi động lại PetClinic** để dữ liệu quay về trạng thái ban đầu.

### 5.6. Xây dựng kịch bản người dùng `OP-1` và chốt các ngưỡng đo

Có danh sách 15 đường dẫn rồi, vấn đề tiếp theo là phải phân bổ lượt gửi thế nào cho giống người dùng thật thay vì gọi đều mọi API một cách máy móc. Nhóm tham khảo tài liệu hướng dẫn kiểm thử hiệu năng web của **Microsoft** (2007) cùng phương pháp lập **hồ sơ vận hành (Operational Profile)** của **Musa** (1993) và công trình **WESSBAS** (2018): mô phỏng lại đúng tỷ lệ công việc hằng ngày của người dùng dựa trên luồng chuyển trang thật của ứng dụng. Từ đó, nhóm dựng một ngày làm việc mẫu của nhân viên phòng khám (gọi là hồ sơ **`OP-1`**) gồm 6 tác vụ:

| Tác vụ                 | Tỷ lệ | Các bước thao tác (kèm endpoint gọi)                                                                                             | Request (T1/T2/T3) |
| :--------------------- | :---: | :------------------------------------------------------------------------------------------------------------------------------- | :----------------: |
| Tra cứu chủ nuôi       | 35%   | Trang chủ (`GET /`) → Trang tìm (`/owners/find`) → Tìm theo họ (`GET /owners?lastName=...`) → Trang chủ nuôi (`/owners/{id}`)    | 3 / 1 / 0          |
| Đặt lịch khám          | 30%   | … → Trang chủ nuôi (`/owners/{id}`) → Form lịch khám (`GET .../visits/new`) → Gửi (`POST .../visits/new`) → Trang chủ nuôi       | 5 / 1 / 1          |
| Thêm thú               | 10%   | … → Trang chủ nuôi (`/owners/{id}`) → Form thêm thú (`GET .../pets/new`) → Gửi (`POST .../pets/new`) → Trang chủ nuôi            | 5 / 1 / 1          |
| Thêm chủ nuôi          | 10%   | Trang chủ (`GET /`) → Trang tìm (`/owners/find`) → Form thêm chủ (`GET /owners/new`) → Gửi (`POST /owners/new`) → Trang chủ nuôi | 4 / 0 / 1          |
| Xem bác sĩ             | 10%   | Trang chủ (`GET /`) → Danh sách bác sĩ (`GET /vets.html`)                                                                        | 2 / 0 / 0          |
| Sửa thông tin chủ nuôi | 5%    | … → Trang chủ nuôi (`/owners/{id}`) → Form sửa (`GET /owners/{id}/edit`) → Gửi (`POST .../edit`) → Trang chủ nuôi                | 5 / 1 / 1          |

Tính trung bình theo tỷ lệ trên, toàn bộ hồ sơ `OP-1` gồm khoảng **74,3% `GET` mở trang & form (`T1`)**, **15,2% `GET /owners` tìm kiếm (`T2`)** và **10,5% `POST` lưu chủ nuôi/thú/lịch (`T3`)**. Vì các lệnh `GET` mở trang nhẹ (`T1`) chiếm tới gần 3/4 lưu lượng, nếu gộp chung mọi request vào một số `p95` duy nhất thì nó sẽ che lấp độ trễ của thao tác tìm kiếm (`GET /owners?lastName=...`) và thao tác ghi dữ liệu (`POST`). Do đó, ở mục 6 nhóm đo đúng hỗn hợp `OP-1` nhưng tách riêng `p95` cho cả 3 nhóm endpoint.

Các mức tải dùng để kiểm tra theo `OP-1`:

| Mức tải                      | Tốc độ (req/s) | ≈ Người dùng | Căn cứ                                       |
| :--------------------------- | :------------: | :----------: | :------------------------------------------- |
| **Tải nhẹ (kiểm thử chuẩn)** | 20             | ~100         | Khoảng 20% tải cao điểm để kiểm tra kịch bản |
| **Tải bình thường**          | 55             | ~275         | Một nửa tải cao điểm (giả định)              |
| **Tải cao điểm**             | 110            | ~550         | 70% mức tải ổn định từ đo thử sơ bộ          |

Từ bài toán hiệu năng chịu tải đã chọn ở mục 5.1, để mỗi tiêu chí chỉ đo một đại lượng rõ ràng, nhóm tách thành 2 yêu cầu cụ thể bổ trợ cho nhau — một đo **tốc độ phản hồi (`ms`)** và một đo **sức chịu tải tối đa (`req/s`)** (chi tiết ở Phụ lục A):

* **`NFR-PERF-01` (Thời gian phản hồi dưới tải):** Khi chạy ở mức `55 req/s` hoặc `110 req/s` theo hồ sơ `OP-1`, `95%` số request của từng nhóm (`T1`, `T2`, `T3`) phải phản hồi đúng dưới `800 ms`. Yêu cầu đạt khi cả 6 giá trị (`3 nhóm × 2 mức tải`) đều từ *"Chấp nhận được"* trở lên.

| Ngưỡng                              | p95       | Ý nghĩa                                                                  |
| :---------------------------------- | :-------: | :----------------------------------------------------------------------- |
| **Vượt mục tiêu (*Stretch*)**       | 10 ms     | Gần như nhanh bằng lúc chỉ có 1 người dùng.                              |
| **Mục tiêu (*Goal*)**               | 100 ms    | Bấm xong có phản hồi ngay lập tức, không thấy khựng.                     |
| **Ngưỡng đạt (*Fail*)**             | 800 ms    | Đủ nhanh để trang web tải trọn vẹn trên trình duyệt trong khoảng 1 giây. |
| **Giới hạn dùng được (*Survival*)** | 10.000 ms | Chờ quá 10 giây người dùng thường coi như bị treo và thoát trang.        |

* **`NFR-PERF-02` (Năng lực chịu tải):** Với hồ sơ `OP-1`, PetClinic phải giữ `p95` của cả 3 nhóm dưới `800 ms` khi tải cao hơn `110 req/s`. Nhóm đo bằng cách tăng dần tải từ `60` lên `240 req/s` (mỗi bậc tăng `10 req/s` và giữ `60 giây`), lấy bậc cao nhất liên tiếp từ dưới lên mà cả 3 nhóm vẫn dưới `800 ms`.

| Ngưỡng                              | Tốc độ (req/s) | ≈ Người dùng | Ý nghĩa                                     |
| :---------------------------------- | :------------: | :----------: | :------------------------------------------ |
| **Vượt mục tiêu (*Stretch*)**       | 220            | ~1.100       | Gấp đôi tải cao điểm (dư một nửa sức chứa). |
| **Mục tiêu (*Goal*)**               | 165            | ~825         | Gấp 1,5 lần tải cao điểm.                   |
| **Ngưỡng đạt (*Fail*)**             | 110            | ~550         | Đáp ứng vừa đúng tải cao điểm.              |
| **Giới hạn dùng được (*Survival*)** | 55             | ~275         | Chỉ gánh được mức tải bình thường.          |

### 5.7. Chạy tự động, đối chứng bằng Vegeta và tự chấm

Khi đưa `OP-1` vào kịch bản chạy thật, nếu bắt k6 giả lập đầy đủ 550 người dùng ngồi chờ `5 giây` giữa mỗi lượt bấm thì container `512 MB` RAM của k6 rất dễ quá tải. Vì phía máy chủ chỉ chịu tác động trực tiếp từ tốc độ và tỷ lệ các request gửi vào, nhóm thiết kế để k6 giữ cố định tốc độ gửi đặt trước và chọn ngẫu nhiên từng request theo đúng tỷ lệ của `OP-1`.

Toàn bộ quá trình chạy 4 bài đo (`20`, `55`, `110 req/s` và tăng bậc `60 → 240 req/s`, mỗi bài `3` lần, tự khởi động lại PetClinic giữa mỗi lượt) được gộp vào một script tự động. Sau đó nhóm chạy lại 3 mức cố định bằng **Vegeta** để kiểm tra chéo xem kết quả có bị lệch do riêng công cụ k6 hay không. Cuối cùng, script chấm điểm tự đọc log, loại các lượt bị quá tải ở phía công cụ gửi (CPU k6 vượt `80%` hoặc bỏ lượt quá `1%`), lấy trung vị `3` lần và xuất bảng kết luận.

### 5.8. Công cụ trực quan hóa và chuẩn bị bằng chứng demo

Ban đầu nhóm cân nhắc gắn thêm **Prometheus + Grafana** để vẽ biểu đồ theo dõi trong lúc chạy tải. Tuy nhiên, vì máy chuẩn của nhóm chỉ có `4 luồng CPU / 8 GB RAM` (PetClinic giới hạn `1 vCPU`), việc chạy thêm một cụm container giám sát liên tục sẽ cạnh tranh CPU với ứng dụng cần đo và làm méo độ trễ. Do đó, nhóm tách rõ làm hai phần:

* **Trong lúc đo chính thức:** chỉ ghi số liệu gọn nhẹ bằng đầu ra JSON của **k6**, CSV từng request của **Vegeta**, `docker stats` mỗi `2 s` và bộ đếm `cpu.stat` của Docker.
* **Khi trực quan hóa và demo trước lớp:**
  * Dùng **k6 Web Dashboard** (tính năng có sẵn của `grafana/k6:1.5.0` bật qua biến môi trường `K6_WEB_DASHBOARD=true`, mở cổng `5665`): khi chạy lại bài demo ngắn trên lớp, trình duyệt hiển thị trực tiếp số lượng `VU` (`1` người dùng ở đo nền hoặc mô hình mở ở `OP-1`), thời gian chạy (`120 s`), tốc độ gửi (`req/s`), độ trễ `p95` và xuất báo cáo HTML chính chủ của k6 mà không phải cài thêm container ngoài.
  * Xây dựng bộ trang web tĩnh (`docs/endpoints.html`, `docs/swagger.html`, `docs/dashboard.html`) đọc trực tiếp từ danh sách API quét được và toàn bộ log/JSON/CSV thật đã đo (`runs/baseline/`, `results/duc/`), giúp đối chiếu ngay khi demo từng bảng số liệu trong báo cáo.

## 6. Kết quả

Các bài đo chính thức theo `OP-1` (`6.2` – `6.5`) được chạy đầy đủ trên cấu hình chuẩn **4 luồng CPU / 8 GB RAM** (`results/duc/`, ghi nhận `.wslconfig` `processors=4, memory=8GB`, container PetClinic `1 vCPU / 1 GiB`). Riêng bài đo nền 1 người dùng (`6.1`) sử dụng bộ `3` lượt đo trước đó trên máy `i5-12500H` (cùng giới hạn `PetClinic 1 vCPU / 1 GiB`, lúc rảnh PetClinic chỉ dùng `5,9–6,9%` CPU).

### 6.1. Đo nền (1 người dùng, `60 s` làm nóng + `120 s` đo)

Mỗi lượt chạy cấu hình `1` người dùng ảo (`constant-vus: 1`), lặp vòng 10 thao tác và nghỉ `1 s` giữa mỗi vòng, phát sinh `1.170` request trong `120 s` (`≈ 9,75 req/s`).

| Lần          | p50 (ms) | p95 (ms) | Lỗi           |
| :----------: | :------: | :------: | :-----------: |
| 1            | 2,66     | 5,25     | 0 (0,00%)     |
| 2            | 2,72     | 5,59     | 0 (0,00%)     |
| 3            | 2,73     | 5,46     | 0 (0,00%)     |
| **Trung vị** | **2,72** | **5,46** | **0 (0,00%)** |

### 6.2. Kiểm thử chuẩn (`20 req/s` theo `OP-1`, `300 s`)

| Lần          | Số request | Lỗi   | p95 GET trang/form (T1) | p95 GET /owners tìm (T2) | p95 POST lưu (T3) | CPU k6 max (%) |
| :----------: | :--------: | :---: | :---------------------: | :----------------------: | :---------------: | :------------: |
| 1            | 6.000      | 0     | 4,44                    | 9,46                     | 5,82              | 2,2            |
| 2            | 6.001      | 0     | 4,61                    | 8,74                     | 6,15              | 2,0            |
| 3            | 6.001      | 0     | 4,68                    | 8,83                     | 5,89              | 2,2            |
| **Trung vị** | **6.001**  | **0** | **4,61**                | **8,83**                 | **5,89**          | **2,2**        |

### 6.3. `NFR-PERF-01` (Thời gian phản hồi dưới tải theo `OP-1`)

| Tải (req/s) | Nhóm endpoint        | Lần 1 (ms) | Lần 2 (ms) | Lần 3 (ms) | Trung vị (ms) | Mức           | Dư cho mạng (ms) |
| :---------: | :------------------- | :--------: | :--------: | :--------: | :-----------: | :------------ | :--------------: |
| 55          | T1: GET trang & form | 4,20       | 4,25       | 4,27       | **4,25**      | Vượt mục tiêu | 796              |
| 55          | T2: GET /owners tìm  | 12,02      | 11,56      | 10,87      | **11,56**     | Đạt mục tiêu  | 788              |
| 55          | T3: POST lưu dữ liệu | 4,46       | 4,72       | 4,82       | **4,72**      | Vượt mục tiêu | 795              |
| 110         | T1: GET trang & form | 6,20       | 5,76       | 7,24       | **6,20**      | Vượt mục tiêu | 794              |
| 110         | T2: GET /owners tìm  | 24,70      | 22,65      | 29,03      | **24,70**     | Đạt mục tiêu  | 775              |
| 110         | T3: POST lưu dữ liệu | 4,07       | 4,13       | 5,17       | **4,13**      | Vượt mục tiêu | 796              |

**Kết luận `NFR-PERF-01`: Đạt mục tiêu — Đạt yêu cầu.** Cả `6/6` tiêu chí đều có `0` lỗi và đạt từ mức *Đạt mục tiêu* trở lên (`p95` chậm nhất là `24,70 ms` ở nhóm tìm kiếm `T2` tại tải cao điểm `110 req/s`, vẫn thấp hơn rất nhiều so với ngưỡng `800 ms` và chừa lại tối thiểu `775 ms` cho đường mạng).

### 6.4. `NFR-PERF-02` (Năng lực chịu tải theo `OP-1`)

| Lần          | Năng lực chịu tải (req/s) | ≈ Người dùng | Bậc vượt ngưỡng (req/s)                                    |
| :----------: | :-----------------------: | :----------: | :--------------------------------------------------------: |
| 1            | 140                       | ~700         | 150 (`p95 = 1.446–10.001 ms`, CPU 98,3%)                   |
| 2            | 110                       | ~550         | 120 *(vấp sớm ở bậc 120 rồi hồi ở 130–140, gãy hẳn ở 150)* |
| 3            | 140                       | ~700         | 150 (`p95 = 2.300–10.001 ms`, CPU 99,3%)                   |
| **Trung vị** | **140**                   | **~700**     | **150**                                                    |

**Kết luận `NFR-PERF-02`: Chấp nhận được (không ổn định 1/3) — Đạt yêu cầu.** Trên máy chuẩn `4` luồng CPU, trung vị năng lực đạt `140 req/s` (`> 110 req/s`). Do lần 2 bị vấp ở bậc `120` (mặc dù bậc `130` và `140` chạy ổn trở lại, quy tắc chấm tính liên tiếp từ dưới lên chỉ ghi nhận `110 req/s`) nên kết luận ghi chú *không ổn định (1/3)*. Điều này cũng cho thấy trên máy chuẩn `4` luồng CPU, tải `110 req/s` đang dùng tới **~79% năng lực** thay vì `70%` như khi dò trên máy `16` luồng.

### 6.5. Đối chứng k6 và Vegeta (cùng `OP-1`)

| Tốc độ (req/s) | Nhóm endpoint        | k6 p95 (ms) | Vegeta p95 (ms) | Chênh lệch (ms) |
| :------------: | :------------------- | :---------: | :-------------: | :-------------: |
| 20             | T1: GET trang & form | 4,61        | 4,40            | -0,21           |
| 20             | T2: GET /owners tìm  | 8,83        | 8,97            | +0,14           |
| 20             | T3: POST lưu dữ liệu | 5,89        | 5,53            | -0,36           |
| 55             | T1: GET trang & form | 4,25        | 4,38            | +0,13           |
| 55             | T2: GET /owners tìm  | 11,56       | 11,80           | +0,23           |
| 55             | T3: POST lưu dữ liệu | 4,72        | 4,56            | -0,17           |
| 110            | T1: GET trang & form | 6,20        | 6,92            | +0,73           |
| 110            | T2: GET /owners tìm  | 24,70       | 25,12           | +0,42           |
| 110            | T3: POST lưu dữ liệu | 4,13        | 4,49            | +0,36           |

Cả `9/9` lượt chạy đối chứng bằng **Vegeta 12.13.0** (`6.000`, `16.500`, `33.000` request) đều ghi nhận `0` lỗi, đúng tỷ lệ `74,3% T1 / 15,2% T2 / 10,5% T3`, và chênh lệch trung vị `p95` so với `k6 1.5.0` đều nhỏ hơn `1 ms` (`-0,36` đến `+0,73 ms`).

## 7. Giới hạn

* **Đo trong mạng nội bộ Docker (`< 1 ms`):** chưa có độ trễ mạng Internet thật từ người dùng tới máy chủ, nên bảng kết quả ghi kèm cột `Dư cho mạng` (`800 - p95`).
* **Dữ liệu mẫu nhỏ:** mới có `10` chủ nuôi và `13` thú cưng lúc khởi động; hệ thống thật nhiều dữ liệu hơn sẽ truy vấn chậm hơn.
* **Hồ sơ `OP-1` là giả định:** tỷ lệ 6 tác vụ và thời gian nghỉ `5 giây` do nhóm tự xây dựng vì ứng dụng mẫu không có nhật ký truy cập thật.
* **Mức tải cao điểm `110 req/s` cần hiệu chỉnh theo cấu hình `4` luồng:** mức `110 req/s` ban đầu suy ra từ `70%` của lần đo thử `160 req/s` trên máy `16` luồng; trên máy chuẩn `4` luồng năng lực thực tế là `140 req/s`, nên tải `110 req/s` tương đương ~`79%` năng lực (hơi sát ngưỡng bão hòa, lý giải hiện tượng vấp ở lần 2 bậc `120`). Theo đúng quy tắc `70%`, tải cao điểm an toàn cho máy `4` luồng nên đặt ở khoảng `100 req/s`.
* **Ảnh hưởng nối tiếp ở bài tăng bậc:** các bậc `60 → 240 req/s` chạy liền nhau không khởi động lại container giữa từng bậc nên dữ liệu ghi thêm ở bậc trước có thể làm bậc sau nặng hơn một chút; ngoài ra ngưỡng *Giới hạn dùng được* (`55 req/s`) nằm thấp hơn bậc xuất phát (`60 req/s`).
* **Một cấu hình hạ tầng:** mới đo cố định ở `1 vCPU / 1 GB RAM`, chưa thử tăng giảm tài nguyên.

## 8. Kết luận

Nhóm đã hoàn tất toàn bộ quy trình kiểm thử yêu cầu phi chức năng về hiệu năng chịu tải cho **Spring PetClinic** trên cấu hình máy chuẩn `4 luồng CPU / 8 GB RAM`: từ việc cụ thể hóa 2 chỉ tiêu `NFR-PERF-01` và `NFR-PERF-02` theo chuẩn ISO/IEC 25010, ISO/IEC/IEEE 29148 và mẫu Planguage; tự động quét mã nguồn để xây dựng hồ sơ người dùng `OP-1`; xử lý các bẫy thực tế khi đo (tránh *coordinated omission* bằng `k6`, làm nóng Java, reset dữ liệu sạch trước mỗi lượt) cho tới chạy đủ `3` lần từng kịch bản và đối chứng chéo bằng `Vegeta`.

Kết quả thực tế cho thấy **PetClinic đạt cả hai yêu cầu đã đề ra**: **`NFR-PERF-01`** đạt mức **Đạt mục tiêu** (cao nhất là `24,70 ms` ở tải cao điểm `110 req/s`, `0` lỗi) và **`NFR-PERF-02`** đạt mức **Chấp nhận được (không ổn định 1/3)** với năng lực chịu tải `140 req/s` (≈ `700` người dùng đồng thời), khớp với kết quả đối chứng của `Vegeta` với độ lệch dưới `1 ms`.

## Tài liệu tham khảo

1. Giáo trình Kiểm thử phần mềm, mục 10.3 (*Kiểm thử hệ thống*) và mục 10.3.2.2 (*Kiểm thử hiệu năng*).
2. ISO/IEC 25010:2023, *Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*.
3. ISO/IEC/IEEE 29148:2018, *Requirements engineering*.
4. ISO/IEC 25040:2024, *Quality evaluation process*.
5. T. Gilb, *Competitive Engineering*, Butterworth-Heinemann, 2005 (mẫu Planguage).
6. J. Nielsen, *Response Times: The 3 Important Limits*: [https://www.nngroup.com/articles/response-times-3-important-limits/](https://www.nngroup.com/articles/response-times-3-important-limits/).
7. web.dev, *Time to First Byte (TTFB)*: [https://web.dev/articles/ttfb](https://web.dev/articles/ttfb).
8. G. Tene, *How NOT to Measure Latency*, 2015 (*coordinated omission*).
9. R. Jain, *The Art of Computer Systems Performance Analysis*, Wiley, 1991; LearnBackend, *Capacity Planning*: [https://learnbackend.com/system-design/foundations-and-estimation/capacity-planning/](https://learnbackend.com/system-design/foundations-and-estimation/capacity-planning/).
10. Microsoft patterns & practices, *Performance Testing Guidance for Web Applications*, 2007; J. D. Musa, *Operational Profiles*, IEEE Software, 1993; Vögele et al., *WESSBAS*, 2018.
11. Grafana Labs, *k6 Documentation*; T. Senart, *Vegeta* (GitHub).

## Phụ lục A. Đặc tả Planguage cho hiệu năng chịu tải

### `NFR-PERF-01`

| Mục                | Nội dung                                                                                                                                                                                                                                                                                                                                                                            |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mã / phiên bản** | `NFR-PERF-01` / `1.3`                                                                                                                                                                                                                                                                                                                                                               |
| **Đặc tính**       | Hiệu năng – Thời gian phản hồi (`ISO/IEC 25010:2023`)                                                                                                                                                                                                                                                                                                                               |
| **Ý chính**        | Nhân viên phòng khám xem trang, tìm chủ nuôi và lưu thông tin không bị gián đoạn khi nhiều người dùng cùng lúc.                                                                                                                                                                                                                                                                     |
| **Đại lượng đo**   | `p95` thời gian phản hồi (`ms`) của 3 nhóm endpoint: `T1` (`GET` mở trang & form: `/`, `/owners/find`, `/owners/{id}`, `/vets.html`, các form `new`/`edit`), `T2` (`GET /owners?lastName=...` tìm chủ nuôi), `T3` (`POST` lưu dữ liệu qua `/owners/new`, `/edit`, `pets/new`, `pets/{id}/edit`, `visits/new`); lượt lỗi tính như `10.001 ms`; đo ở `55` và `110 req/s` theo `OP-1`. |
| **Cách đo**        | `k6 1.5.0`; làm nóng `60 s` ở `10 req/s`; đo `300 s` mỗi mức tải; khởi động lại ứng dụng giữa các lần; chạy `3` lần lấy trung vị; bỏ lượt nếu CPU k6 quá `80%`.                                                                                                                                                                                                                     |
| **Điều kiện**      | Cấu hình Docker ở mục 5.4; dữ liệu mẫu ban đầu; hồ sơ `OP-1`; ngày khám đặt bằng `hôm nay + 7`.                                                                                                                                                                                                                                                                                     |
| **Số đo lúc rảnh** | 1 người dùng: trung vị `p95 = 5,46 ms` (`0%` lỗi); kiểm thử chuẩn `20 req/s` (`OP-1`): `T1 = 4,61 ms`, `T2 = 8,83 ms`, `T3 = 5,89 ms`.                                                                                                                                                                                                                                              |
| **Ngưỡng**         | Vượt mục tiêu `10 ms`, Mục tiêu `100 ms`, Ngưỡng đạt `800 ms`, Giới hạn dùng được `10.000 ms`.                                                                                                                                                                                                                                                                                      |
| **Căn cứ**         | Cảm nhận phản hồi của người dùng (`0,1 s` tức thì, tải trang dưới `1 s`, quá `10 s` bỏ trang) và kết quả đo nền 1 người dùng.                                                                                                                                                                                                                                                       |
| **Rủi ro**         | Dữ liệu tăng làm trang chủ nuôi chậm dần; container thiếu CPU khi tải tiến gần điểm bão hòa.                                                                                                                                                                                                                                                                                        |
| **Kiểm chứng**     | Đo tự động; đạt khi cả 6 giá trị `p95` đều từ mức *"Chấp nhận được"* trở lên.                                                                                                                                                                                                                                                                                                       |

### `NFR-PERF-02`

| Mục                | Nội dung                                                                                                                                                                      |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mã / phiên bản** | `NFR-PERF-02` / `1.3`                                                                                                                                                         |
| **Đặc tính**       | Hiệu năng – Năng lực chịu tải (`ISO/IEC 25010:2023`)                                                                                                                          |
| **Ý chính**        | Ứng dụng giữ được khoảng năng lực dự phòng an toàn so với tải cao điểm.                                                                                                       |
| **Đại lượng đo**   | Tốc độ gửi cao nhất (`req/s`, bước `10`) mà `p95` của cả 3 nhóm đều dưới `800 ms` trong suốt bậc `60 s` theo `OP-1` (tỷ lệ bỏ lượt `≤ 1%`); quy ra người dùng `= tốc độ × 5`. |
| **Cách đo**        | `k6 1.5.0`, tăng từ `60` lên `240 req/s`, mỗi bậc `60 s` sau khi làm nóng `60 s`; chạy `3` lần lấy trung vị; bỏ bậc có CPU k6 quá `80%`.                                      |
| **Điều kiện**      | Như `NFR-PERF-01`.                                                                                                                                                            |
| **Số đo hiện tại** | Trung vị `140 req/s` (≈ `700` người dùng đồng thời; 3 lần: `140 / 110 / 140 req/s`).                                                                                          |
| **Ngưỡng**         | Vượt mục tiêu `220`, Mục tiêu `165`, Ngưỡng đạt `110`, Giới hạn dùng được `55 req/s` (khoảng `1.100 / 825 / 550 / 275` người dùng).                                           |
| **Căn cứ**         | Ngưỡng đạt = tải cao điểm; Giới hạn dùng được = tải bình thường; Mục tiêu và Vượt mục tiêu bằng `1,5` và `2` lần tải cao điểm.                                                |
| **Rủi ro**         | k6 chạm ngưỡng quá tải CPU trước PetClinic ở các bậc tốc độ cao.                                                                                                              |
| **Kiểm chứng**     | Đo tự động; đạt khi kết luận từ mức *"Chấp nhận được"* trở lên.                                                                                                               |

## Phụ lục B. Code và dữ liệu

Repo: [https://github.com/Ngocduc01-dev/spring-petclinic](https://github.com/Ngocduc01-dev/spring-petclinic) (nhánh `nfr-phase1-3`, thư mục `nfr/`).

| Đường dẫn                                                       | Nội dung                                                               |
| :-------------------------------------------------------------- | :--------------------------------------------------------------------- |
| `spec/NFR-PERF.md`                                              | Bản đặc tả `NFR-PERF-01` và `NFR-PERF-02`                              |
| `docker-compose.yml`, `docker/`                                 | Cấu hình container và giới hạn tài nguyên cho PetClinic, k6 và Vegeta  |
| `tools/context.mjs`, `tools/ops.mjs`, `tools/operations.mjs`    | Script tự quét endpoint, dữ liệu form và đường đi giữa các trang       |
| `operations/`                                                   | Chi tiết từng endpoint                                                 |
| `tools/op1.js`, `tools/run_op1.sh`                              | Kịch bản k6 theo `OP-1` và script chạy 4 bài × 3 lần                   |
| `tools/vegeta.mjs`                                              | Kịch bản chạy đối chứng bằng Vegeta                                    |
| `tools/grade.mjs`                                               | Script tổng hợp số liệu và tự động chấm mức đạt                        |
| `tools/demo_live.sh`, `HUONG_DAN_DEMO.md`                       | Kịch bản demo trực tiếp (`k6 Web Dashboard` cổng `5665`) và checklist  |
| `docs/endpoints.html`, `docs/swagger.html`, `docs/openapi.json` | Tài liệu 18 endpoint, schema form và dữ liệu mẫu mở trực tiếp trên web |
| `docs/dashboard.html`                                           | Dashboard đối chiếu log, VU, thời lượng và số liệu đo thật             |
| `HUONG_DAN_DO.md`                                               | Hướng dẫn cài `.wslconfig` và lệnh chạy lại từng bước                  |
| `runs/`, `results/duc/`                                         | Kết quả đo nền, đo thô k6 + Vegeta trên cấu hình chuẩn `4 CPU / 8 GB`  |

## Phụ lục C. Danh sách endpoint của PetClinic

Địa chỉ gốc khi chạy bằng Docker là `http://localhost:8080`. Trong dữ liệu mẫu ban đầu, `{ownerId}` nhận giá trị `1–10`, `{petId}` nhận giá trị `1–13` và phải thuộc đúng chủ nuôi đó. Các request `POST` gửi dữ liệu form dạng `application/x-www-form-urlencoded`; `"302 →"` là chuyển hướng tới trang đích khi thành công (gửi dữ liệu sai sẽ trả về `200` kèm lại form báo lỗi).

| #   | Phương thức | Đường dẫn                                   | Chức năng / Dữ liệu gửi                                                                                                                | Kết quả đúng                                             | Nhóm           |
| :---: | :---------: | :------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------- | :------------- |
| 1   | GET         | `/`                                         | Trang chủ                                                                                                                              | 200                                                      | GET trang (T1) |
| 2   | GET         | `/owners/find`                              | Trang tìm chủ nuôi                                                                                                                     | 200                                                      | GET trang (T1) |
| 3   | GET         | `/owners?lastName=Davis`                    | Tìm chủ nuôi theo họ (để trống là lấy tất cả)                                                                                          | 200 (danh sách) hoặc 302 → `/owners/{id}` (đúng 1 người) | GET tìm (T2)   |
| 4   | GET         | `/owners/{ownerId}`                         | Thông tin chủ nuôi, danh sách thú và lịch khám                                                                                         | 200                                                      | GET trang (T1) |
| 5   | GET         | `/owners/new`                               | Form thêm chủ nuôi                                                                                                                     | 200                                                      | GET trang (T1) |
| 6   | POST        | `/owners/new`                               | Thêm chủ nuôi: `firstName`, `lastName`, `address`, `city`, `telephone` (10 chữ số)                                                     | 302 → `/owners/{id mới}`                                 | POST (T3)      |
| 7   | GET         | `/owners/{ownerId}/edit`                    | Form sửa chủ nuôi                                                                                                                      | 200                                                      | GET trang (T1) |
| 8   | POST        | `/owners/{ownerId}/edit`                    | Sửa chủ nuôi: các trường như mục 6                                                                                                     | 302 → `/owners/{ownerId}`                                | POST (T3)      |
| 9   | GET         | `/owners/{ownerId}/pets/new`                | Form thêm thú                                                                                                                          | 200                                                      | GET trang (T1) |
| 10  | POST        | `/owners/{ownerId}/pets/new`                | Thêm thú: `name` (không trùng trong cùng chủ), `birthDate` (`yyyy-mm-dd`), `type` (`cat`, `dog`, `lizard`, `snake`, `bird`, `hamster`) | 302 → `/owners/{ownerId}`                                | POST (T3)      |
| 11  | GET         | `/owners/{ownerId}/pets/{petId}/edit`       | Form sửa thú                                                                                                                           | 200                                                      | GET trang (T1) |
| 12  | POST        | `/owners/{ownerId}/pets/{petId}/edit`       | Sửa thú: các trường như mục 10                                                                                                         | 302 → `/owners/{ownerId}`                                | POST (T3)      |
| 13  | GET         | `/owners/{ownerId}/pets/{petId}/visits/new` | Form đặt lịch khám                                                                                                                     | 200                                                      | GET trang (T1) |
| 14  | POST        | `/owners/{ownerId}/pets/{petId}/visits/new` | Đặt lịch khám: `date` (`yyyy-mm-dd`, sau hôm nay), `description`                                                                       | 302 → `/owners/{ownerId}`                                | POST (T3)      |
| 15  | GET         | `/vets.html`                                | Danh sách bác sĩ dạng trang HTML                                                                                                       | 200                                                      | GET trang (T1) |
| 16  | GET         | `/vets`                                     | Danh sách bác sĩ dạng JSON                                                                                                             | 200                                                      | Không dùng     |
| 17  | GET         | `/oups`                                     | Cố ý gây lỗi để demo trang báo lỗi                                                                                                     | 500                                                      | Không dùng     |
| –   | GET         | `/actuator/health`                          | Kiểm tra ứng dụng sẵn sàng (không thuộc chức năng)                                                                                     | 200 (`{"status":"UP"}`)                                  | –              |

**Ví dụ gọi thử khi demo (Git Bash):**

```bash
# Tìm khớp đúng 1 người -> 302 chuyển tới /owners/1
curl -i "http://localhost:8080/owners?lastName=Franklin"

# Tìm có nhiều kết quả -> 200 trả danh sách 2 người
curl -i "http://localhost:8080/owners?lastName=Davis"

# Đặt lịch khám hợp lệ -> 302 chuyển về /owners/1
curl -i -X POST "http://localhost:8080/owners/1/pets/1/visits/new" \
  -d "date=2026-12-05&description=kham dinh ky"

# Ngày khám ở quá khứ -> 200 kèm form báo lỗi ngày
curl -i -X POST "http://localhost:8080/owners/1/pets/1/visits/new" \
  -d "date=2020-01-01&description=x"
```
