**A. Nhận xét yêu cầu**
- NFR-PERF-02 chỉ cho "bước 10, từ 60 đến 240" và Survival = 55 nằm dưới mốc đo thấp nhất (60). Nếu bậc 60 đã hỏng thì không phân biệt được Fail với Survival. Cần quy ước (ví dụ coi là ≤ 55).
- Các bậc 60 s chạy liền nhau, không làm nóng lại. Hàng đợi tồn từ bậc hỏng trước làm hỏng cả bậc sau, nên "p95 trong suốt bậc" chưa độc lập giữa các bậc.
- Stretch 10 ms của NFR-PERF-01 dựa trên số đo 1 người dùng (5,46 ms), chưa đo theo OP-1. Qualifier ghi "dữ liệu `data.sql`", nhưng OP-1 có T3 tạo thêm chủ nuôi, thú và lịch khám; rủi ro chỉ nêu lịch khám, chưa nêu số thú và chủ nuôi tăng.
- Câu yêu cầu NFR-PERF-02 ("lớn hơn 110") và Fail = 110 khớp nhau, nhưng "mức chấp nhận được" nghĩa là chỉ bậc ≥ 120 mới đạt. Nên ghi rõ điều này khi báo cáo.
- Ngoài ra không có mâu thuẫn nào khác.

**B. Cách hiện thực OP-1**

Mỗi yêu cầu được chọn ngẫu nhiên độc lập theo trọng số tính từ OP-1 (trên 100 nhiệm vụ, tổng 525 yêu cầu). Kết quả khớp T1 74,3 %, T2 15,2 %, T3 10,5 %.

| Bước | Thao tác | Loại | Tỉ lệ yêu cầu | Mã đúng | Dữ liệu gửi |
|---|---|---|---|---|---|
| Trang chủ | GET `/` | T1 | 19,05 % | 200 | – |
| Form tìm | GET `/owners/find` | T1 | 17,14 % | 200 | – |
| Trang chủ nuôi | GET `/owners/{id}` | T1 | 25,71 % | 200 | id ngẫu nhiên 1..10 |
| Form lịch khám | GET `/owners/{o}/pets/{p}/visits/new` | T1 | 5,71 % | 200 | cặp (chủ, thú) hợp lệ trong 13 cặp |
| Form thêm thú | GET `/owners/{id}/pets/new` | T1 | 1,90 % | 200 | id 1..10 |
| Form thêm chủ | GET `/owners/new` | T1 | 1,90 % | 200 | – |
| Danh sách bác sĩ | GET `/vets.html` | T1 | 1,90 % | 200 | – |
| Form sửa chủ | GET `/owners/{id}/edit` | T1 | 0,95 % | 200 | id 1..10 |
| Tìm theo họ | GET `/owners?lastName=…` | T2 | 15,24 % (mỗi lựa chọn 1,52 %) | 200 hoặc 302 | 9 họ có sẵn (90 %, đều nhau); để trống 10 % |
| Gửi lịch khám | POST `/owners/{o}/pets/{p}/visits/new` | T3 | 5,71 % | 302 | `date`=hôm nay+7 (UTC, tính lúc chạy), `description=kham dinh ky` |
| Gửi thêm thú | POST `/owners/{id}/pets/new` | T3 | 1,90 % | 302 | `name` duy nhất theo VU và lần lặp, `birthDate=2020-01-01`, `type` ngẫu nhiên trong 6 loại |
| Gửi thêm chủ | POST `/owners/new` | T3 | 1,90 % | 302 | 5 trường hợp lệ, SĐT 10 số |
| Gửi sửa chủ | POST `/owners/{id}/edit` | T3 | 0,95 % | 302 | giữ nguyên họ tên của chủ đó, địa chỉ/thành phố/SĐT hợp lệ |

Không dùng `/oups`, `/vets` JSON, và không đưa sửa thú vào (đúng OP-1). Yêu cầu bị tính là lỗi khi trả sai mã, 200 mà thân rỗng, 302 không có `Location`, lỗi kết nối hoặc quá 10 s.

**C. Bảng tiêu chí**

```json
{"criteria": [
  {"id": "NFR-PERF-01/T1/55",  "metric": "rt_T1", "tags": {"stage": "measure"}, "rate": 55,  "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
  {"id": "NFR-PERF-01/T2/55",  "metric": "rt_T2", "tags": {"stage": "measure"}, "rate": 55,  "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
  {"id": "NFR-PERF-01/T3/55",  "metric": "rt_T3", "tags": {"stage": "measure"}, "rate": 55,  "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
  {"id": "NFR-PERF-01/T1/110", "metric": "rt_T1", "tags": {"stage": "measure"}, "rate": 110, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
  {"id": "NFR-PERF-01/T2/110", "metric": "rt_T2", "tags": {"stage": "measure"}, "rate": 110, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
  {"id": "NFR-PERF-01/T3/110", "metric": "rt_T3", "tags": {"stage": "measure"}, "rate": 110, "stat": "p(95)", "unit": "ms", "better": "lower", "survival": 10000, "fail": 800, "goal": 100, "stretch": 10},
  {"id": "NFR-PERF-02/capacity", "metric": "capacity", "tags": {"stage": "r<rate>"}, "rate": null, "stat": "p(95)", "unit": "req/s", "better": "higher", "survival": 55, "fail": 110, "goal": 165, "stretch": 220,
   "metrics": ["rt_T1", "rt_T2", "rt_T3"], "limit_ms": 800, "step": 10}
]}
```

**D. File k6**

```javascript
// FILE: load_test.js
import http from 'k6/http';
import { Trend, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://petclinic:8080';
const OUT = __ENV.OUT || 'summary.json';
const WARM = __ENV.WARM || '60s';
const MODE = __ENV.MODE || 'const';
const FAIL_MS = 800; // Fail của NFR-PERF-01
const ERR_VALUE = 10001;

function toSec(s) {
  const str = String(s).trim();
  if (str !== '' && !isNaN(Number(str))) return Number(str);
  const re = /(\d+(?:\.\d+)?)(ms|h|m|s)/g;
  let t = 0, m;
  while ((m = re.exec(str)) !== null) {
    const v = parseFloat(m[1]);
    if (m[2] === 'h') t += v * 3600;
    else if (m[2] === 'm') t += v * 60;
    else if (m[2] === 's') t += v;
    else t += v / 1000;
  }
  return t;
}

// ---------- Scenario ----------
function arrival(rate, durSec, startSec, stage) {
  const maxVUs = Math.ceil(rate * 10) + 20; // timeout 10 s => tối đa ~rate*10 yêu cầu đang chờ
  return {
    executor: 'constant-arrival-rate',
    rate: rate,
    timeUnit: '1s',
    duration: durSec + 's',
    startTime: startSec + 's',
    preAllocatedVUs: Math.min(maxVUs, Math.ceil(rate / 10) + 10),
    maxVUs: maxVUs,
    tags: { stage: stage },
  };
}

const warmSec = toSec(WARM);
const scenarios = { warm: arrival(10, warmSec, 0, 'warm') };
const stages = ['warm'];

if (MODE === 'step') {
  let rates = [];
  if (__ENV.RATES) {
    rates = __ENV.RATES.split(',').map((x) => Number(x.trim())).filter((x) => x > 0);
  } else {
    for (let r = 60; r <= 240; r += 10) rates.push(r);
  }
  const stageSec = toSec(__ENV.STAGE || '60');
  rates.forEach((r, i) => {
    const name = 'r' + r;
    scenarios[name] = arrival(r, stageSec, warmSec + i * stageSec, name);
    stages.push(name);
  });
} else {
  const rate = Number(__ENV.RATE || 55);
  const dur = toSec(__ENV.DURATION || '300s');
  scenarios.measure = arrival(rate, dur, warmSec, 'measure');
  stages.push('measure');
}

const thresholds = {};
stages.forEach((s) => {
  const rtThr = s === 'measure' ? ['p(95)<' + FAIL_MS] : [];
  thresholds['rt_T1{stage:' + s + '}'] = rtThr.slice();
  thresholds['rt_T2{stage:' + s + '}'] = rtThr.slice();
  thresholds['rt_T3{stage:' + s + '}'] = rtThr.slice();
  thresholds['bad_requests{stage:' + s + '}'] = [];
  thresholds['http_reqs{stage:' + s + '}'] = [];
});

export const options = {
  scenarios: scenarios,
  thresholds: thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
};

// ---------- Metric ----------
const trends = {
  T1: new Trend('rt_T1', true),
  T2: new Trend('rt_T2', true),
  T3: new Trend('rt_T3', true),
};
const bad = new Counter('bad_requests');

// ---------- Dữ liệu (mục 3.3) ----------
const OWNERS = [
  null,
  ['George', 'Franklin'], ['Betty', 'Davis'], ['Eduardo', 'Rodriquez'],
  ['Harold', 'Davis'], ['Peter', 'McTavish'], ['Jean', 'Coleman'],
  ['Jeff', 'Black'], ['Maria', 'Escobito'], ['David', 'Schroeder'],
  ['Carlos', 'Estaban'],
];
const PAIRS = [
  [1, 1], [2, 2], [3, 3], [3, 4], [4, 5], [5, 6], [6, 7],
  [6, 8], [7, 9], [8, 10], [9, 11], [10, 12], [10, 13],
];
const SURNAMES = ['Franklin', 'Davis', 'Rodriquez', 'McTavish', 'Coleman',
  'Black', 'Escobito', 'Schroeder', 'Estaban'];
const PET_TYPES = ['cat', 'dog', 'lizard', 'snake', 'bird', 'hamster'];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function ownerId() { return 1 + Math.floor(Math.random() * 10); }

function visitDate() { // hôm nay (UTC của container) + 7 ngày
  return new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
}

// ---------- Gửi yêu cầu và ghi nhận ----------
function send(type, method, path, body, name, okCodes) {
  const params = { redirects: 0, timeout: '10s', tags: { name: name } };
  const res = method === 'GET'
    ? http.get(BASE_URL + path, params)
    : http.post(BASE_URL + path, body, params);

  let ok = okCodes.indexOf(res.status) !== -1;
  if (ok && res.status === 200) {
    ok = res.body !== null && res.body !== undefined && res.body.length > 0;
  } else if (ok && res.status === 302) {
    ok = !!(res.headers['Location'] || res.headers['location']);
  }
  const dur = res.timings.duration;
  if (!ok || dur > 10000) {
    trends[type].add(ERR_VALUE);
    bad.add(1);
  } else {
    trends[type].add(dur);
    bad.add(0); // để chuỗi số liệu tồn tại cả khi không có lỗi
  }
}

const OK200 = [200];
const OK200_302 = [200, 302];
const OK302 = [302];

// ---------- Thao tác ----------
const OPS = [
  // T1 (390)
  [100, () => send('T1', 'GET', '/', null, 'GET /', OK200)],
  [90, () => send('T1', 'GET', '/owners/find', null, 'GET /owners/find', OK200)],
  [135, () => send('T1', 'GET', '/owners/' + ownerId(), null, 'GET /owners/{id}', OK200)],
  [30, () => {
    const p = pick(PAIRS);
    send('T1', 'GET', '/owners/' + p[0] + '/pets/' + p[1] + '/visits/new', null,
      'GET /owners/{id}/pets/{petId}/visits/new', OK200);
  }],
  [10, () => send('T1', 'GET', '/owners/' + ownerId() + '/pets/new', null,
    'GET /owners/{id}/pets/new', OK200)],
  [10, () => send('T1', 'GET', '/owners/new', null, 'GET /owners/new', OK200)],
  [10, () => send('T1', 'GET', '/vets.html', null, 'GET /vets.html', OK200)],
  [5, () => send('T1', 'GET', '/owners/' + ownerId() + '/edit', null,
    'GET /owners/{id}/edit', OK200)],
  // T2 (80)
  [80, () => {
    const ln = Math.random() < 0.1 ? '' : pick(SURNAMES);
    send('T2', 'GET', '/owners?lastName=' + ln, null, 'GET /owners?lastName', OK200_302);
  }],
  // T3 (55)
  [30, () => {
    const p = pick(PAIRS);
    send('T3', 'POST', '/owners/' + p[0] + '/pets/' + p[1] + '/visits/new',
      { date: visitDate(), description: 'kham dinh ky' },
      'POST /owners/{id}/pets/{petId}/visits/new', OK302);
  }],
  [10, () => {
    send('T3', 'POST', '/owners/' + ownerId() + '/pets/new',
      {
        name: 'p' + __VU + 'x' + __ITER, // duy nhất theo (VU, lần lặp), < 30 ký tự
        birthDate: '2020-01-01',
        type: pick(PET_TYPES),
      },
      'POST /owners/{id}/pets/new', OK302);
  }],
  [10, () => {
    send('T3', 'POST', '/owners/new',
      {
        firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi',
        city: 'Ha Noi', telephone: '0912345678',
      },
      'POST /owners/new', OK302);
  }],
  [5, () => {
    const id = ownerId();
    send('T3', 'POST', '/owners/' + id + '/edit',
      {
        firstName: OWNERS[id][0], lastName: OWNERS[id][1], // giữ nguyên họ tên
        address: '1 Le Loi', city: 'Ha Noi', telephone: '0912345678',
      },
      'POST /owners/{id}/edit', OK302);
  }],
];

const TOTAL_W = OPS.reduce((a, o) => a + o[0], 0); // 525

export default function () {
  let x = Math.random() * TOTAL_W;
  for (let i = 0; i < OPS.length; i++) {
    x -= OPS[i][0];
    if (x < 0) { OPS[i][1](); return; }
  }
  OPS[OPS.length - 1][1]();
}

export function handleSummary(data) {
  const out = {};
  out[OUT] = JSON.stringify(data);
  return out;
}
```