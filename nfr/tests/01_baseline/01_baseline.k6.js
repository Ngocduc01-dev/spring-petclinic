// Bài 1: Đo nền 1 người dùng (constant-vus: 1, warmup 60s + measure 120s)
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://petclinic:8080';
const WARM = __ENV.WARM || '60s';
const DUR = __ENV.DURATION || '120s';
const VISIT_DATE = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);
const GETS = ['/', '/owners/find', '/owners?lastName=', '/owners?lastName=Davis', '/owners/1', '/owners/6', '/vets.html', '/vets'];
const PAIRS = [[1, 1], [2, 2], [3, 3], [4, 5], [5, 6], [6, 7], [7, 9], [8, 10], [9, 11], [10, 12]];

export const options = {
  scenarios: {
    warm: { executor: 'constant-vus', vus: 1, duration: WARM, tags: { stage: 'warm' } },
    measure: { executor: 'constant-vus', vus: 1, duration: DUR, startTime: WARM, tags: { stage: 'measure' } }
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
  thresholds: {
    'http_req_duration{scenario:measure}': ['p(95)<800'],
    'checks{scenario:measure}': ['rate>0.99']
  }
};

export default function () {
  for (const u of GETS) {
    check(http.get(BASE + u, { tags: { name: u }, timeout: '10s' }), { 'status_ok': (r) => r.status === 200 });
  }
  const p = PAIRS[__ITER % PAIRS.length];
  const url = `${BASE}/owners/${p[0]}/pets/${p[1]}/visits/new`;
  check(http.get(url, { tags: { name: 'visit_form' }, timeout: '10s' }), { 'status_ok': (r) => r.status === 200 });
  const r = http.post(url, { date: VISIT_DATE, description: 'kham dinh ky' }, { tags: { name: 'visit_submit' }, redirects: 0, timeout: '10s' });
  check(r, { 'status_ok': (x) => x.status === 302 });
  sleep(1);
}

export function handleSummary(data) {
  return { [__ENV.OUT || '/runs/demo/k6_01_baseline.json']: JSON.stringify(data, null, 1) };
}
