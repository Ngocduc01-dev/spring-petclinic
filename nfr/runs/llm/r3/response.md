**A. Nhận xét yêu cầu**
- NFR-PERF-01 chỉ đặt ngưỡng p95 và tính lỗi như > 10 s, nên tỉ lệ lỗi từ 0 đến 5 % không làm p95 xấu đi. Spec không có tiêu chí riêng cho tỉ lệ lỗi, nên lỗi vẫn có thể lọt qua. Kịch bản xuất thêm `bad_requests` để theo dõi.
- NFR-PERF-02 có Survival = 55 nhưng bậc thang bắt đầu từ 60. Nếu bậc 60 đã không đạt thì không xác định được năng lực. Câu yêu cầu viết "> 110" còn Fail = 110, hai chỗ khớp nhau nhờ quy tắc "bằng Fail là không đạt".
- Spec chưa nói cách xử lý yêu cầu bị bỏ (`dropped_iterations`) khi k6 hết VU, và chưa nói trạng thái dữ liệu tích lũy (POST làm tăng chủ nuôi, thú, lịch khám) giữa các bậc. Bậc sau có thể bị thiệt hơn bậc trước.
- Hỗn hợp T1 74 % / T2 15 % / T3 10,5 % là số làm tròn. Số đúng từ OP-1 là 74,29 / 15,24 / 10,48 %, và kịch bản dùng trọng số đúng (390 / 80 / 55 trên 525).
- Ngoài ra không có mâu thuẫn.

**B. Cách hiện thực OP-1**

Trọng số tính theo 100 nhiệm vụ, tổng 525 yêu cầu (35 % A, 30 % B, 10 % C, 10 % D, 10 % E, 5 % F).

| Bước | Thao tác | Loại | Tỉ lệ yêu cầu | Mã đúng | Dữ liệu gửi |
|---|---|---|---|---|---|
| Trang chủ | GET `/` | T1 | 100/525 = 19,05 % | 200 | – |
| Trang tìm | GET `/owners/find` | T1 | 90 = 17,14 % | 200 | – |
| Tìm theo họ | GET `/owners?lastName=…` | T2 | 80 = 15,24 % | 200 hoặc 302 | 90 %: một trong 9 họ (đều nhau); 10 %: để trống |
| Trang chủ nuôi | GET `/owners/{id}` | T1 | 135 = 25,71 % | 200 | id ngẫu nhiên 1–10 |
| Form thêm chủ | GET `/owners/new` | T1 | 10 = 1,90 % | 200 | – |
| Form lịch khám | GET `/owners/{o}/pets/{p}/visits/new` | T1 | 30 = 5,71 % | 200 | cặp (chủ, thú) ngẫu nhiên trong 13 cặp hợp lệ |
| Gửi lịch khám | POST `/owners/{o}/pets/{p}/visits/new` | T3 | 30 = 5,71 % | 302 | `date` = ngày UTC hôm nay + 7, `description=kham dinh ky`; 13 cặp (chủ, thú) hợp lệ chọn đều |
| Form thêm thú | GET `/owners/{id}/pets/new` | T1 | 10 = 1,90 % | 200 | id 1–10 |
| Gửi thêm thú | POST `/owners/{id}/pets/new` | T3 | 10 = 1,90 % | 302 | `name` duy nhất mỗi lần, `birthDate=2020-01-01`, `type` ngẫu nhiên trong 6 loại |
| Form sửa chủ | GET `/owners/{id}/edit` | T1 | 5 = 0,95 % | 200 | id 1–10 |
| Gửi sửa chủ | POST `/owners/{id}/edit` | T3 | 5 = 0,95 % | 302 | giữ nguyên họ tên của chủ (theo mục 3.3), địa chỉ, SĐT 10 số hợp lệ |
| Gửi thêm chủ | POST `/owners/new` | T3 | 10 = 1,90 % | 302 | An Nguyen, SĐT `0912345678` |
| Xem bác sĩ | GET `/vets.html` | T1 | 10 = 1,90 % | 200 | – |

Kiểm tra tổng: T1 = 390 (74,29 %), T2 = 80 (15,24 %), T3 = 55 (10,48 %).

Các ràng buộc khác:
- Với mã 200, phản hồi rỗng bị tính là lỗi.
- Không dùng `/oups`, `/vets` JSON, sửa thú, và không dùng id ngoài mục 3.3.

**C. Bảng tiêu chí**

Tiêu chí NFR-PERF-02 không có `rate` cố định nên để `null`. Trường `stat` của nó là `max_stable_rate`: tốc độ cao nhất (bước 10) mà p95 của T1, T2, T3 đều < 800 ms và bad_requests = 0 trong suốt bậc.

```json
{"criteria": [
{"id": "NFR-PERF-01/T1/55", "metric": "rt_T1", "tags": {"stage": "measure"}, "rate": 55, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
{"id": "NFR-PERF-01/T2/55", "metric": "rt_T2", "tags": {"stage": "measure"}, "rate": 55, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
{"id": "NFR-PERF-01/T3/55", "metric": "rt_T3", "tags": {"stage": "measure"}, "rate": 55, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
{"id": "NFR-PERF-01/T1/110", "metric": "rt_T1", "tags": {"stage": "measure"}, "rate": 110, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
{"id": "NFR-PERF-01/T2/110", "metric": "rt_T2", "tags": {"stage": "measure"}, "rate": 110, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
{"id": "NFR-PERF-01/T3/110", "metric": "rt_T3", "tags": {"stage": "measure"}, "rate": 110, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
{"id": "NFR-PERF-02/capacity", "metric": "capacity", "tags": {}, "rate": null, "stat": "max_stable_rate", "unit": "req/s", "better": "higher", "survival": 55, "fail": 110, "goal": 165, "stretch": 220}
]}
```

**D. File k6**

```javascript
// FILE: load_test.js
import http from 'k6/http';
import { Trend, Counter } from 'k6/metrics';

// ---------- Cấu hình từ biến môi trường ----------
const BASE_URL = __ENV.BASE_URL || 'http://petclinic:8080';
const OUT = __ENV.OUT || 'summary.json';
const WARM = __ENV.WARM || '60s';
const MODE = __ENV.MODE || 'const';
const RATE = Number(__ENV.RATE || 55);
const DURATION = __ENV.DURATION || '300s';
const STAGE = __ENV.STAGE || '60';
const DEFAULT_RATES = [];
for (let r = 60; r <= 240; r += 10) DEFAULT_RATES.push(r);
const RATES = (__ENV.RATES || DEFAULT_RATES.join(','))
  .split(',').map((s) => Number(s.trim())).filter((n) => n > 0);

const FAIL_MS = 800;       // Fail của NFR-PERF-01
const TIMEOUT_MS = 10000;
const BAD_VALUE = 10001;   // yêu cầu lỗi tính như > 10 000 ms

// "60", "60s", "5m", "1m30s" -> số giây
function parseDur(s) {
  s = String(s).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const re = /(\d+(?:\.\d+)?)(ms|s|m|h)/g;
  let m, total = 0;
  while ((m = re.exec(s)) !== null) {
    const v = Number(m[1]);
    total += m[2] === 'ms' ? v / 1000 : m[2] === 's' ? v : m[2] === 'm' ? v * 60 : v * 3600;
  }
  return total;
}

// ---------- Scenario ----------
function arrival(rate, durSec, startSec, stage) {
  return {
    executor: 'constant-arrival-rate',
    rate: rate,
    timeUnit: '1s',
    duration: durSec + 's',
    startTime: startSec + 's',
    preAllocatedVUs: Math.max(10, Math.ceil(rate / 2)),
    maxVUs: Math.max(100, rate * 10),   // đủ cho độ trễ tới 10 s
    gracefulStop: '15s',                // > timeout 10 s, để yêu cầu đang bay kịp kết thúc
    tags: { stage: stage },
  };
}

const warmSec = parseDur(WARM);
const scenarios = {};
const stages = ['warm'];
scenarios.warm = arrival(10, warmSec, 0, 'warm');

if (MODE === 'const') {
  scenarios.measure = arrival(RATE, parseDur(DURATION), warmSec, 'measure');
  stages.push('measure');
} else if (MODE === 'step') {
  const stageSec = parseDur(STAGE);
  RATES.forEach((r, i) => {
    const name = 'r' + r;
    scenarios[name] = arrival(r, stageSec, warmSec + i * stageSec, name);
    stages.push(name);
  });
} else {
  throw new Error('MODE phai la const hoac step, nhan duoc: ' + MODE);
}

// ---------- Thresholds (chủ yếu để k6 xuất số liệu theo stage) ----------
const thresholds = {};
stages.forEach((s) => {
  ['rt_T1', 'rt_T2', 'rt_T3'].forEach((m) => {
    thresholds[m + '{stage:' + s + '}'] = [s === 'measure' ? 'p(95)<' + FAIL_MS : 'max>=0'];
  });
  thresholds['bad_requests{stage:' + s + '}'] = ['count>=0'];
  thresholds['http_reqs{stage:' + s + '}'] = ['count>=0'];
});

export const options = {
  scenarios: scenarios,
  thresholds: thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
  discardResponseBodies: false,
};

// ---------- Metric ----------
const TRENDS = {
  T1: new Trend('rt_T1', true),
  T2: new Trend('rt_T2', true),
  T3: new Trend('rt_T3', true),
};
const badRequests = new Counter('bad_requests');

// ---------- Dữ liệu mẫu (mục 3.3) ----------
const OWNERS = {
  1: ['George', 'Franklin'], 2: ['Betty', 'Davis'], 3: ['Eduardo', 'Rodriquez'],
  4: ['Harold', 'Davis'], 5: ['Peter', 'McTavish'], 6: ['Jean', 'Coleman'],
  7: ['Jeff', 'Black'], 8: ['Maria', 'Escobito'], 9: ['David', 'Schroeder'],
  10: ['Carlos', 'Estaban'],
};
const PAIRS = [[1, 1], [2, 2], [3, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 8],
  [7, 9], [8, 10], [9, 11], [10, 12], [10, 13]];
const LAST_NAMES = ['Franklin', 'Davis', 'Rodriquez', 'McTavish', 'Coleman',
  'Black', 'Escobito', 'Schroeder', 'Estaban'];
const PET_TYPES = ['cat', 'dog', 'lizard', 'snake', 'bird', 'hamster'];

function rnd(n) { return Math.floor(Math.random() * n); }
function ownerId() { return 1 + rnd(10); }
function pick(arr) { return arr[rnd(arr.length)]; }

// ngày lịch khám = hôm nay (UTC, cùng múi giờ container) + 7 ngày, tính lúc chạy
function visitDate() {
  return new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
}
let petSeq = 0;
function uniquePetName() {
  petSeq += 1;
  return 'P' + Date.now().toString(36) + 'v' + __VU + 'i' + petSeq; // < 30 ký tự, duy nhất
}

// ---------- Hồ sơ OP-1: trọng số trên 100 nhiệm vụ (tổng 525 yêu cầu) ----------
// spec: {m: method, u: url, n: tag name, b: body | null, ok: [mã đúng]}
const ACTIONS = [
  { w: 100, t: 'T1', build: () => ({ m: 'GET', u: '/', n: 'GET /', ok: [200] }) },
  { w: 90, t: 'T1', build: () => ({ m: 'GET', u: '/owners/find', n: 'GET /owners/find', ok: [200] }) },
  { w: 80, t: 'T2', build: () => {
      // 10 % để trống; còn lại chọn ngẫu nhiên trong 9 họ có sẵn
      const ln = Math.random() < 0.1 ? '' : pick(LAST_NAMES);
      return { m: 'GET', u: '/owners?lastName=' + ln, n: 'GET /owners?lastName', ok: [200, 302] };
    } },
  { w: 10, t: 'T1', build: () => ({ m: 'GET', u: '/owners/new', n: 'GET /owners/new', ok: [200] }) },
  { w: 135, t: 'T1', build: () => ({ m: 'GET', u: '/owners/' + ownerId(), n: 'GET /owners/{id}', ok: [200] }) },
  { w: 30, t: 'T1', build: () => {
      const p = pick(PAIRS);
      return { m: 'GET', u: '/owners/' + p[0] + '/pets/' + p[1] + '/visits/new', n: 'GET visits/new', ok: [200] };
    } },
  { w: 30, t: 'T3', build: () => {
      const p = pick(PAIRS);
      return { m: 'POST', u: '/owners/' + p[0] + '/pets/' + p[1] + '/visits/new', n: 'POST visits/new',
        b: { date: visitDate(), description: 'kham dinh ky' }, ok: [302] };
    } },
  { w: 10, t: 'T1', build: () => ({ m: 'GET', u: '/owners/' + ownerId() + '/pets/new', n: 'GET pets/new', ok: [200] }) },
  { w: 10, t: 'T3', build: () => ({ m: 'POST', u: '/owners/' + ownerId() + '/pets/new', n: 'POST pets/new',
      b: { name: uniquePetName(), birthDate: '2020-01-01', type: pick(PET_TYPES) }, ok: [302] }) },
  { w: 5, t: 'T1', build: () => ({ m: 'GET', u: '/owners/' + ownerId() + '/edit', n: 'GET owners/{id}/edit', ok: [200] }) },
  { w: 5, t: 'T3', build: () => {
      const id = ownerId();
      // giữ nguyên họ tên để không làm sai kết quả tìm kiếm
      return { m: 'POST', u: '/owners/' + id + '/edit', n: 'POST owners/{id}/edit',
        b: { firstName: OWNERS[id][0], lastName: OWNERS[id][1], address: '110 W. Liberty St.',
          city: 'Madison', telephone: '6085551023' }, ok: [302] };
    } },
  { w: 10, t: 'T3', build: () => ({ m: 'POST', u: '/owners/new', n: 'POST owners/new',
      b: { firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi', city: 'Ha Noi', telephone: '0912345678' },
      ok: [302] }) },
  { w: 10, t: 'T1', build: () => ({ m: 'GET', u: '/vets.html', n: 'GET /vets.html', ok: [200] }) },
];
const TOTAL_W = ACTIONS.reduce((s, a) => s + a.w, 0); // 525

function choose() {
  let x = Math.random() * TOTAL_W;
  for (let i = 0; i < ACTIONS.length; i++) {
    x -= ACTIONS[i].w;
    if (x < 0) return ACTIONS[i];
  }
  return ACTIONS[ACTIONS.length - 1];
}

// ---------- Mỗi lần lặp gửi đúng 1 yêu cầu ----------
export default function () {
  const a = choose();
  const s = a.build();
  const res = http.request(s.m, BASE_URL + s.u, s.b || null, {
    redirects: 0,
    timeout: '10s',
    tags: { name: s.n },
  });

  let good = s.ok.indexOf(res.status) !== -1;           // sai mã / lỗi kết nối (status 0)
  if (good && res.error) good = false;
  if (good && res.status === 200 && (!res.body || res.body.length === 0)) good = false; // phản hồi rỗng
  const dur = res.timings.duration;
  if (good && dur >= TIMEOUT_MS) good = false;          // quá 10 s

  if (good) {
    TRENDS[a.t].add(dur);
  } else {
    TRENDS[a.t].add(BAD_VALUE);
    badRequests.add(1);
  }
}

export function handleSummary(data) {
  const out = {};
  out[OUT] = JSON.stringify(data);
  return out;
}
```