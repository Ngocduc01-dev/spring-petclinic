// Đo nền chung (tab "Phase 2 (tổng hợp)", mục 11): 1 người dùng ảo,
// làm nóng 60 s (phase:warmup) rồi đo 120 s (phase:measure). Mỗi vòng: 8 trang GET + luồng thêm lịch khám, nghỉ 1 s.
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://petclinic:8080';
// Ngày lịch khám phải SAU ngày hiện tại của ứng dụng (VisitController), nên lấy hôm nay + 7 ngày (tránh lệch múi giờ).
const VISIT_DATE = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);
const OUT = __ENV.OUT || '/runs/baseline/summary.json';
const GETS = ['/', '/owners/find', '/owners?lastName=', '/owners?lastName=Davis',
  '/owners/1', '/owners/6', '/vets.html', '/vets'];
// cặp chủ nuôi – thú cưng có sẵn trong data.sql
const PAIRS = [[1, 1], [2, 2], [3, 3], [4, 5], [5, 6], [6, 7], [7, 9], [8, 10], [9, 11], [10, 12]];
const NAMES = [...GETS, 'visit_form', 'visit_submit'];

export const options = {
  scenarios: {
    warmup: { executor: 'constant-vus', vus: 1, duration: '60s', tags: { phase: 'warmup' } },
    measure: { executor: 'constant-vus', vus: 1, duration: '120s', startTime: '60s', tags: { phase: 'measure' } },
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
  // threshold luôn đúng, chỉ để k6 xuất số liệu riêng cho pha đo và từng trang
  thresholds: Object.assign(
    { 'http_req_duration{phase:measure}': ['max>=0'], 'http_req_failed{phase:measure}': ['rate>=0'],
      'http_reqs{phase:measure}': ['count>=0'], 'checks{phase:measure}': ['rate>=0'] },
    Object.fromEntries(NAMES.map((n) => [`http_req_duration{phase:measure,name:${n}}`, ['max>=0']])),
  ),
};

export default function () {
  for (const u of GETS) {
    check(http.get(BASE + u, { tags: { name: u }, timeout: '10s' }), { 'status 200': (r) => r.status === 200 });
  }
  const p = PAIRS[__ITER % PAIRS.length];
  const url = `${BASE}/owners/${p[0]}/pets/${p[1]}/visits/new`;
  check(http.get(url, { tags: { name: 'visit_form' }, timeout: '10s' }), { 'status 200': (r) => r.status === 200 });
  const r = http.post(url, { date: VISIT_DATE, description: 'khám định kỳ' },
    { tags: { name: 'visit_submit' }, redirects: 0, timeout: '10s' });
  check(r, { 'status 302': (x) => x.status === 302 });
  sleep(1);
}

export function handleSummary(data) {
  return { [OUT]: JSON.stringify(data, null, 1) };
}
