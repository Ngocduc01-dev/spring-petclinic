# Chuẩn viết và chuẩn đánh giá một yêu cầu phi chức năng (hiệu năng)

Câu hỏi cần trả lời:
1. Một yêu cầu phi chức năng đúng chuẩn trông như thế nào: số lượng tường minh, "với điều kiện gì thì phải đáp ứng con số gì", không dùng "tốt / nhanh".
2. Đo xong thì kết luận **đạt hay không đạt**, **đạt ở mức nào**, theo chuẩn nào.

Phase 1 đã nêu tên ISO 25010, 25023, 29148 và Planguage, nhưng mới ở mức giới thiệu. Bản này đọc **bản gốc** của từng chuẩn (bản đầy đủ ISO/IEC/IEEE 29148:2018; các trang mẫu chính thức của ISO/IEC 25023:2016, 25030:2019, 25040:2011 và 2024, 14598-1:1999, 14756:1999; đặc tả Apdex v1.1; sách *Competitive Engineering* của Tom Gilb, 2005). Cuối tài liệu có danh sách những chỗ Phase 1 đang sai hoặc thiếu.

---

## 1. Bức tranh chung: chuẩn nào lo phần nào

| Việc | Chuẩn | Vai trò |
|---|---|---|
| Xếp yêu cầu vào đặc tính chất lượng nào | ISO/IEC 25010:2023 | Performance efficiency → Time behaviour, Resource utilization, Capacity |
| Viết một yêu cầu cho đúng | ISO/IEC/IEEE 29148:2018 | Cấu trúc câu, 9 đặc tính của một yêu cầu, từ cấm, thuộc tính đi kèm, cách kiểm chứng |
| Yêu cầu chất lượng = chỉ số đo + giá trị đích | ISO/IEC 25030:2019 | Khung yêu cầu chất lượng; chỉ số lấy từ 25023 |
| Chỉ số đo và công thức | ISO/IEC 25023:2016 | PTb (thời gian), PRu (tài nguyên), PCa (năng lực) |
| Đo và **xếp hạng** hiệu năng bằng bộ giả lập người dùng | **ISO/IEC 14756:1999** | Loại tác vụ, hàm đúng hạn, giá trị tham chiếu, chỉ số xếp hạng ≥ 1 là đạt |
| Quy trình đánh giá: đo → xếp mức → kết luận | ISO/IEC 25040:2024 (thay 14598) | Mức xếp hạng (rating level), tiêu chí quyết định, đạt / không đạt |
| Định dạng viết số và các mức đạt | Planguage (Gilb) | Scale, Meter, Fail, Goal, Stretch, Survival…; các vùng Thành công / Chấp nhận được / Thất bại / Thảm hoạ |
| Thang mức hài lòng chuẩn hoá cho thời gian phản hồi | Apdex v1.1 | Chỉ số 0–1, 5 mức Excellent → Unacceptable |
| Cách kết luận khi số đo dao động | Georges và cộng sự, OOPSLA 2007; ISO 14756 | Lặp nhiều lần, khoảng tin cậy |

---

## 2. Viết yêu cầu: ISO/IEC/IEEE 29148:2018

### 2.1. Cấu trúc một yêu cầu (mục 5.2.4)
Một yêu cầu viết tốt thì:
- giải quyết một nhu cầu;
- **có điều kiện đo được** đi kèm;
- bị giới hạn bởi ràng buộc;
- mô tả năng lực của **hệ thống**, không phải của người dùng;
- **kiểm chứng được**.

Câu yêu cầu phải có chủ ngữ (hệ thống) và động từ. Mẫu câu đầy đủ gồm 5 phần:
**[Điều kiện] [Chủ thể] [Hành động] [Đối tượng] [Ràng buộc của hành động]**.

Quy ước từ ngữ:
- **"shall" (phải)** là bắt buộc;
- "should" là mong muốn, không phải yêu cầu;
- "will" là mô tả;
- tránh "must", câu phủ định, câu bị động, và cụm "shall be able to".

Điều kiện (condition) là thuộc tính đo được, định tính hoặc định lượng, quy định hoàn cảnh áp dụng yêu cầu.

### 2.2. Chín đặc tính của một yêu cầu (mục 5.2.5)
| Đặc tính | Nghĩa |
|---|---|
| Necessary – cần thiết | Bỏ đi thì thiếu năng lực |
| Appropriate – đúng mức | Không áp đặt thiết kế |
| Unambiguous – rõ nghĩa | Chỉ hiểu được một cách |
| Complete – đầy đủ | Không cần thông tin khác để hiểu |
| **Singular – đơn nhất** | Chỉ một năng lực / một tính chất; được phép có nhiều điều kiện |
| Feasible – khả thi | Làm được trong ràng buộc |
| **Verifiable – kiểm chứng được** | Chứng minh được; đo được thì càng tốt |
| Correct – đúng | Phản ánh đúng nhu cầu |
| Conforming – đúng mẫu | Theo mẫu đã thống nhất |

Với **cả bộ yêu cầu** (mục 5.2.6), cần thêm:
- đầy đủ, **không còn chỗ "TBD"**;
- nhất quán: không chồng chéo, **đơn vị đo thống nhất**;
- khả thi;
- dễ hiểu;
- thẩm định được.

### 2.3. Từ cấm (mục 5.2.7)
- so sánh nhất ("tốt nhất");
- chủ quan ("thân thiện", "dễ dùng");
- đại từ mơ hồ ("nó", "cái này");
- trạng từ / tính từ mơ hồ ("hầu như luôn", "đáng kể", "tối thiểu");
- "hoặc", "và/hoặc";
- mở, không kiểm được ("hỗ trợ", "nhưng không giới hạn", "ít nhất là");
- so sánh hơn ("tốt hơn");
- lỗ hổng ("nếu có thể", "khi thích hợp");
- **từ chỉ toàn bộ ("tất cả", "mọi", "luôn luôn", "không bao giờ")**, vì rất khó kiểm chứng;
- tham chiếu không có phiên bản.

Mọi giả định phải ghi vào thuộc tính (ví dụ Rationale).

### 2.4. Thuộc tính đi kèm (mục 5.2.8)
- mã định danh: duy nhất, không đổi, không dùng lại;
- phiên bản;
- người chịu trách nhiệm (Owner);
- mức ưu tiên;
- rủi ro;
- **lý do (Rationale)**, trỏ tới phân tích / số liệu làm căn cứ;
- độ khó;
- loại.

Đặc biệt, chuẩn nói **"hiệu năng là thuộc tính của một chức năng; một yêu cầu hiệu năng đứng một mình là chưa đầy đủ"**. Vì vậy yêu cầu thời gian phải gắn với chức năng cụ thể (tìm chủ nuôi, gửi lịch khám…).

### 2.5. Yêu cầu hiệu năng trong đặc tả phần mềm (mục 9.6.14)
- **Số tĩnh:** số người dùng đồng thời, lượng dữ liệu. Có thể tách riêng thành mục "Capacity".
- **Số động:** số giao dịch / tác vụ / lượng dữ liệu xử lý **trong một khoảng thời gian**, cho **cả tải bình thường và tải đỉnh**.
- Phải viết bằng số đo được. Ví dụ của chuẩn: *"95 % giao dịch phải được xử lý dưới 1 s"*, thay vì "người vận hành không phải chờ".

### 2.6. Kiểm chứng (mục 6.4.9 và 9.5.18)
Có 4 phương pháp: kiểm tra (inspection), phân tích / mô phỏng, trình diễn, **kiểm thử (test)**. Kiểm thử là kiểm chứng **định lượng** trong điều kiện có kiểm soát, bằng thiết bị đo.

Mỗi yêu cầu cần ghi rõ:
- làm thế nào: phương pháp và **tiêu chí thành công**;
- ai làm;
- khi nào;
- ở đâu: môi trường.

---

## 3. Yêu cầu chất lượng = chỉ số + giá trị đích: ISO/IEC 25030 và 25023

- **25030:2019:**
  - Yêu cầu chất lượng sản phẩm (PQR) được định nghĩa bằng mô hình 25010 và **chỉ số đo của 25023**.
  - Mỗi chỉ số trong 25023 có các trường: mã (ID), tên, **hàm đo** (công thức).
- **25023:2016 – điều kiện tuân thủ:**
  - Chọn đặc tính con theo 25010.
  - Với mỗi đặc tính con đã chọn, nên dùng **tất cả chỉ số loại G (Generic)**; bỏ chỉ số nào thì phải ghi lý do.
  - Chỉ số loại S (Specific) thì dùng tuỳ chọn.
  - Sửa chỉ số thì ghi lý do.
- **25023 – giá trị đích:** một số chỉ số tính **so với giá trị đích** đặt trong yêu cầu. Chuẩn cũng nói rõ có những chỉ số khó hiểu nếu đứng riêng (ví dụ thời gian phản hồi trung bình), và gợi ý 3 cách đọc:
  - **(a) tuân thủ:** so với yêu cầu, ví dụ "tối đa 0,5 s";
  - **(b) so chuẩn (benchmark):** so với hệ thống cũ / hệ thống tương tự;
  - **(c) theo thời gian:** xu hướng trong ngày.
- **Chỉ số hiệu năng của 25023.** Tên lấy theo Phase 1 và bài Karnouskos và cộng sự (2019). Bản mẫu chính thức không chứa bảng công thức, nên công thức đầy đủ cần đối chiếu với bản chuẩn đầy đủ.

| Đặc tính con | Chỉ số |
|---|---|
| Time behaviour | PTb-1-G thời gian phản hồi trung bình (X = ΣAᵢ/n); PTb-2-G mức đáp ứng thời gian phản hồi (X = A/B, A là thời gian phản hồi trung bình, B là thời gian yêu cầu); PTb-3-G thời gian hoàn thành trung bình (turnaround, trọn một tác vụ nhiều bước); PTb-4-G mức đáp ứng thời gian hoàn thành; PTb-5-G thông lượng trung bình |
| Resource utilization | PRu-1-G mức dùng CPU trung bình; PRu-2-G mức dùng bộ nhớ trung bình; PRu-3-G mức dùng thiết bị vào/ra; PRu-4-S mức dùng băng thông |
| Capacity | PCa-1-G năng lực xử lý giao dịch; PCa-2-G năng lực truy cập người dùng; PCa-3-S mức đáp ứng khi tăng người dùng |

---

## 4. Đo và xếp hạng hiệu năng: ISO/IEC 14756:1999

Đây là chuẩn **chuyên cho đo và xếp hạng hiệu năng** hướng người dùng, và rất sát với cách nhóm làm.

- **Dùng bộ giả lập người dùng (RTE).** Lý do: người thật không lặp lại thao tác ổn định được. Chuẩn đòi hỏi **chứng minh bộ giả lập hoạt động đúng**. Với bài này: k6 không được quá tải, và đã kiểm CPU của k6 ở Phase 2.
- **Ba giá trị hiệu năng** cho từng **loại tác vụ**: thời gian thực hiện, thông lượng, **mức đúng hạn (timeliness)**. Tác vụ có thể là một **chuỗi** thao tác (chain), ví dụ trọn một giao dịch nghiệp vụ.
- **Hàm đúng hạn:**
  - Là yêu cầu của người dùng về thời gian, gồm nhiều **lớp thời gian**, mỗi lớp là (giới hạn thời gian, tỉ lệ tối thiểu). Lớp có giới hạn lớn nhất phải là 100 %.
  - Ví dụ của chuẩn: tác vụ trực tuyến phải xong trong **1,5 s với ít nhất 90 %** và **4,0 s với 100 %**, tức là trên 4 s thì không chấp nhận.
- **Giá trị tham chiếu** (lấy từ yêu cầu):
  - thời gian thực hiện trung bình tối đa chấp nhận được, T_Ref(j);
  - thông lượng tối thiểu yêu cầu, B_Ref(j).
- **Chỉ số xếp hạng** cho từng loại tác vụ j:
  - thời gian: R_ME = T_Ref / T_đo;
  - thông lượng: R_TH = B_đo / B_Ref;
  - đúng hạn: R_TI = thông lượng đúng hạn / tổng thông lượng.

  Kết quả **> 1, < 1, = 1** nghĩa là **tốt hơn / kém hơn / bằng** yêu cầu. Kết luận cuối là bộ chỉ số xếp hạng của **từng loại tác vụ**, không gộp thành một con số.
- **Khoảng xếp hạng (rating interval):** chỉ tính từ khi hệ thống **ổn định**, tức đã làm nóng, cho tới khi kết quả **đủ ý nghĩa thống kê**. Chuẩn có riêng tiêu chí về độ chính xác của bộ giả lập và về ý nghĩa thống kê.
- **Xếp hạng có 2 kiểu:**
  - so với **yêu cầu của người dùng**;
  - so với **hệ thống tham chiếu**, ví dụ phiên bản khác của cùng phần mềm.

---

## 5. Quy trình đánh giá: ISO/IEC 25040:2024 (thay 14598-1)

- **Ba bước** đánh giá:
  1. **Đo:** đo định lượng tính chất bằng chỉ số đã chọn.
  2. **Xếp mức (rating):** so giá trị đo với **các mức xếp hạng đã định trước**. Ví dụ của chuẩn: thời gian phản hồi rơi vào khoảng của mức "excellent" thì được xếp "excellent".
  3. **Phân tích:** xét **mức chấp nhận được** của sản phẩm theo từng đặc tính và tổng thể, chỉ ra điểm mạnh, điểm yếu, kiến nghị.
- **Mức xếp hạng (rating level):** một điểm trên **thang thứ bậc**, dùng để chia thang đo thành các khoảng. Phân loại sản phẩm theo nhu cầu đã nêu hoặc ngầm định.
- **Tiêu chí quyết định:** ngưỡng, đích hoặc mẫu hình, dùng để quyết định có cần hành động không, hoặc để nêu **độ tin cậy** của kết quả (định nghĩa lấy từ ISO/IEC 15939).
- **Mô-đun xếp hạng chất lượng** gồm:
  - đặc tính cần đánh giá;
  - chỉ số;
  - **điều kiện đo và môi trường**;
  - **các mức xếp hạng đã định**;
  - tài nguyên;
  - giả định và ràng buộc.

  Chuẩn yêu cầu đặt trước **khoảng chấp nhận** và **tiêu chí đạt / không đạt**.

→ Chuẩn bắt buộc phải **định nghĩa các mức trước khi đo**. Không được đo xong rồi mới đặt ngưỡng.

---

## 6. Định dạng viết số và các mức đạt: Planguage (Gilb, *Competitive Engineering*, 2005)

### 6.1. Các tham số
| Nhóm | Tham số | Định nghĩa của Gilb (tóm tắt) |
|---|---|---|
| Đo | **Scale** | Thang đo, đơn vị; phần cốt lõi của yêu cầu, có tham số trong `[...]` |
| | **Meter** | Cách đo thực tế trên thang đó |
| Mốc | **Past** | Mức đã đạt trong điều kiện xác định (số đo nền) |
| | Record | Mức tốt nhất từng biết |
| | Trend | Ngoại suy tương lai |
| Đích | **Goal** | Mức **phải đạt để coi là thành công**; cũng là tín hiệu dừng đầu tư thêm |
| | **Stretch** | Mức thử thách, vượt Goal |
| | Wish | Mức mơ ước, không hứa |
| Ràng buộc | **Fail** | Mức cần giữ để tránh **một mức độ thất bại nào đó**, hệ thống vẫn chạy được |
| | **Survival** (hoặc Catastrophe) | Mức cần giữ để hệ thống **không sụp đổ hoàn toàn** |
| Điều kiện | **Qualifier `[khi nào, ở đâu, nếu]`** | Điều kiện để mức đó có hiệu lực; **mọi điều kiện phải đúng cùng lúc** |
| Căn cứ | **Source `<-`**, Rationale, Authority | Ai / tài liệu nào đặt ra con số, vì sao |

Gilb cũng nhấn mạnh:
- **Ràng buộc (Fail, Survival) ưu tiên hơn đích (Goal)** khi cùng điều kiện;
- mỗi mức có thể có qualifier riêng, ví dụ Goal khác nhau cho tải bình thường và tải đỉnh.

### 6.2. Các vùng trên thang đo
- **Vùng thành công:** từ Goal trở về phía tốt hơn.
- **Vùng chấp nhận được:** giữa Fail và Goal; chưa thành công nhưng không thất bại.
- **Vùng thất bại:** từ Fail trở về phía kém hơn. Gilb ghi rõ: **giá trị bằng hoặc kém hơn mức Fail là nằm ngoài vùng chấp nhận được.**
- **Vùng thảm hoạ:** từ Survival / Catastrophe trở về phía kém hơn.

Đây là căn cứ gốc cho câu hỏi "đạt ở mức nào".

---

## 7. Thang mức hài lòng chuẩn hoá: Apdex v1.1 (Apdex Alliance, 2007)

- Người vận hành chọn ngưỡng **T**. Mỗi mẫu được xếp vào 1 trong 3 vùng:
  - **hài lòng:** ≤ T;
  - **chấp nhận:** từ trên T đến F = **4T**;
  - **khó chịu:** > 4T.
- Công thức: Apdex = (số hài lòng + số chấp nhận / 2) / tổng số mẫu.
- **Lỗi ứng dụng** (ví dụ trả về 404) và việc máy chủ cắt kết nối được **tính là "khó chịu"**.
- **Cách ghi:** 2 chữ số thập phân, luôn kèm T, ví dụ `0.85 [0.5]`. Dưới **100 mẫu** phải đánh dấu `*`.
- Năm mức chữ cố định (bảng 3 của đặc tả):

| Apdex | Mức |
|---|---|
| 0,94 – 1,00 | Excellent |
| 0,85 – 0,93 | Good |
| 0,70 – 0,84 | Fair |
| 0,50 – 0,69 | Poor |
| < 0,50 | Unacceptable |

Apdex là một "mô-đun xếp hạng" có sẵn theo đúng tinh thần ISO 25040: thang thứ bậc được định trước, không phải nhóm tự đặt.

---

## 8. Kết luận khi số đo dao động

- **Đo hiệu năng Java phải lặp** nhiều lần, mỗi lần chạy JVM mới, rồi báo **khoảng tin cậy 95 %**. Không lấy "lần tốt nhất", vì cách đó có thể dẫn tới kết luận ngược (Georges, Buytaert, Eeckhout, OOPSLA 2007).
- ISO 14756 cũng đòi hỏi kết quả **có ý nghĩa thống kê** và chỉ đo khi hệ thống đã ổn định.
- **Quy tắc quyết định** đề xuất (theo cách so khoảng tin cậy với ngưỡng):

| Khoảng tin cậy của chỉ số so với ngưỡng | Kết luận |
|---|---|
| Cả khoảng nằm phía tốt của ngưỡng | Đạt mức đó |
| Cả khoảng nằm phía kém | Không đạt mức đó |
| Khoảng cắt qua ngưỡng | **Chưa kết luận được** → đo thêm hoặc ghi rõ |

- **Số lần lặp:** 3 lần thì khoảng tin cậy rất rộng (với n = 3, hệ số t là 4,30). Dùng **5 lần** thì hệ số t giảm còn 2,78.
- **Số đo thật của nhóm:** p95 nền của 3 lần ở Phase 2 là 5,25 / 5,59 / 5,46 ms.

---

## 9. Tổng hợp: mẫu yêu cầu và cách chấm cho bài

### 9.1. Mẫu một yêu cầu hiệu năng
```
ID:          NFR-PERF-01            (29148: duy nhất, không dùng lại)   Phiên bản: 1.0
Loại:        Hiệu năng – Time behaviour (ISO/IEC 25010:2023); chỉ số PTb-1-G, PTb-2-G (25023)
Câu yêu cầu: [Khi <điều kiện tải, đo được>] [PetClinic] [phải hoàn thành] [<chức năng cụ thể>]
             [trong <giới hạn thời gian> với <tỉ lệ>]           (29148: điều kiện–chủ thể–hành động–đối tượng–ràng buộc)
Gist / Ambition: một câu mục đích
Scale:       tỉ lệ (%) tác vụ [loại tác vụ] hoàn thành trong ≤ [t ms], khi có [tải] trên [hạ tầng]
Meter:       công cụ, mô hình tải, làm nóng, thời lượng, số lần lặp, cách gộp (khoảng tin cậy)
Past:        số đo nền (Phase 2)          <- runs/baseline
Survival:    ...                           (thảm hoạ)
Fail:        ...                           (bằng hoặc kém hơn là không đạt)
Goal:        ...                           (thành công)
Stretch:     ...
Qualifier:   [tải bình thường | tải đỉnh], [hạ tầng], [dữ liệu ban đầu], [định nghĩa lỗi]
Source:      căn cứ từng con số (Nielsen, Apdex, số đo nền, năng lực đo được…)
Rationale / Rủi ro / Ưu tiên / Owner      (29148 mục 5.2.8)
Kiểm chứng:  Test – công cụ, môi trường, tiêu chí thành công (29148 mục 6.4.9)
```

### 9.2. Cách viết con số (theo ISO 14756 + 29148 mục 9.6.14)
- Viết **riêng cho từng loại tác vụ**, không gộp mọi request vào một p95. Ví dụ:
  - tác vụ đọc (xem trang);
  - tác vụ tìm kiếm;
  - tác vụ ghi (gửi lịch khám);
  - **chuỗi** "đặt lịch khám" (turnaround, PTb-3-G).
- Dùng **hàm đúng hạn nhiều lớp**, ví dụ "≥ 95 % trong t₁, 100 % trong t₂". Cách này tương đương p95 ≤ t₁ và max ≤ t₂, nhưng là ngôn ngữ của chuẩn.
- Có **tải bình thường** và **tải đỉnh**, mỗi loại là một qualifier.
- Yêu cầu năng lực (Capacity) là một yêu cầu **riêng**, để giữ tính đơn nhất: tải cao nhất mà NFR-PERF-01 vẫn còn ở mức Fail hoặc tốt hơn.

### 9.3. Cách chấm: thang mức định trước (25040), theo vùng Planguage
| Mức | Điều kiện | Ghi chú |
|---|---|---|
| **Vượt mục tiêu** | đạt Stretch hoặc tốt hơn | |
| **Đạt mục tiêu** | đạt Goal, chưa tới Stretch | vùng thành công của Gilb |
| **Chấp nhận được** | tốt hơn Fail, chưa tới Goal | vùng chấp nhận của Gilb |
| **Không đạt** | bằng hoặc kém hơn Fail, tốt hơn Survival | vùng thất bại |
| **Thảm hoạ** | bằng hoặc kém hơn Survival | |
| *Chưa kết luận* | khoảng tin cậy cắt qua một ngưỡng | mục 8 |

Quy tắc chấm:
- Chấm **từng tiêu chí** (từng loại tác vụ × từng chỉ số). Kết luận của một yêu cầu là **mức thấp nhất** trong các tiêu chí của nó, vì mọi qualifier phải đúng cùng lúc (Gilb).
- Ghi kèm chỉ số xếp hạng theo ISO 14756, ví dụ R = ngưỡng Fail / giá trị đo: ≥ 1 là còn dư, và dư bao nhiêu.
- Báo thêm **Apdex `x.xx [T]` và mức chữ** để có thang chuẩn hoá thứ hai.

---

## 10. Phase 1 hiện tại sai hoặc thiếu gì

"Hiện tại" lấy từ RESEARCH.md mục 2.4, prompts/master_prompt.md và hàm chấm trong tools/nfr.mjs.

| # | Hiện tại | Theo chuẩn | Sửa |
|---|---|---|---|
| 1 | Quy tắc "giá trị ≤ Fail là đạt" (nfr.mjs so sánh `v <= fail`) | Gilb: **bằng** Fail đã là không đạt | Đạt khi **tốt hơn hẳn** Fail |
| 2 | Scale có cụm "mọi request" | 29148 cấm từ chỉ toàn bộ | Nêu rõ loại tác vụ và tỉ lệ (ví dụ 95 %) |
| 3 | Một p95 gộp cho toàn kịch bản | 29148: hiệu năng gắn với chức năng; 14756: **từng loại tác vụ** | Tách theo loại tác vụ + chuỗi đặt lịch |
| 4 | Chỉ một điều kiện tải | 29148 mục 9.6.14: **tải bình thường và tải đỉnh** | 2 qualifier |
| 5 | Chọn vài chỉ số 25023 | 25023: dùng **tất cả chỉ số G** của đặc tính con đã chọn, bỏ thì ghi lý do | Bảng chỉ số kèm lý do (ví dụ PRu-3-G vào/ra: CSDL nằm trong bộ nhớ) |
| 6 | 4 mức kết luận nhóm tự đặt | 25040: mức định trước; Gilb có 4 vùng + Survival | 5 mức ở mục 9.3 + "chưa kết luận" |
| 7 | Lấy trung vị 3 lần | Georges 2007 / 14756: khoảng tin cậy, ý nghĩa thống kê | 5 lần, khoảng tin cậy 95 %, quy tắc ở mục 8 |
| 8 | Thiếu thuộc tính | 29148 mục 5.2.8: phiên bản, owner, ưu tiên, rủi ro, rationale; mục 6.4.9: phương pháp kiểm chứng | Thêm vào mẫu |
| 9 | Lỗi chỉ tính tỉ lệ lỗi | Apdex: lỗi tính là "khó chịu" | Tính lỗi vào tỉ lệ đúng hạn (không đúng hạn) |
| 10 | Chưa nói tới dữ liệu tăng dần | 25023 cách đọc (c): theo thời gian; Phase 3 đo: +11,5 ms / 1000 lịch khám | Qualifier về dữ liệu ban đầu và thời lượng đo |

## Nguồn
- ISO/IEC/IEEE 29148:2018, mục 5.2.4–5.2.8, 6.4.9, 9.5.7, 9.6.14 (bản đầy đủ).
- ISO/IEC 25023:2016, mục 2, 6, 7 (bản mẫu): https://cdn.standards.iteh.ai/samples/35747/34b91bc957f647ce8bbb2093907d7bc0/ISO-IEC-25023-2016.pdf
- ISO/IEC 25030:2019, mục 6 (bản mẫu): https://cdn.standards.iteh.ai/samples/72116/9ebbfd4ff5af4fc0ac5274ae16214117/ISO-IEC-25030-2019.pdf
- ISO/IEC 25040:2024, mục 4.4–4.5 và 25040:2011, mục 4 (bản mẫu): https://cdn.standards.iteh.ai/samples/83467/6f61102971184ae6a08ae4f28d431d08/ISO-IEC-25040-2024.pdf
- ISO/IEC 14598-1:1999 (bản mẫu): https://cdn.standards.iteh.ai/samples/24902/fca297c50e12418caea8569938ea8d82/ISO-IEC-14598-1-1999.pdf
- ISO/IEC 14756:1999, mục 1, 2, 4 (bản mẫu): https://cdn.standards.iteh.ai/samples/25492/c9feeaf43b9b481aa467a125cd721d37/ISO-IEC-14756-1999.pdf
- Apdex Technical Specification v1.1, 2007: https://www.apdex.org/wp-content/uploads/2020/09/ApdexTechnicalSpecificationV11_000.pdf
- T. Gilb, *Competitive Engineering*, 2005, ch. 2, 4 và Glossary: https://successengineering.works/docs/CompetitiveEngineering.pdf
- A. Georges, D. Buytaert, L. Eeckhout, "Statistically Rigorous Java Performance Evaluation", OOPSLA 2007.
- S. Karnouskos và cộng sự, "The Applicability of ISO/IEC 25023 Measures to the Integration of Agents and Automation Systems", 2019: https://arxiv.org/pdf/2108.02921
- Google SRE book, ch. 4 Service Level Objectives: https://sre.google/sre-book/service-level-objectives/
