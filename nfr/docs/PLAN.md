# Tuần 13 – Kế hoạch kiểm thử yêu cầu phi chức năng bằng LLM

Kế hoạch viết chung cho mọi project và mọi yêu cầu phi chức năng, để dùng ngay khi nhóm chốt. Chỗ nào phụ thuộc lựa chọn của nhóm thì ghi `<...>`.
Cách làm giống phần unit test Ceres: **công cụ lấy dữ kiện chính xác và đo, LLM thiết kế và viết kịch bản, công cụ chấm**.
Mỗi phase xong thì dừng lại, nhóm duyệt rồi mới làm phase sau.

---

## Phase 0. Chốt đầu vào (nhóm quyết định)

| Cần chốt | Tiêu chí gợi ý |
|---|---|
| Project trên GitHub | Có hướng dẫn chạy, chạy được bằng Docker, nhẹ (chạy được trên máy 4 luồng CPU / 8 GB RAM), còn được cập nhật, có dữ liệu mẫu. Ghi lại commit cố định |
| 1 yêu cầu phi chức năng | Đo được bằng con số; có công cụ đo tự động; demo được trong ≤ 5 phút |
| Máy chạy demo | Máy yếu nhất trong nhóm làm chuẩn tối thiểu; máy i5-12500H / 16 GB làm mốc |

**Đầu ra:** tên project + commit, tên yêu cầu, cấu hình máy chuẩn.

---

## Phase 1. Nghiên cứu chuẩn và công cụ cho yêu cầu đã chọn

1. Xếp yêu cầu vào đặc tính / đặc tính con của **ISO/IEC 25010**.
2. Tìm chỉ số đo trong **ISO/IEC 25023** (công thức tính) và chuẩn riêng của loại yêu cầu (xem bảng dưới).
3. Chọn format viết yêu cầu: **Planguage** (Scale, Meter, Fail / Goal / Stretch, Qualifier, Source), kiểm theo tiêu chí của **ISO/IEC/IEEE 29148** (rõ nghĩa, kiểm chứng được…).
4. Tìm căn cứ để đặt con số (ngưỡng phổ biến, chuẩn ngành, số đo nền).
5. Khảo sát **≥ 10 công cụ**, lập bảng so sánh (mã nguồn mở / thương mại, cách viết kịch bản, có sẵn ngưỡng đạt/không đạt không, nặng hay nhẹ, chạy Docker được không). Chọn 1 công cụ chính + 1 công cụ đối chứng.

| Loại yêu cầu | Đặc tính ISO 25010 | Chuẩn / căn cứ riêng | Công cụ tiêu biểu |
|---|---|---|---|
| Thời gian phản hồi, chịu tải | Performance efficiency | Nielsen 0,1 / 1 / 10 s, Apdex | k6, JMeter, Gatling, Locust, wrk2, Vegeta |
| Bảo mật | Security | OWASP ASVS, OWASP Top 10 | OWASP ZAP, Nikto, Trivy, Semgrep |
| Khả dụng, phục hồi | Reliability | SLO / thời gian phục hồi (MTTR) | Toxiproxy, Pumba, `docker kill`, Chaos Toolkit |
| Trợ năng | Interaction capability | WCAG 2.2 (A / AA / AAA) | axe-core, Lighthouse, Pa11y |
| Tương thích trình duyệt | Compatibility | Danh sách trình duyệt hỗ trợ | Playwright, Selenium Grid |

**Đầu ra:** `RESEARCH.md` (bản cho yêu cầu đã chọn): chuẩn, format, căn cứ con số, bảng công cụ, lựa chọn công cụ, các bẫy khi đo.

---

## Phase 2. Dựng môi trường đo

1. Chạy project bằng Docker, cố định commit; viết Dockerfile nếu project không có.
2. **Giới hạn CPU / RAM** cho từng container (ứng dụng, công cụ đo) để kết quả không phụ thuộc máy; tổng cho Docker ≤ 2 vCPU / 1,5 GB với máy 4 luồng / 8 GB.
3. Chạy thử công cụ đo trên máy mốc, theo dõi CPU / RAM của máy thật để chắc máy không giật.
4. **Đo nền / quét nền** bằng công cụ, chưa dùng LLM (ví dụ: thời gian phản hồi khi 1 người dùng; lần quét bảo mật mặc định; điểm trợ năng ban đầu). Đây là "Past" trong Planguage và là căn cứ để LLM đặt con số.

**Đầu ra:** `docker-compose.yml`, lệnh chạy, bảng số đo nền, cấu hình máy tối thiểu đã kiểm chứng.

---

## Phase 3. Thu thập ngữ cảnh bằng công cụ

Giống bước libclang / CFG / đồ thị AST của Ceres: những gì tính được chính xác thì để công cụ lấy, không để LLM đoán.

- Danh sách chức năng cần đo (endpoint, trang, form và ràng buộc trường) đọc từ mã nguồn.
- Dữ liệu mẫu có sẵn (id hợp lệ, tài khoản thử).
- Hạ tầng đo (CPU, RAM, mạng, phiên bản công cụ).
- Số đo nền từ Phase 2.

**Đầu ra:** script ghép ngữ cảnh, tự điền vào prompt chung.

---

## Phase 4. Prompt chung và cho LLM sinh

1. Viết prompt chung 7 phần như Ceres: nhiệm vụ · khái niệm · đầu vào · yêu cầu · các bước · kết quả cần trả về · lưu ý.
2. Kết quả LLM trả về gồm 4 phần:
   - **A.** Yêu cầu phi chức năng viết theo Planguage, mỗi con số có `Source`.
   - **B.** Kịch bản đo (mô hình tải / phạm vi quét / kịch bản lỗi…).
   - **C.** Bảng tiêu chí đạt / không đạt (Fail, Goal, Stretch) + bản JSON để công cụ chấm tự động.
   - **D.** File kịch bản cho công cụ đo.
3. Gọi Claude Sonnet 5.5 qua Claude Code CLI như `generate.mjs`, **3 lần độc lập**; ghi lại thời gian, token, chi phí.
4. Kiểm tra tự động: tách được phần D không, kịch bản chạy được không, con số có căn cứ không.

**Đầu ra:** `runs/r1..r3/` (prompt, câu trả lời, kịch bản, tiêu chí JSON).

---

## Phase 5. Chạy đo và chấm

1. Khởi động lại ứng dụng trước mỗi lần đo (dữ liệu về như ban đầu), làm nóng nếu cần.
2. Chạy mỗi kịch bản **3 lần**, lấy trung vị; ghi CPU / RAM trong lúc đo.
3. Chấm tự động theo JSON tiêu chí: **không đạt / đạt mức tối thiểu / đạt mục tiêu / vượt mục tiêu**, kèm % dư so với Fail.
4. Nếu yêu cầu có giới hạn tải hoặc mức độ: tăng dần để tìm điểm không còn đạt.
5. Chạy công cụ đối chứng trên cùng hạ tầng, so sánh kết quả 2 công cụ.

**Đầu ra:** `runs/*/result.md`, bảng tổng hợp 3 lần × 3 kịch bản, bảng so sánh 2 công cụ.

---

## Phase 6. Đánh giá, báo cáo và demo

1. Đánh giá LLM như phần Ceres: kịch bản chạy được bao nhiêu / 3; con số có căn cứ đúng không; lỗi LLM hay mắc (bịa endpoint, sai trường form, sai cú pháp công cụ, đặt ngưỡng "cho đạt"…) và nguyên nhân.
2. Báo cáo: đề bài → chuẩn → yêu cầu (Planguage) → công cụ → cách đo → kết quả đạt / không đạt → đánh giá LLM → hạn chế.
3. Demo trên lớp ≤ 5 phút: bật container → chạy kịch bản rút gọn → xem kết luận đạt / không đạt. Có video quay sẵn phòng khi máy lỗi.
4. Slide ngắn như tuần 11.

**Đầu ra:** báo cáo, slide, `README.md` hướng dẫn chạy lại demo.

---

## Ước lượng

| Phase | Thời gian người làm | Máy chạy |
|---|---|---|
| 0 | nhóm họp | — |
| 1 | 2–3 giờ | — |
| 2 | 1–2 giờ | build image ~5 phút |
| 3 | 1 giờ | — |
| 4 | 1–2 giờ | 3 lần gọi LLM, vài phút |
| 5 | 1 giờ | 3 × 3 lần đo, ~1–2 giờ |
| 6 | 3–4 giờ | — |

## Đã có sẵn (làm thử với PetClinic + thời gian phản hồi)

Dùng lại được nếu nhóm chốt PetClinic; nếu chọn khác thì giữ làm mẫu.

- `docker/Dockerfile.petclinic`, `docker-compose.yml`: image PetClinic commit `500158f` đã build (176 MB), giới hạn 1 vCPU / 1 GB cho ứng dụng, 1 vCPU / 512 MB cho k6.
- `prompts/master_prompt.md`: prompt 7 phần, kết quả A–D.
- `tools/nfr.mjs`, `tools/baseline.js`: ghép ngữ cảnh, gọi Claude, chạy k6, chấm. **Chưa chạy thử lần nào.**
- `RESEARCH.md`: nghiên cứu chuẩn và 15 công cụ đo tải.
