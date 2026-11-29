import http from 'k6/http';
import { check } from 'k6';
import { Trend, Counter } from 'k6/metrics';

export const BASE = __ENV.BASE_URL || 'http://petclinic:8080';
const DATE = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);

const OWNERS = [
  [1, 'George', 'Franklin', '110 W. Liberty St.', 'Madison', '6085551023'],
  [2, 'Betty', 'Davis', '638 Cardinal Ave.', 'Sun Prairie', '6085551749'],
  [3, 'Eduardo', 'Rodriquez', '2693 Commerce St.', 'McFarland', '6085558763'],
  [4, 'Harold', 'Davis', '563 Friendly St.', 'Windsor', '6085553198'],
  [5, 'Peter', 'McTavish', '2387 S. Fair Way', 'Madison', '6085552765'],
  [6, 'Jean', 'Coleman', '105 N. Lake St.', 'Monona', '6085552654'],
  [7, 'Jeff', 'Black', '1450 Oak Blvd.', 'Monona', '6085555387'],
  [8, 'Maria', 'Escobito', '345 Maple St.', 'Madison', '6085557683'],
  [9, 'David', 'Schroeder', '2749 Blackhawk Trail', 'Madison', '6085559435'],
  [10, 'Carlos', 'Estaban', '2335 Independence La.', 'Waunakee', '6085555487']
];
const PAIRS = [[1, 1], [2, 2], [3, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 8], [7, 9], [8, 10], [9, 11], [10, 12], [10, 13]];
const LASTNAMES = ['Franklin', 'Davis', 'Rodriquez', 'McTavish', 'Coleman', 'Black', 'Escobito', 'Schroeder', 'Estaban'];
const TYPES = ['cat', 'dog', 'lizard', 'snake', 'bird', 'hamster'];

const TASKS = [
  [0.35, ['home', 'find', 'search', 'owner']],
  [0.30, ['home', 'find', 'search', 'owner', 'visitForm', 'visitPost', 'owner']],
  [0.10, ['home', 'find', 'search', 'owner', 'petForm', 'petPost', 'owner']],
  [0.10, ['home', 'find', 'ownerNewForm', 'ownerNewPost', 'owner']],
  [0.10, ['home', 'vets']],
  [0.05, ['home', 'find', 'search', 'owner', 'ownerEditForm', 'ownerEditPost', 'owner']]
];
const W = {};
for (const [p, steps] of TASKS) for (const s of steps) W[s] = (W[s] || 0) + p;
const KINDS = Object.keys(W);
const CUM = [];
let acc = 0;
for (const k of KINDS) { acc += W[k]; CUM.push(acc); }
const pickKind = () => { const r = Math.random() * acc; return KINDS[CUM.findIndex((c) => r < c)]; };
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

export const rt = { T1: new Trend('rt_T1', true), T2: new Trend('rt_T2', true), T3: new Trend('rt_T3', true) };
export const bad = new Counter('bad_requests');

export function buildConstOptions(rate, defaultWarm, defaultDur, preAlloc, maxVUs) {
  const warm = __ENV.WARM || defaultWarm;
  const dur = __ENV.DURATION || defaultDur;
  const warmSec = parseInt(warm, 10);
  const stages = ['measure'];
  const scenarios = {
    warm: { executor: 'constant-arrival-rate', rate: 10, timeUnit: '1s', duration: warm, preAllocatedVUs: 10, maxVUs: 100, tags: { stage: 'warm' } },
    measure: { executor: 'constant-arrival-rate', rate, timeUnit: '1s', duration: dur, startTime: `${warmSec}s`, preAllocatedVUs: preAlloc, maxVUs, tags: { stage: 'measure' } }
  };
  const thresholds = {};
  for (const s of stages) {
    for (const t of ['T1', 'T2', 'T3']) thresholds[`rt_${t}{stage:${s}}`] = ['max>=0'];
    thresholds[`bad_requests{stage:${s}}`] = ['count>=0'];
    thresholds[`http_reqs{stage:${s}}`] = ['count>=0'];
    thresholds[`dropped_iterations{scenario:${s}}`] = ['count>=0'];
  }
  return { scenarios, thresholds, discardResponseBodies: true, summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max', 'count'] };
}

export function runOp1Step() {
  const kind = pickKind();
  const [o, first, last, addr, city, tel] = rnd(OWNERS);
  const [po, pp] = rnd(PAIRS);
  const opt = (name) => ({ redirects: 0, timeout: '10s', tags: { name } });
  let res;
  switch (kind) {
    case 'home': res = ['T1', [200], http.get(`${BASE}/`, opt('/'))]; break;
    case 'find': res = ['T1', [200], http.get(`${BASE}/owners/find`, opt('/owners/find'))]; break;
    case 'search': {
      const ln = Math.random() < 0.1 ? '' : rnd(LASTNAMES);
      res = ['T2', [200, 302], http.get(`${BASE}/owners?lastName=${ln}`, opt('/owners?lastName='))];
      break;
    }
    case 'owner': res = ['T1', [200], http.get(`${BASE}/owners/${o}`, opt('/owners/{id}'))]; break;
    case 'vets': res = ['T1', [200], http.get(`${BASE}/vets.html`, opt('/vets.html'))]; break;
    case 'visitForm': res = ['T1', [200], http.get(`${BASE}/owners/${po}/pets/${pp}/visits/new`, opt('visit_form'))]; break;
    case 'visitPost': res = ['T3', [302], http.post(`${BASE}/owners/${po}/pets/${pp}/visits/new`, { date: DATE, description: 'kham dinh ky' }, opt('visit_submit'))]; break;
    case 'petForm': res = ['T1', [200], http.get(`${BASE}/owners/${o}/pets/new`, opt('pet_form'))]; break;
    case 'petPost': res = ['T3', [302], http.post(`${BASE}/owners/${o}/pets/new`, { name: `P${__VU}x${__ITER}x${Math.floor(Math.random() * 1e6)}`, birthDate: '2020-01-01', type: rnd(TYPES) }, opt('pet_submit'))]; break;
    case 'ownerNewForm': res = ['T1', [200], http.get(`${BASE}/owners/new`, opt('/owners/new'))]; break;
    case 'ownerNewPost': res = ['T3', [302], http.post(`${BASE}/owners/new`, { firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi', city: 'Ha Noi', telephone: '0912345678' }, opt('owner_submit'))]; break;
    case 'ownerEditForm': res = ['T1', [200], http.get(`${BASE}/owners/${o}/edit`, opt('owner_edit_form'))]; break;
    case 'ownerEditPost': res = ['T3', [302], http.post(`${BASE}/owners/${o}/edit`, { firstName: first, lastName: last, address: addr, city, telephone: tel }, opt('owner_edit_submit'))]; break;
  }
  const [type, ok, r] = res;
  const good = ok.includes(r.status);
  check(r, { 'status_ok': () => good });
  if (!good) bad.add(1, { type });
  rt[type].add(good ? r.timings.duration : 10001, { type });
}
