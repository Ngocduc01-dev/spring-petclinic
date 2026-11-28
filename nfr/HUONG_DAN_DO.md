# Hướng dẫn chạy đo hiệu năng chịu tải (bản nhóm đang chạy)

Đây là đúng bộ kịch bản đang chạy trên máy i5-12500H. Mục đích để mỗi người chạy trên máy mình rồi so kết quả. Mọi con số và ngưỡng lấy từ `spec/NFR-PERF.md` (v1.3), nên đọc file đó trước nếu chưa nắm 2 yêu cầu NFR-PERF-01, NFR-PERF-02.

Tổng thời gian khoảng **3 giờ** (k6 khoảng 2 giờ, Vegeta khoảng 1 giờ). Có bản rút gọn ở mục 6 nếu không đủ thời gian.

---

## 1. Chuẩn bị

Cần có:
- **Docker Desktop.** Mở lên và chờ tới khi báo "Engine running".
- **Node.js 18 trở lên.** Kiểm tra bằng `node -v`.
- **Git Bash** (cài kèm Git for Windows). Các script `.sh` chạy bằng bash. PowerShell không chạy được.

Lấy code:

```bash
git clone https://github.com/Ngocduc01-dev/spring-petclinic.git
cd spring-petclinic
git checkout nfr-phase1-3
cd nfr
```

Trên Windows, mọi lệnh có `docker` đều phải đặt trước biến `MSYS_NO_PATHCONV=1`. Không có biến này, Git Bash tự đổi các đường dẫn như `/scripts/op1.js` thành `C:/Program Files/Git/scripts/...` và k6 sẽ báo không tìm thấy file. Cách gọn nhất là gõ một lần đầu phiên:

```bash
export MSYS_NO_PATHCONV=1
```

Trong lúc đo:
- cắm sạc, để chế độ hiệu năng cao;
- tắt trình duyệt nặng, game, IDE;
- không để máy ngủ.

Lý do: PetClinic chỉ được dùng 1 vCPU. Nếu Windows giảm xung CPU hoặc ứng dụng khác giành CPU, số đo sẽ xấu đi mà không phải do PetClinic.

## 2. Build image

```bash
docker compose build petclinic
docker compose --profile tools build vegeta
```

- **Image `petclinic`:** build từ chính mã nguồn ở gốc repo (commit 500158f). Lần đầu mất khoảng 5 phút vì Maven phải tải thư viện.
- **Image `vegeta`:** tải bản phát hành chính thức v12.13.0 từ GitHub, kiểm checksum rồi mới cài. Image cộng đồng trên Docker Hub chỉ có bản cũ 6.9.1, không đọc được định dạng target JSON mà nhóm cần.
- Image `grafana/k6:1.5.0` sẽ tự tải ở bước sau.

Giới hạn tài nguyên khai báo trong `docker-compose.yml`:

| Container | CPU | RAM |
|---|---|---|
| petclinic | 1 vCPU | 1 GiB |
| k6 | 1 vCPU | 512 MiB |
| vegeta | 1 vCPU | 512 MiB |

Nhờ có giới hạn, máy mạnh hay yếu thì app cũng chỉ có đúng 1 vCPU. Kết quả các máy vì vậy gần nhau hơn, nhưng không giống hẳn, vì tốc độ của 1 nhân mỗi máy khác nhau.

## 3. Chạy thử 1 phút (nên làm trước)

```bash
docker compose up -d --force-recreate --wait petclinic
mkdir -p runs/op1
docker compose run --rm -e MODE=const -e RATE=20 -e DURATION=20s -e WARM=10s -e OUT=/runs/op1/smoke.json k6 run -q /scripts/op1.js
node -e "const m=require('./runs/op1/smoke.json').metrics; console.log('loi:', m['bad_requests{stage:measure}'].values.count, ' so yeu cau:', m['http_reqs{stage:measure}'].values.count)"
```

Kỳ vọng: **lỗi 0**, khoảng 400 yêu cầu. Nếu có lỗi, dừng lại hỏi nhóm trước khi chạy dài. Xong thì xoá `runs/op1/smoke.json`.

## 4. Chạy k6: 4 bài × 3 lần (khoảng 2 giờ)

```bash
bash tools/run_op1.sh > runs/op1/run.log 2>&1
```

Xem tiến độ bằng `cat runs/op1/run.log` ở một cửa sổ Git Bash khác.

### Kịch bản `tools/op1.js` làm gì

**Mỗi lần lặp gửi đúng 1 yêu cầu**, chọn ngẫu nhiên theo hồ sơ vận hành OP-1 (spec mục 2):
- OP-1 gồm 6 nhiệm vụ của nhân viên phòng khám: tra cứu chủ nuôi 35 %, đặt lịch khám 30 %, thêm thú 10 %, thêm chủ 10 %, xem bác sĩ 10 %, sửa chủ nuôi 5 %.
- Quy ra từng yêu cầu: **T1** (xem trang) 74 %, **T2** (tìm theo họ) 15 %, **T3** (gửi form) 10,5 %.
- Lý do không giả lập từng người đi đủ cả luồng: máy chủ chỉ thấy tốc độ yêu cầu đến. Giả lập đủ luồng ở 110 yêu cầu/giây cần khoảng 550 người dùng ảo, quá sức k6 trong 512 MiB.

**Mô hình tải mở** (`constant-arrival-rate`):
- k6 gửi đúng số yêu cầu mỗi giây, kể cả khi app đã chậm.
- Nếu dùng mô hình đóng (người dùng chờ phản hồi rồi mới gửi tiếp), app chậm thì tải tự giảm theo, số đo trông đẹp hơn thực tế (coordinated omission).

**Mỗi bài bắt đầu bằng 60 s làm nóng** ở 10 yêu cầu/giây. Phần này không tính vào kết quả: JVM mới bật chạy chậm (yêu cầu đầu tới 0,7–1,2 s) vì chưa biên dịch JIT.

**Dữ liệu gửi đi** lấy từ dữ liệu mẫu `data.sql`:
- Chỉ dùng id chủ nuôi và cặp (chủ, thú) có thật. Dùng id sai thì app trả 500.
- Ngày lịch khám = hôm nay + 7, vì app chỉ nhận ngày sau hôm nay.
- Tên thú mỗi lần một khác, vì app không cho trùng tên thú trong cùng một chủ.
- Sửa chủ nuôi thì gửi lại đúng dữ liệu cũ, để không làm sai kết quả tìm kiếm.

**Chấm từng yêu cầu:**
- Kiểm mã trạng thái: T1 phải 200, T2 phải 200 hoặc 302, T3 phải 302.
- Gửi form sai PetClinic vẫn trả 200 (trang form báo lỗi), nên chỉ coi 302 là gửi thành công.
- Yêu cầu sai mã, quá 10 s hoặc lỗi kết nối được ghi thời gian **10 001 ms**. Nhờ vậy tỉ lệ lỗi đã nằm luôn trong p95, không cần ngưỡng lỗi riêng.

### Script `tools/run_op1.sh` chạy 4 bài theo thứ tự, lặp 3 lần

| Bài | Tốc độ | Thời gian đo | Để kiểm |
|---|---|---|---|
| `bench` | 20 yêu cầu/giây | 300 s | kiểm thử chuẩn (khoảng 20 % tải đỉnh): kiểm kịch bản chạy đúng, lấy mốc tốt nhất |
| `l55` | 55 yêu cầu/giây | 300 s | NFR-PERF-01, tải bình thường |
| `l110` | 110 yêu cầu/giây | 300 s | NFR-PERF-01, tải đỉnh |
| `step` | 60 → 240, bước 10 | 60 s mỗi bậc | NFR-PERF-02, tìm bậc cao nhất còn giữ p95 < 800 ms |

Trước mỗi bài, script **khởi động lại container PetClinic**. Lý do: các thao tác ghi (thêm lịch khám, thêm thú, thêm chủ) làm dữ liệu phình dần. Ở Phase 3 đo được trang chủ nuôi chậm thêm khoảng 11,5 ms cho mỗi 1 000 lịch khám. Khởi động lại thì mỗi bài đều bắt đầu từ đúng dữ liệu `data.sql`.

Trong lúc đo, script ghi thêm:
- `docker stats` mỗi 2 s: CPU, RAM của PetClinic và k6;
- bộ đếm hãm CPU của Docker (`cpu.stat` của cgroup) trước và sau mỗi bài. Khi PetClinic dùng hết 1 vCPU, Docker bắt nó dừng tới hết chu kỳ 100 ms. Đây là lý do app chậm vọt khi gần bão hòa.

Kết quả nằm trong `runs/op1/`:

| File | Nội dung |
|---|---|
| `machine.txt` | thông tin máy |
| `<bài>_<lần>.json` | số liệu k6 |
| `stats_<bài>_<lần>.csv` | CPU, RAM |
| `time_<bài>_<lần>.txt` | giờ bắt đầu, kết thúc và bộ đếm hãm CPU |
| `k6_<bài>_<lần>.log` | log của k6 |

## 5. Chấm

```bash
node tools/grade.mjs
```

Script ghi ra `runs/op1/result.md` (cho người đọc) và `result.json`. Chấm theo thang 5 mức đã chốt trong spec từ trước khi đo:

| Mức | NFR-PERF-01: p95 (ms) | NFR-PERF-02: năng lực (yêu cầu/giây) |
|---|---|---|
| Vượt mục tiêu | ≤ 10 | ≥ 220 |
| Đạt mục tiêu | ≤ 100 | ≥ 165 |
| Chấp nhận được | < 800 | > 110 |
| Không đạt | ≥ 800 | ≤ 110 |
| Thảm hoạ | ≥ 10 000 | ≤ 55 |

Quy tắc chấm:
- **Bằng Fail là không đạt.**
- **NFR-PERF-01 có 6 tiêu chí** (3 loại × 2 mức tải). Kết luận là mức thấp nhất trong 6 tiêu chí. Mỗi tiêu chí lấy trung vị của 3 lần.
- **NFR-PERF-02:** năng lực là bậc cao nhất, đi liên tiếp từ dưới lên, mà p95 của cả T1, T2, T3 đều dưới 800 ms và số yêu cầu k6 bỏ lượt không quá 1 %. Lấy trung vị của 3 lần.
- **Không ổn định:** lần nào rơi xuống mức thấp hơn mức của trung vị thì ghi "không ổn định (k/3)".
- **Còn dư cho mạng** = 800 − p95. Nhóm đo trong mạng nội bộ Docker (dưới 1 ms), nên đây là phần thời gian còn lại cho đường mạng thật.

Chạy `grade.mjs` lúc nào cũng được, kể cả khi mới xong 1–2 lần. Các ô của lần chưa chạy để trống.

## 6. Đối chứng bằng Vegeta (khoảng 1 giờ)

Chạy sau khi k6 xong. Không chạy chồng lên k6, vì cả hai dùng chung một container PetClinic.

```bash
mkdir -p runs/vegeta
node tools/vegeta.mjs run 20,55,110 3 > runs/vegeta/run.log 2>&1
node tools/vegeta.mjs report
```

Vì sao cần đối chứng: nếu chỉ dùng một công cụ thì không biết số đo có bị chính công cụ làm sai lệch không. Vegeta cũng gửi tải với tốc độ cố định (mô hình mở) nhưng là một công cụ khác, viết bằng Go. Hai công cụ cho p95 gần nhau ở cùng tốc độ thì số đo đáng tin hơn.

Vegeta không tự chọn yêu cầu ngẫu nhiên như k6. Vì vậy `vegeta.mjs` sinh sẵn file target:
- có đúng số yêu cầu của từng loại theo OP-1, xáo trộn thứ tự;
- mỗi target chỉ dùng một lần, nên tên thú không trùng và ngày khám là hôm nay + 7.

Tham số `-redirects=-1` để Vegeta không theo chuyển hướng, nhờ đó kiểm được mã 302 giống k6. Kết quả từng yêu cầu xuất ra CSV, công cụ tự tách p95 theo T1/T2/T3. File `runs/vegeta/result.md` đặt p95 của Vegeta cạnh p95 của k6 (đọc từ `runs/op1/result.json`, nên phải chạy `grade.mjs` trước).

Chỉ đo 3 mức tốc độ, không đo bậc thang. Đối chứng cần so ở mức tải cố định là đủ.

## 7. Nếu không đủ thời gian

| Cách | Lệnh |
|---|---|
| Chỉ 1 lần mỗi bài (khoảng 40 phút) | `ROUNDS=1 bash tools/run_op1.sh > runs/op1/run.log 2>&1` |
| Bỏ bậc thang (khoảng 18 phút mỗi lần) | `TESTS="bench l55 l110" bash tools/run_op1.sh > runs/op1/run.log 2>&1` |
| Vegeta 1 lần mỗi mức (khoảng 20 phút) | `node tools/vegeta.mjs run 20,55,110 1 > runs/vegeta/run.log 2>&1` |

Chạy ít hơn 3 lần thì vẫn chấm được, nhưng nhớ ghi rõ số lần khi gửi kết quả.

## 8. Gửi kết quả để so

Tạo nhánh riêng, chép kết quả vào thư mục đặt theo tên mình rồi push. Như vậy không đè lên kết quả của người khác:

```bash
git checkout -b do-<ten-ban>
mkdir -p results/<ten-ban>
cp -r runs/op1 runs/vegeta results/<ten-ban>/
git add results/<ten-ban>
git commit -m "Kết quả đo trên máy <ten-ban>"
git push -u origin do-<ten-ban>
```

Khi so giữa các máy, đọc `result.md` của mỗi người và nhìn 3 chỗ:
1. **Mức kết luận của NFR-PERF-01 và NFR-PERF-02** có giống nhau không. Đây là thứ quan trọng nhất. Kết luận giống nhau thì yêu cầu kiểm chứng được trên nhiều máy.
2. **p95 tuyệt đối và năng lực** sẽ khác nhau. Máy có nhân CPU chậm hơn sẽ có p95 cao hơn và năng lực thấp hơn, vì app chỉ được 1 vCPU. Ghi kèm tên CPU (có trong `machine.txt`).
3. **Cột "Bị hãm CPU" và "CPU k6 max".** CPU k6 vượt 80 % thì máy sinh tải đã quá tải, kết quả lần đó không dùng được.

## 9. Lỗi hay gặp

| Lỗi | Cách xử lý |
|---|---|
| `The container name "/petclinic" is already in use` | Còn container cũ. Chạy `docker rm -f petclinic` rồi chạy lại |
| k6 báo không tìm thấy `/scripts/op1.js` | Thiếu `export MSYS_NO_PATHCONV=1` |
| Docker Desktop không lên, log có `sailor-ingest.sock` | Socket cũ bị kẹt. Tắt Docker Desktop, mở WSL Ubuntu, xoá các file `*.stale` trong `/mnt/c/Users/<tên>/AppData/Local/Docker/run/`, rồi mở lại Docker Desktop |
| Bài `step` có bậc CPU k6 > 80 % | Máy yếu quá, k6 không phát đủ tải. Ghi lại, không tính bậc đó |
| Lỗi (`bad_requests`) khác 0 ở bài `bench` | Không phải do tải. Kiểm lại ngày giờ máy và dữ liệu, hỏi nhóm |
