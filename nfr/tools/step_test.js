// Đo bậc thang sơ bộ (tab "Phase 2 (tổng hợp)", việc 4): kiểm chứng ước lượng năng lực 60–90 yêu cầu/giây.
// Mô hình tải mở: mỗi bậc gửi đúng R yêu cầu/giây trong 90 s (constant-arrival-rate), mỗi yêu cầu chọn ngẫu nhiên
// 1 trong 10 thao tác của kịch bản đo nền (8 trang GET, form lịch khám, gửi lịch khám).
// Đây KHÔNG phải phép đo của yêu cầu chính (Phase 5) – chỉ để biết điểm bão hòa làm ngữ cảnh cho LLM.
import http from 'k6/http';
import { check } from 'k6';

const BASE = __ENV.BASE_URL || 'http://petclinic:8080';
// Ngày lịch khám phải SAU ngày hiện tại của ứng dụng (VisitController), nên lấy hôm nay + 7 ngày (tránh lệch múi giờ).
const VISIT_DATE = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);
const OUT = __ENV.OUT || '/runs/step/summary.json';
const RATES = (__ENV.RATES || '10,20,40,60,80,100,120').split(',').map(Number);
const STAGE = __ENV.STAGE || '90s';
const GETS = ['/', '/owners/find', '/owners?lastName=', '/owners?lastName=Davis',
  '/owners/1', '/owners/6', '/vets.html', '/vets'];
const PAIRS = [[1, 1], [2, 2], [3, 3], [4, 5], [5, 6], [6, 7], [7, 9], [8, 10], [9, 11], [10, 12]];

const sec = (s) => parseInt(s, 10);
const scenarios = {
  warmup: { executor: 'constant-arrival-rate', rate: 10, timeUnit: '1s', duration: '60s',
    preAllocatedVUs: 10, maxVUs: 50, tags: { stage: 'warmup' } },
};
RATES.forEach((r, i) => {
  scenarios[`r${r}`] = { executor: 'constant-arrival-rate', rate: r, timeUnit: '1s', duration: STAGE,
    startTime: `${60 + i * sec(STAGE)}s`, preAllocatedVUs: Math.min(Math.max(10, r), 100), maxVUs: 300, tags: { stage: `r${r}` } };
});
const thresholds = {};
for (const r of RATES) {
  thresholds[`http_req_duration{stage:r${r}}`] = ['max>=0'];
  thresholds[`http_req_failed{stage:r${r}}`] = ['rate>=0'];
  thresholds[`http_reqs{stage:r${r}}`] = ['count>=0'];
  thresholds[`dropped_iterations{scenario:r${r}}`] = ['count>=0'];
}
export const options = { scenarios, thresholds, discardResponseBodies: true,
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'] };

export default function () {
  const k = Math.floor(Math.random() * 10);
  if (k < 8) {
    check(http.get(BASE + GETS[k], { tags: { name: GETS[k] }, timeout: '10s' }), { 'status 200': (r) => r.status === 200 });
    return;
  }
  const p = PAIRS[Math.floor(Math.random() * PAIRS.length)];
  const url = `${BASE}/owners/${p[0]}/pets/${p[1]}/visits/new`;
  if (k === 8) {
    check(http.get(url, { tags: { name: 'visit_form' }, timeout: '10s' }), { 'status 200': (r) => r.status === 200 });
  } else {
    const r = http.post(url, { date: VISIT_DATE, description: 'khám định kỳ' },
      { tags: { name: 'visit_submit' }, redirects: 0, timeout: '10s' });
    check(r, { 'status 302': (x) => x.status === 302 });
  }
}

export function handleSummary(data) {
  return { [OUT]: JSON.stringify(data, null, 1) };
}
