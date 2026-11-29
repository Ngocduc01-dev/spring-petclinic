// Phase 3, bước 4 – số đo cho tiêu chí chọn kịch bản (chạy qua tools/ops.mjs, không chạy tay).
// 1 người dùng ảo, nghỉ cfg.pause giây sau mỗi request được đo (tránh bị hãm CPU), để đo thời gian xử lý của riêng từng thao tác:
//   (a) chi phí: mỗi thao tác REPS lần sau khi làm nóng;
//   (b) dữ liệu phình ra: thêm dần lịch khám cho 1 thú, ở mỗi mức đo lại các trang có nạp lịch khám + 1 trang đối chứng.
import http from 'k6/http';
import { check, sleep } from 'k6';

const cfg = JSON.parse(open('/runs/ops/ops.json'));
const BASE = __ENV.BASE_URL || 'http://petclinic:8080';
const OUT = __ENV.OUT || '/runs/ops/summary.json';
// ngày lịch khám phải sau hôm nay (VisitController) -> hôm nay + 7 ngày
const DATE = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);
let n = 0;
const fill = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, String(v).replace('{n}', String(++n)).replace('{date}', DATE)]));
const send = (op, tags) => (op.method === 'POST'
  ? http.post(BASE + op.url, fill(op.form), { tags, redirects: 0, timeout: '10s' })
  : http.get(BASE + op.url, { tags, redirects: 0, timeout: '10s' }));

const thresholds = {};
for (const op of cfg.ops) { thresholds[`http_req_duration{phase:cost,name:${op.name}}`] = ['max>=0']; thresholds[`checks{name:${op.name}}`] = ['rate>=0']; }
for (const L of cfg.growth.levels) for (const u of cfg.growth.probe) thresholds[`http_req_duration{phase:growth,level:${L},name:${u}}`] = ['max>=0'];
thresholds['checks{phase:grow}'] = ['rate>=0'];
export const options = { scenarios: { s: { executor: 'per-vu-iterations', vus: 1, iterations: 1, maxDuration: '30m' } },
  thresholds, discardResponseBodies: true, summaryTrendStats: ['avg', 'med', 'p(95)', 'max', 'count'] };

const measure = (op) => {
  for (let k = 0; k < cfg.reps; k++) {
    const r = send(op, { phase: 'cost', name: op.name });
    check(r, { [`status ${op.expect}`]: (x) => x.status === op.expect }, { name: op.name });
    sleep(cfg.pause); // nghỉ để container không bị hãm CPU (gửi liên tiếp thì 1 người dùng đã dùng hết 1 vCPU)
  }
};
export default function () {
  // làm nóng JVM bằng thời gian (như đo nền), chỉ dùng GET để chưa thêm dữ liệu
  const gets = cfg.ops.filter((o) => o.method === 'GET'), posts = cfg.ops.filter((o) => o.method === 'POST');
  for (const t0 = Date.now(); Date.now() - t0 < cfg.warmSec * 1000;) for (const op of gets) send(op, { phase: 'warm' });
  gets.forEach(measure); // đo GET trước khi có dữ liệu thêm vào
  for (let k = 0; k < cfg.warmPost; k++) for (const op of posts) send(op, { phase: 'warm' });
  posts.forEach(measure);
  let added = 0;
  for (const L of cfg.growth.levels) {
    for (; added < L; added++) check(send(cfg.growth.post, { phase: 'grow' }), { 'status 302': (x) => x.status === 302 }, { phase: 'grow' });
    for (let k = 0; k < cfg.growth.samples; k++) for (const u of cfg.growth.probe) { send({ method: 'GET', url: u }, { phase: 'growth', level: String(L), name: u }); sleep(cfg.pause); }
  }
}

export function handleSummary(data) {
  return { [OUT]: JSON.stringify(data, null, 1) };
}
