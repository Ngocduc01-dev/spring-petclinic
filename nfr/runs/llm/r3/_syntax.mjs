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
