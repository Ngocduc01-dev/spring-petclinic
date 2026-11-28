// Kịch bản đo theo spec/NFR-PERF.md (v1.3): hồ sơ vận hành OP-1, mô hình tải mở.
// Bản tham chiếu do nhóm viết tay từ spec (Phase 5). Ở Phase 4 LLM viết kịch bản riêng, đem so với bản này.
//   MODE=const RATE=20  DURATION=300s   -> kiểm thử chuẩn (20) / NFR-PERF-01 (55, 110)
//   MODE=step  RATES=60,70,...,240 STAGE=60s -> NFR-PERF-02
// Mỗi lần lặp gửi đúng 1 yêu cầu, chọn theo tỉ lệ của OP-1. Yêu cầu lỗi được ghi vào rt_* là 10 001 ms
// (spec mục 1: khi tính phân vị, yêu cầu lỗi tính như > 10 000 ms).
import http from 'k6/http';
import { check } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://petclinic:8080';
const OUT = __ENV.OUT || '/runs/op1/summary.json';
const MODE = __ENV.MODE || 'const';
const WARM = __ENV.WARM || '60s';
const DATE = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10); // ngày khám phải sau hôm nay

// dữ liệu mẫu db/h2/data.sql (Phase 3, context.json)
const OWNERS = [
  [1, 'George', 'Franklin', '110 W. Liberty St.', 'Madison', '6085551023'], [2, 'Betty', 'Davis', '638 Cardinal Ave.', 'Sun Prairie', '6085551749'],
  [3, 'Eduardo', 'Rodriquez', '2693 Commerce St.', 'McFarland', '6085558763'], [4, 'Harold', 'Davis', '563 Friendly St.', 'Windsor', '6085553198'],
  [5, 'Peter', 'McTavish', '2387 S. Fair Way', 'Madison', '6085552765'], [6, 'Jean', 'Coleman', '105 N. Lake St.', 'Monona', '6085552654'],
  [7, 'Jeff', 'Black', '1450 Oak Blvd.', 'Monona', '6085555387'], [8, 'Maria', 'Escobito', '345 Maple St.', 'Madison', '6085557683'],
  [9, 'David', 'Schroeder', '2749 Blackhawk Trail', 'Madison', '6085559435'], [10, 'Carlos', 'Estaban', '2335 Independence La.', 'Waunakee', '6085555487'],
];
const PAIRS = [[1, 1], [2, 2], [3, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 8], [7, 9], [8, 10], [9, 11], [10, 12], [10, 13]];
const LASTNAMES = ['Franklin', 'Davis', 'Rodriquez', 'McTavish', 'Coleman', 'Black', 'Escobito', 'Schroeder', 'Estaban'];
const TYPES = ['cat', 'dog', 'lizard', 'snake', 'bird', 'hamster'];

// OP-1 (spec mục 2): nhiệm vụ, tỉ lệ, các bước
const TASKS = [
  [0.35, ['home', 'find', 'search', 'owner']],
  [0.30, ['home', 'find', 'search', 'owner', 'visitForm', 'visitPost', 'owner']],
  [0.10, ['home', 'find', 'search', 'owner', 'petForm', 'petPost', 'owner']],
  [0.10, ['home', 'find', 'ownerNewForm', 'ownerNewPost', 'owner']],
  [0.10, ['home', 'vets']],
  [0.05, ['home', 'find', 'search', 'owner', 'ownerEditForm', 'ownerEditPost', 'owner']],
];
const W = {};
for (const [p, steps] of TASKS) for (const s of steps) W[s] = (W[s] || 0) + p;
const KINDS = Object.keys(W);
const CUM = [];
let acc = 0;
for (const k of KINDS) { acc += W[k]; CUM.push(acc); }
const pickKind = () => { const r = Math.random() * acc; return KINDS[CUM.findIndex((c) => r < c)]; };
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

const rt = { T1: new Trend('rt_T1', true), T2: new Trend('rt_T2', true), T3: new Trend('rt_T3', true) };
const bad = new Counter('bad_requests');

const scenarios = { warm: { executor: 'constant-arrival-rate', rate: 10, timeUnit: '1s', duration: WARM,
  preAllocatedVUs: 10, maxVUs: 100, tags: { stage: 'warm' } } };
const warmSec = parseInt(WARM, 10);
const thresholds = {};
const stages = [];
if (MODE === 'step') {
  const rates = (__ENV.RATES || '60,70,80,90,100,110,120,130,140,150,160,170,180,190,200,210,220,230,240').split(',').map(Number);
  const st = parseInt(__ENV.STAGE || '60', 10);
  rates.forEach((r, i) => { const name = `r${r}`; stages.push(name);
    scenarios[name] = { executor: 'constant-arrival-rate', rate: r, timeUnit: '1s', duration: `${st}s`, startTime: `${warmSec + i * st}s`,
      preAllocatedVUs: Math.min(r, 200), maxVUs: 400, tags: { stage: name } }; });
} else {
  const r = Number(__ENV.RATE || 20);
  stages.push('measure');
  scenarios.measure = { executor: 'constant-arrival-rate', rate: r, timeUnit: '1s', duration: __ENV.DURATION || '300s', startTime: `${warmSec}s`,
    preAllocatedVUs: Math.min(Math.max(r, 20), 200), maxVUs: 400, tags: { stage: 'measure' } };
}
for (const s of stages) {
  for (const t of ['T1', 'T2', 'T3']) thresholds[`rt_${t}{stage:${s}}`] = ['max>=0'];
  thresholds[`bad_requests{stage:${s}}`] = ['count>=0'];
  thresholds[`http_reqs{stage:${s}}`] = ['count>=0'];
  thresholds[`dropped_iterations{scenario:${s}}`] = ['count>=0'];
}
export const options = { scenarios, thresholds, discardResponseBodies: true,
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max', 'count'] };

function req(kind) {
  const [o, first, last, addr, city, tel] = rnd(OWNERS);
  const [po, pp] = rnd(PAIRS);
  const opt = (name) => ({ redirects: 0, timeout: '10s', tags: { name } });
  switch (kind) {
    case 'home': return ['T1', [200], http.get(`${BASE}/`, opt('/'))];
    case 'find': return ['T1', [200], http.get(`${BASE}/owners/find`, opt('/owners/find'))];
    case 'search': { const ln = Math.random() < 0.1 ? '' : rnd(LASTNAMES);
      return ['T2', [200, 302], http.get(`${BASE}/owners?lastName=${ln}`, opt('/owners?lastName='))]; }
    case 'owner': return ['T1', [200], http.get(`${BASE}/owners/${o}`, opt('/owners/{id}'))];
    case 'vets': return ['T1', [200], http.get(`${BASE}/vets.html`, opt('/vets.html'))];
    case 'visitForm': return ['T1', [200], http.get(`${BASE}/owners/${po}/pets/${pp}/visits/new`, opt('visit_form'))];
    case 'visitPost': return ['T3', [302], http.post(`${BASE}/owners/${po}/pets/${pp}/visits/new`, { date: DATE, description: 'kham dinh ky' }, opt('visit_submit'))];
    case 'petForm': return ['T1', [200], http.get(`${BASE}/owners/${o}/pets/new`, opt('pet_form'))];
    case 'petPost': return ['T3', [302], http.post(`${BASE}/owners/${o}/pets/new`,
      { name: `P${__VU}x${__ITER}x${Math.floor(Math.random() * 1e6)}`, birthDate: '2020-01-01', type: rnd(TYPES) }, opt('pet_submit'))];
    case 'ownerNewForm': return ['T1', [200], http.get(`${BASE}/owners/new`, opt('/owners/new'))];
    case 'ownerNewPost': return ['T3', [302], http.post(`${BASE}/owners/new`,
      { firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi', city: 'Ha Noi', telephone: '0912345678' }, opt('owner_submit'))];
    case 'ownerEditForm': return ['T1', [200], http.get(`${BASE}/owners/${o}/edit`, opt('owner_edit_form'))];
    case 'ownerEditPost': return ['T3', [302], http.post(`${BASE}/owners/${o}/edit`,
      { firstName: first, lastName: last, address: addr, city, telephone: tel }, opt('owner_edit_submit'))]; // gửi lại đúng dữ liệu cũ
    default: throw new Error(kind);
  }
}

export default function () {
  const [type, ok, r] = req(pickKind());
  const good = ok.includes(r.status);
  check(r, { 'đúng mã': () => good });
  if (!good) bad.add(1, { type });
  rt[type].add(good ? r.timings.duration : 10001, { type });
}

export function handleSummary(data) {
  return { [OUT]: JSON.stringify(data, null, 1) };
}
