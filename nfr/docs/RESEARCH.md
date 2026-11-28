# Tuần 13 – Nghiên cứu kiểm thử yêu cầu phi chức năng (bản nghiên cứu + kế hoạch)

Trạng thái: **mới nghiên cứu, chưa đo**. Các file trong `docker/`, `prompts/`, `tools/` là bản nháp dựng sẵn, sẽ rà lại ở từng giai đoạn.

---

## 1. Đề bài yêu cầu gì

| Yêu cầu của đề | Cách đáp ứng |
|---|---|
| Chọn **1** yêu cầu phi chức năng | Hiệu năng: **thời gian phản hồi khi có tải** (kèm giới hạn tải tối đa) |
| Số lượng tường minh: "với cái gì thì đáp ứng cái gì" | Viết theo Planguage: hạ tầng + tải + con số ngưỡng |
| Dựa trên yêu cầu tối thiểu về hạ tầng, mạng, con người | Cố định CPU/RAM bằng Docker, ghi rõ mạng, số người dùng |
| Tìm format, chuẩn của yêu cầu phi chức năng | ISO/IEC 25010, ISO/IEC 25023, ISO/IEC/IEEE 29148, Planguage |
| Đạt hay không đạt, đạt ở mức nào | 3 mức Fail / Goal / Stretch → 4 kết luận |
| Lấy 1 ứng dụng trên GitHub | Spring PetClinic |
| Khảo sát công cụ, demo cách đo | Bảng 15 công cụ, demo bằng k6 (chính) và JMeter (đối chứng) |
| Làm giống cách làm unit test với Ceres (dùng LLM) | Công cụ lấy dữ kiện → LLM viết yêu cầu + kịch bản → công cụ đo và chấm |

### Vì sao không dùng Ceres

Ceres là thư viện C++, không có server, mạng hay người dùng đồng thời, nên không đo được "chịu tải". Thứ đo được chỉ là tốc độ tính toán (Ceres có 12 file benchmark dùng Google Benchmark), nhưng project không công bố yêu cầu hiệu năng nào và công cụ đo gần như chỉ có Google Benchmark.

### Vì sao chọn Spring PetClinic

- https://github.com/spring-projects/spring-petclinic, khoảng 9,7k sao, cập nhật 29/9/2026. Cố định commit `500158f`.
- Ứng dụng web Spring Boot quản lý phòng khám thú y: 17 endpoint (trang chủ, tìm chủ nuôi, chi tiết, thêm thú cưng, thêm lịch khám, danh sách bác sĩ HTML/JSON).
- CSDL H2 trong bộ nhớ, nạp lại khi khởi động: 10 chủ nuôi, 13 thú cưng, 6 bác sĩ. Không cần container CSDL riêng, nên nhẹ máy.
- Repo có sẵn kịch bản JMeter `src/test/jmeter/petclinic_test_plan.jmx`: 500 luồng, khởi động trong 10 giây, mỗi luồng lặp 10 vòng, nghỉ 300 ms; 13 request (trang chủ, CSS, JS, bác sĩ, tìm chủ, chi tiết, sửa chủ, thêm thú, thêm lịch khám…).
- Không có Dockerfile sẵn (README dùng `./mvnw spring-boot:build-image`), nhóm tự viết Dockerfile 2 tầng, image 176 MB.

---

## 2. Chuẩn và định dạng của yêu cầu phi chức năng

### 2.1. ISO/IEC 25010:2023 – mô hình chất lượng sản phẩm (xếp yêu cầu vào đâu)

9 đặc tính: Functional suitability, **Performance efficiency**, Compatibility, Interaction capability, Reliability, Security, Maintainability, Flexibility, Safety.

Performance efficiency có 3 đặc tính con:

| Đặc tính con | Nghĩa | Dùng trong bài |
|---|---|---|
| Time behaviour | Thời gian phản hồi và thông lượng đáp ứng yêu cầu | **Yêu cầu chính** |
| Resource utilization | Lượng CPU, RAM sử dụng đáp ứng yêu cầu | Ghi kèm khi đo (docker stats) |
| Capacity | Giới hạn tối đa của một tham số (số người dùng, request/giây) | **Yêu cầu phụ** |

Nguồn: https://iso25000.com/index.php/en/iso-25000-standards/iso-25010

ISO/IEC 25010 chỉ nói *đo cái gì*, không cho con số. Con số phải lấy từ căn cứ khác (mục 2.4).

### 2.2. ISO/IEC 25023 – cách tính các chỉ số

Bộ chuẩn đi kèm 25010, định nghĩa công thức đo cho từng đặc tính con, ví dụ thời gian phản hồi trung bình, tỉ lệ request đạt thời gian cho phép, thông lượng trung bình, mức dùng CPU/RAM, số người dùng đồng thời tối đa. *Cần đọc bản chuẩn để trích đúng tên và công thức (trang giới thiệu trên iso25000.com hiện báo 404).*

### 2.3. ISO/IEC/IEEE 29148 – một yêu cầu thế nào là viết tốt

Mỗi yêu cầu phải: cần thiết, rõ nghĩa (chỉ hiểu một cách), đầy đủ, đơn nhất (một yêu cầu một ý), khả thi, **kiểm chứng được**, nhất quán, đúng. Câu "hệ thống phải phản hồi nhanh" vi phạm "rõ nghĩa" và "kiểm chứng được".

### 2.4. Planguage (Tom Gilb) – định dạng viết yêu cầu định lượng

| Từ khoá | Ý nghĩa |
|---|---|
| Tag | Tên ngắn |
| Gist / Ambition | Ý chính / mục đích |
| Scale | Đơn vị đo, có tham số `[...]` |
| Meter | Cách đo: công cụ, thời lượng, cách tính |
| Fail (Must) | Ngưỡng tối thiểu, không qua là không đạt |
| Goal (Plan) | Mức mục tiêu |
| Stretch | Mức vượt kỳ vọng |
| Past / Record | Số đo cũ / tốt nhất từng có (dùng số đo nền) |
| Qualifier | Điều kiện áp dụng (hạ tầng, tải) |
| Source | Căn cứ của con số |

Ví dụ khung (con số thật sẽ do LLM đề xuất từ số đo nền, ở giai đoạn 3):

```
Tag:       PetClinic.ThoiGianPhanHoi.TaiBinhThuong
Gist:      Nhân viên phòng khám thao tác không thấy giật khi nhiều người dùng cùng lúc.
Scale:     p95 thời gian phản hồi (ms) của mọi request trong [kịch bản người dùng]
           khi có [N người dùng đồng thời] trên [máy chủ 1 vCPU, 1 GB RAM, mạng LAN < 1 ms].
Meter:     k6, tải 5 phút sau 1 phút làm nóng; lặp 3 lần, lấy trung vị.
Past:      p95 khi 1 người dùng = (số đo nền)
Fail:      ≤ 1000 ms   [Source: giới hạn 1 giây của Nielsen]
Goal:      ≤ 500 ms    [Source: Apdex T = 500 ms]
Stretch:   ≤ 200 ms
Qualifier: tỉ lệ lỗi HTTP < 1%
```

Kết luận theo 4 mức như trên là bản cũ. **Đã thay** bằng thang 5 mức trong `spec/NFR-PERF.md` mục 2 (bằng Fail là không đạt, thêm Survival), xem `RESEARCH_NFR_SPEC.md` mục 10.

### 2.5. Căn cứ chọn con số

| Căn cứ | Nội dung | Nguồn |
|---|---|---|
| Nielsen (NN/g) | 0,1 s: cảm giác tức thì; 1 s: không đứt mạch suy nghĩ; 10 s: giới hạn giữ chú ý | https://www.nngroup.com/articles/response-times-3-important-limits/ |
| Apdex | Apdex = (Hài lòng + 0,5 × Chấp nhận) / Tổng; hài lòng ≤ T, chấp nhận T–4T, khó chịu > 4T | https://en.wikipedia.org/wiki/Apdex |
| Số đo nền | Thời gian phản hồi khi 1 người dùng, trên đúng hạ tầng đo | Công cụ đo (giai đoạn 2) |
| Hạ tầng | Thông lượng tối đa ước tính của 1 vCPU | Số đo nền + đo bậc thang |

Nên dùng **phân vị** (p95, p99) thay cho trung bình vì trung bình che mất request chậm.

---

## 3. Khảo sát công cụ

| Công cụ | Loại | Kịch bản viết bằng | Mô hình tải | Ngưỡng đạt/không đạt có sẵn | Ghi chú |
|---|---|---|---|---|---|
| **k6** (Grafana) | Mã nguồn mở | JavaScript | Đóng và mở (`constant-arrival-rate`) | **Có** (`thresholds`, mã thoát ≠ 0 khi không đạt) | ~1–5 MB/người dùng ảo; 1 máy tới 30–40 nghìn người dùng ảo |
| **Apache JMeter** | Mã nguồn mở | GUI, lưu XML `.jmx` | Chủ yếu đóng | Không trực tiếp (dùng Assertion) | Phải chạy chế độ dòng lệnh `-n` khi đo; PetClinic có sẵn `.jmx` |
| Gatling | Mã nguồn mở + bản trả phí | Java, JavaScript/TypeScript | Đóng và mở (không trộn được) | Có (assertions) | Báo cáo HTML đẹp |
| Locust | Mã nguồn mở | Python | Đóng | Không trực tiếp | ~4.000 request/s/lõi (HttpUser), ~16.000 (FastHttpUser) |
| Artillery | Mã nguồn mở | YAML + JS | Mở | Có (`ensure`) | |
| Tsung | Mã nguồn mở | XML | Mở | Không | Erlang, nhiều giao thức |
| wrk / **wrk2** | Mã nguồn mở | Lua | wrk2: tốc độ cố định | Không | wrk2 sửa lỗi coordinated omission |
| Vegeta | Mã nguồn mở | Dòng lệnh / Go | Tốc độ cố định (mở) | Không | |
| hey, ApacheBench (ab), Siege | Mã nguồn mở | Dòng lệnh | Đóng | Không | Chỉ đo nhanh 1 URL |
| LoadRunner (OpenText) | Thương mại | C, JS | Cả hai | Có | Đắt, cho doanh nghiệp |
| NeoLoad (Tricentis) | Thương mại | GUI | Cả hai | Có (SLA) | |
| BlazeMeter, Azure Load Testing, Grafana Cloud k6 | Dịch vụ đám mây | Chạy JMeter/k6/Gatling | Cả hai | Có | Tốn phí, cần Internet |
| docker stats, Prometheus + Grafana, Spring Boot Actuator | Giám sát | — | — | — | Đo CPU/RAM (Resource utilization) |

Lựa chọn: **k6** làm công cụ chính vì có ngưỡng đạt/không đạt sẵn, có mô hình mở, kịch bản JavaScript ngắn nên LLM viết dễ, nhẹ máy, có image Docker chính thức. **JMeter** làm công cụ đối chứng với kịch bản có sẵn trong repo.

### Bẫy khi đo (rút ra từ tài liệu các công cụ)

- **Máy sinh tải quá tải** thì thời gian phản hồi đo được cao hơn thực tế. k6 khuyên CPU máy sinh tải ≤ 80%, RAM ≤ 90%, bật `discardResponseBodies`.
- **Coordinated omission**: mô hình đóng tự giảm tải khi ứng dụng chậm, nên che mất độ trễ thật. Dùng mô hình mở (`constant-arrival-rate`) cho yêu cầu chính.
- **JVM cần làm nóng**: chưa JIT thì vài phút đầu chậm. Bỏ qua 1 phút đầu.
- **Dữ liệu tăng sau mỗi lần đo** (thêm lịch khám): khởi động lại container trước mỗi lần đo.
- **Nhiễu**: lặp 3 lần, báo trung vị.

---

## 4. Hạ tầng tối thiểu và máy chạy demo

### 4.1. Máy mốc trung gian (máy của nhóm)

Intel Core i5-12500H (12 lõi = 4 P-core + 8 E-core, 16 luồng), 16 GB RAM, SSD; Windows 11 Home; Docker Desktop 29.8 (WSL 2), máy ảo Docker nhận 16 CPU, 8 GB RAM.

### 4.2. Ngân sách tài nguyên cho demo

Docker Desktop yêu cầu tối thiểu **8 GB RAM**, WSL ≥ 2.1.5, CPU hỗ trợ ảo hoá (https://docs.docker.com/desktop/setup/install/windows-install/). Lấy đó làm "máy bình thường nhất": **4 luồng CPU, 8 GB RAM, SSD**.

| Thành phần | CPU | RAM | Căn cứ |
|---|---|---|---|
| Windows + trình duyệt + Docker Desktop | ~2 luồng | ~4–5 GB | để máy không giật |
| Container ứng dụng (PetClinic) | **1 vCPU** | **1 GB** (heap JVM ≤ 512 MB) | = "máy chủ chuẩn" trong yêu cầu |
| Container sinh tải (k6) | **1 vCPU** | **512 MB** | ≤ 100 người dùng ảo × ≤ 5 MB |
| **Tổng cho Docker** | **2 vCPU** | **1,5 GB** | còn dư trên máy 4 luồng / 8 GB |

Với máy yếu, giới hạn máy ảo WSL bằng `%USERPROFILE%\.wslconfig`: `memory=4GB`, `processors=4`.

Vì CPU/RAM của container bị khoá cứng, kết quả **gần như giống nhau trên mọi máy đủ cấu hình tối thiểu**. Phần khác nhau là tốc độ một lõi (lõi P của i5-12500H nhanh hơn laptop cũ), nên yêu cầu ghi rõ loại CPU trong Qualifier và mỗi máy chạy lại số đo nền. Trên CPU có lõi P/E, nên ghim container vào lõi P (`cpuset`) để giảm dao động — cần thử ở giai đoạn 2.

### 4.3. Mạng

Hai container cùng mạng nội bộ Docker, độ trễ < 1 ms. Muốn mô phỏng mạng thật (ví dụ 50 ms, mất gói 1%) dùng `tc netem` trong container — để dành làm mở rộng, không bắt buộc.

---

## 5. Làm bằng LLM, giống cách làm unit test với Ceres

| Bước | Unit test Ceres (đã làm) | Kiểm thử phi chức năng PetClinic |
|---|---|---|
| Công cụ lấy dữ kiện chính xác | libclang liệt kê unit, Clang dựng CFG, đồ thị AST lấy ngữ cảnh | Đọc controller lấy 17 endpoint + trường form; đọc `data.sql` lấy id hợp lệ; ghi hạ tầng; **k6 đo nền 1 người dùng** |
| Prompt chung, 7 phần | Nhiệm vụ, khái niệm, đầu vào, yêu cầu, các bước, kết quả A–D, lưu ý | Giữ nguyên cấu trúc: A. yêu cầu Planguage · B. mô hình tải · C. bảng tiêu chí (+ JSON) · D. file k6 |
| LLM làm | Chọn test path, chọn dữ liệu, viết GoogleTest | Chọn con số có căn cứ, thiết kế kịch bản người dùng, chọn mô hình tải, viết k6 |
| Công cụ chạy và đo | Docker, gcov/gcovr | Docker có giới hạn CPU/RAM, k6, docker stats |
| Công cụ chấm | C1, C2 so với CFG | Đạt / không đạt theo Fail–Goal–Stretch, dư bao nhiêu % |
| Mô hình | Claude Sonnet 5.5, effort low, qua Claude Code CLI | Giữ nguyên |

Điểm khác: Ceres có 1.540 unit nên cần chạy hàng loạt; ở đây chỉ có 1 yêu cầu, nên có thể cho LLM sinh **3 lần độc lập** rồi so sánh (con số có ổn định không, kịch bản có chạy được không), tương tự đo tỉ lệ biên dịch được ở Ceres.

---

## 6. Kế hoạch làm từng giai đoạn

Mỗi giai đoạn xong thì dừng lại để nhóm duyệt rồi mới làm tiếp.

| Giai đoạn | Việc | Kết quả nộp | Ước lượng |
|---|---|---|---|
| 1. Chốt nghiên cứu | Duyệt tài liệu này; chốt PetClinic, yêu cầu thời gian phản hồi, k6 + JMeter, ngân sách 2 vCPU / 1,5 GB | Tài liệu này | — |
| 2. Dựng môi trường + số đo nền | Build image (đã thử, 176 MB); chạy PetClinic 1 vCPU / 1 GB; đo nền 1 người dùng; thử ghim lõi P; đo CPU/RAM máy khi chạy để xác nhận máy không giật | `runs/baseline/`, bảng số đo nền | ~30 phút |
| 3. LLM viết yêu cầu + kịch bản | Rà prompt 7 phần; ghép ngữ cảnh; gọi Claude 3 lần; xem lại con số và căn cứ | `runs/r1..r3/response.md`, `load_test.js`, `criteria.json` | ~15 phút |
| 4. Đo và chấm | Mỗi kịch bản chạy 3 lần (≤ 12 phút/lần); chấm đạt / không đạt + mức; tìm điểm gãy (capacity) | `runs/*/result.md` | ~1,5 giờ máy chạy |
| 5. Đối chứng JMeter | Chạy `petclinic_test_plan.jmx` ở chế độ dòng lệnh với cùng hạ tầng, so với k6 | Bảng so sánh 2 công cụ | ~30 phút |
| 6. Báo cáo + demo | Viết báo cáo; kịch bản demo trên lớp (≤ 5 phút: bật container → chạy k6 rút gọn → xem kết quả đạt/không đạt) | Báo cáo, slide, hướng dẫn demo | — |

### Điểm cần nhóm quyết định ở giai đoạn 1

1. Đồng ý chọn PetClinic và yêu cầu "thời gian phản hồi khi có tải" (+ giới hạn tải)?
2. Máy chuẩn tối thiểu cho demo: 4 luồng / 8 GB như trên, hay thấp hơn?
3. Con số do LLM đề xuất từ số đo nền (giống cách làm Ceres), hay nhóm tự chốt trước rồi chỉ cho LLM viết kịch bản?
4. Có cần phần JMeter đối chứng không, hay chỉ k6?
