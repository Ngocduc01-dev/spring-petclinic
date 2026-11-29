// FILE: load_test.js
import http from 'k6/http';
import { Trend, Counter } from 'k6/metrics';

// ---------- Cấu hình từ biến môi trường ----------
const BASE = __ENV.BASE_URL || 'http://petclinic:8080';
const OUT = __ENV.OUT || 'result.json';
const MODE = (__ENV.MODE || 'const').toLowerCase();
const WARM = __ENV.WARM || '60s';
const DURATION = __ENV.DURATION || '300s';
const STAGE = __ENV.STAGE || '60';
const FAIL_P95_MS = 800; // Fail của NFR-PERF-01

function secs(v) {
  const m = /^(\d+(?:\.\d+)?)(ms|s|m|h)?$/.exec(String(v).trim());
  if (!m) throw new Error('Thời lượng không hợp lệ: ' + v);
  const n = parseFloat(m[1]);
  const u = m[2] || 's';
  if (u === 'ms') return n / 1000;
  if (u === 'm') return n * 60;
  if (u === 'h') return n * 3600;
  return n;
}

function defaultRates() {
  const a = [];
  for (let r = 60; r <= 240; r += 10) a.push(r);
  return a;
}

const warmSec = Math.ceil(secs(WARM));

// maxVUs đủ lớn: ở bão hòa mỗi yêu cầu có thể treo tới 10 s => cần ~ tốc độ x 10 VU
// để không bị dropped_iterations (làm tải thực thấp hơn tải đặt).
function arrival(rate, durSec, startSec, stage) {
  return {
    executor: 'constant-arrival-rate',
    rate: rate,
    timeUnit: '1s',
    duration: Math.ceil(durSec) + 's',
    startTime: startSec + 's',
    preAllocatedVUs: Math.max(20, Math.ceil(rate)),
    maxVUs: Math.ceil(rate * 10) + 50,
    tags: { stage: stage },
  };
}

const scenarios = {};
const stages = ['warm'];
scenarios.warm = arrival(10, warmSec, 0, 'warm');

if (MODE === 'step') {
  const rates = (__ENV.RATES ? __ENV.RATES.split(',') : defaultRates())
    .map((x) => parseInt(String(x).trim(), 10))
    .filter((x) => x > 0);
  const stageSec = Math.ceil(secs(STAGE));
  rates.forEach((r, i) => {
    const name = 'r' + r;
    stages.push(name);
    scenarios[name] = arrival(r, stageSec, warmSec + i * stageSec, name);
  });
} else {
  const rate = parseFloat(__ENV.RATE || '20');
  stages.push('measure');
  scenarios.measure = arrival(rate, secs(DURATION), warmSec, 'measure');
}

const thresholds = {};
stages.forEach((s) => {
  ['rt_T1', 'rt_T2', 'rt_T3'].forEach((m) => {
    thresholds[m + '{stage:' + s + '}'] =
      s === 'measure' ? ['p(95)<' + FAIL_P95_MS] : [];
  });
  thresholds['bad_requests{stage:' + s + '}'] = [];
  thresholds['http_reqs{stage:' + s + '}'] = [];
});

export const options = {
  scenarios: scenarios,
  thresholds: thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
};

// ---------- Metric ----------
const rtT = {
  T1: new Trend('rt_T1', true),
  T2: new Trend('rt_T2', true),
  T3: new Trend('rt_T3', true),
};
const badReq = new Counter('bad_requests');
const BAD_VALUE = 10001;

// ---------- Dữ liệu (mục 3.3) ----------
const SURNAMES = ['Franklin', 'Davis', 'Rodriquez', 'McTavish', 'Coleman',
  'Black', 'Escobito', 'Schroeder', 'Estaban'];
const OWNER_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const PAIRS = [[1, 1], [2, 2], [3, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 8],
  [7, 9], [8, 10], [9, 11], [10, 12], [10, 13]];

function pick(a) {
  return a[Math.floor(Math.random() * a.length)];
}

function visitDate() {
  // hôm nay (UTC) + 7 ngày, tính ở thời điểm gửi
  return new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
}

// ---------- Gửi 1 yêu cầu và ghi nhận ----------
function run(type, method, path, name, okCodes, body) {
  const params = { redirects: 0, timeout: '10s', tags: { name: name } };
  const res = method === 'GET'
    ? http.get(BASE + path, params)
    : http.post(BASE + path, body, params); // object => form-urlencoded

  let bad = res.error_code !== 0 || res.status === 0 ||
    okCodes.indexOf(res.status) < 0 || res.timings.duration > 10000;
  // 200 mà thân rỗng là lỗi; 302 thì thân rỗng là bình thường
  if (!bad && res.status === 200 && (!res.body || res.body.length === 0)) bad = true;

  if (bad) {
    badReq.add(1);
    rtT[type].add(BAD_VALUE);
  } else {
    rtT[type].add(res.timings.duration);
  }
}

// ---------- Các thao tác OP-1 ----------
const OPS = [
  // [trọng số trên 525, hàm]
  [100, () => run('T1', 'GET', '/', 'GET /', [200])],
  [90, () => run('T1', 'GET', '/owners/find', 'GET /owners/find', [200])],
  [80, () => {
    const ln = Math.random() < 0.1 ? '' : pick(SURNAMES);
    run('T2', 'GET', '/owners?lastName=' + ln, 'GET /owners?lastName', [200, 302]);
  }],
  [135, () => run('T1', 'GET', '/owners/' + pick(OWNER_IDS), 'GET /owners/{id}', [200])],
  [30, () => {
    const p = pick(PAIRS);
    run('T1', 'GET', '/owners/' + p[0] + '/pets/' + p[1] + '/visits/new',
      'GET /owners/{id}/pets/{petId}/visits/new', [200]);
  }],
  [30, () => {
    const p = pick(PAIRS);
    run('T3', 'POST', '/owners/' + p[0] + '/pets/' + p[1] + '/visits/new',
      'POST /owners/{id}/pets/{petId}/visits/new', [302],
      { date: visitDate(), description: 'kham dinh ky' });
  }],
  [10, () => run('T1', 'GET', '/owners/' + pick(OWNER_IDS) + '/pets/new',
    'GET /owners/{id}/pets/new', [200])],
  [10, () => run('T3', 'POST', '/owners/' + pick(OWNER_IDS) + '/pets/new',
    'POST /owners/{id}/pets/new', [302],
    { name: 'p' + __VU + '_' + __ITER, birthDate: '2020-01-01', type: 'cat' })],
  [10, () => run('T1', 'GET', '/owners/new', 'GET /owners/new', [200])],
  [10, () => run('T3', 'POST', '/owners/new', 'POST /owners/new', [302], {
    firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi',
    city: 'Ha Noi', telephone: '0912345678',
  })],
  [10, () => run('T1', 'GET', '/vets.html', 'GET /vets.html', [200])],
  [5, () => run('T1', 'GET', '/owners/' + pick(OWNER_IDS) + '/edit',
    'GET /owners/{id}/edit', [200])],
  [5, () => run('T3', 'POST', '/owners/1/edit', 'POST /owners/{id}/edit', [302], {
    // đúng dữ liệu gốc của chủ nuôi 1, không đổi họ
    firstName: 'George', lastName: 'Franklin', address: '110 W. Liberty St.',
    city: 'Madison', telephone: '6085551023',
  })],
];

const TOTAL_W = OPS.reduce((s, o) => s + o[0], 0); // 525

export default function () {
  let x = Math.random() * TOTAL_W;
  for (let i = 0; i < OPS.length; i++) {
    x -= OPS[i][0];
    if (x < 0) {
      OPS[i][1]();
      return;
    }
  }
  OPS[0][1]();
}

export function handleSummary(data) {
  const o = {};
  o[OUT] = JSON.stringify(data, null, 2);
  return o;
}
