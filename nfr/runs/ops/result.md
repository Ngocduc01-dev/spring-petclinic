# Số đo cho tiêu chí chọn kịch bản

1 người dùng ảo, ứng dụng vừa khởi động lại; làm nóng 60 s bằng các trang GET (đo GET trước), rồi 20 lần mỗi thao tác POST (đo POST sau).

Sau mỗi request được đo, người dùng ảo nghỉ 50 ms. Lý do: gửi liên tiếp không nghỉ thì 1 người dùng ảo đã dùng hết hạn mức 1 vCPU và container bị hãm CPU (kiểm riêng: GET /owners/1 liên tiếp 30 s → 194 request/s, hãm 258/317 chu kỳ 100 ms, p99 52 ms; nghỉ 50 ms → không bị hãm, p95 4,3 ms), khi đó p95 phản ánh việc bị hãm chứ không phải chi phí thao tác. Cả lần đo này (gồm làm nóng và thêm dữ liệu, 2 phần gửi liên tiếp): hãm 868/1888 chu kỳ, tổng 74,3 s.

## Chi phí từng thao tác (50 lần mỗi thao tác, xếp từ tốn nhất theo p50)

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

## Dữ liệu phình ra: thêm lịch khám cho thú 7 (chủ 6), 40 mẫu mỗi mức

Gửi lịch khám thành công: 100,0 %. `/owners/2` là trang đối chứng (chủ khác, không thêm dữ liệu).

| Số lịch khám thêm | /owners/6 p50 / p95 (ms) | /owners/6/pets/7/visits/new p50 / p95 (ms) | /owners?lastName=Coleman p50 / p95 (ms) | /owners/2 p50 / p95 (ms) |
|---|---|---|---|---|
| 0 | 4,73 / 6,42 | 4,71 / 6,17 | 2,45 / 3,27 | 4,62 / 10,01 |
| 250 | 7,61 / 13,93 | 6,94 / 10,99 | 2,83 / 3,75 | 4,37 / 6,10 |
| 500 | 11,97 / 19,22 | 10,61 / 16,65 | 3,34 / 4,60 | 4,71 / 6,65 |
| 1000 | 17,49 / 24,29 | 17,54 / 25,83 | 3,30 / 4,26 | 4,20 / 5,61 |
| 2000 | 27,87 / 38,95 | 27,44 / 38,86 | 4,16 / 6,47 | 3,70 / 4,66 |

Độ dốc p50 (bình phương tối thiểu): `/owners/6` 11,54 ms / 1000 lịch khám; `/owners/6/pets/7/visits/new` 11,61 ms / 1000 lịch khám; `/owners?lastName=Coleman` 0,77 ms / 1000 lịch khám; `/owners/2` -0,46 ms / 1000 lịch khám. Nghĩa là kịch bản tải có gửi lịch khám sẽ làm các trang của chủ nuôi đó chậm dần theo thời gian chạy; kết quả phụ thuộc thời lượng đo và cách phân bổ lịch khám cho các thú.
