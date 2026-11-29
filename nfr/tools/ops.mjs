#!/usr/bin/env node
// Phase 3, bước 4 – đo chi phí từng thao tác và ảnh hưởng của dữ liệu phình ra.
//   node tools/context.mjs     (trước, để có context/context.json)
//   node tools/ops.mjs         -> runs/ops/ops.json (danh sách thao tác), summary.json (k6), result.json, result.md
// Danh sách thao tác, id hợp lệ và dữ liệu form đều lấy từ context.json (công cụ đã đọc mã + gửi thử), không viết tay.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'runs', 'ops');
const sh = (c) => spawnSync(c, { shell: true, cwd: ROOT, encoding: 'utf8', stdio: 'inherit', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
const ctx = JSON.parse(readFileSync(join(ROOT, 'context', 'context.json'), 'utf8'));
const { endpoints: eps, data, probe } = ctx;
if (!probe) throw new Error('context.json chưa có kết quả gửi thử – chạy node tools/context.mjs (không --no-probe)');

const pair = data.pairs[0];
const sample = (p) => p.replace('{ownerId}', pair[0]).replace('{petId}', pair[1]);
const multi = Object.entries(data.byLastName).find(([, v]) => v.length > 1)[0];
const single = Object.entries(data.byLastName).find(([, v]) => v.length === 1)[0];
const ops = [];
for (const e of eps.filter((x) => !x.excluded)) {
  const url = sample(e.paths[0]);
  if (e.method === 'GET') {
    const urls = e.paths[0] === '/owners' ? ['/owners?lastName=', `/owners?lastName=${multi}`, `/owners?lastName=${single}`] : [url];
    for (const u of urls) {
      const c = probe.cases.find((x) => x.method === 'GET' && x.path === u) || probe.cases.find((x) => x.method === 'GET' && x.path === url);
      ops.push({ name: `GET ${u}`, handler: e.handler, method: 'GET', url: u, expect: c ? c.status : 200 });
    }
  } else {
    const c = probe.cases.find((x) => x.method === 'POST' && x.path === url && /hợp lệ|ngày = mai/.test(x.note));
    if (!c) { console.warn(`bỏ qua ${e.method} ${url}: không có dữ liệu form hợp lệ trong kết quả gửi thử`); continue; }
    const form = { ...c.form };
    if (form.date) form.date = '{date}';
    if (e.form === 'Pet' && e.paths[0].endsWith('/new')) form.name = 'Pet{n}'; // tên thú không được trùng
    ops.push({ name: `POST ${url}`, handler: e.handler, method: 'POST', url, form, expect: 302 });
  }
}
// dữ liệu phình ra: thêm lịch khám cho thú đang có nhiều lịch khám nhất
const pet = [...data.pets].sort((a, b) => b.visits - a.visits)[0];
const other = data.owners.find((o) => o.id !== pet.ownerId && o.id !== pair[0]);
const owner = data.owners.find((o) => o.id === pet.ownerId);
const growth = {
  pet: pet.id, owner: pet.ownerId,
  post: { method: 'POST', url: `/owners/${pet.ownerId}/pets/${pet.id}/visits/new`, form: { date: '{date}', description: 'kham dinh ky' } },
  probe: [`/owners/${pet.ownerId}`, `/owners/${pet.ownerId}/pets/${pet.id}/visits/new`, `/owners?lastName=${owner.lastName}`, `/owners/${other.id}`],
  control: `/owners/${other.id}`,
  levels: [0, 250, 500, 1000, 2000], samples: 40,
};
const cfg = { warmSec: 60, warmPost: 20, reps: 50, pause: 0.05, ops, growth };
mkdirSync(DIR, { recursive: true });
writeFileSync(join(DIR, 'ops.json'), JSON.stringify(cfg, null, 1));
console.log(`${ops.length} thao tác, mỗi thao tác ${cfg.reps} lần; dữ liệu phình: ${growth.levels.join('/')} lịch khám cho thú ${pet.id}`);

// bộ đếm hãm CPU của cgroup (container bị giới hạn 1 vCPU): chu kỳ 100 ms, dùng hết hạn mức thì bị dừng tới hết chu kỳ
const cpuStat = () => Object.fromEntries(spawnSync('docker exec petclinic cat /sys/fs/cgroup/cpu.stat', { shell: true, encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } })
  .stdout.trim().split('\n').map((l) => l.split(' ')).map(([k, x]) => [k, +x]));
// --no-run: chỉ tổng hợp lại từ summary.json đã có
const RUN = !process.argv.includes('--no-run');
let thr = RUN ? null : JSON.parse(readFileSync(join(DIR, 'result.json'), 'utf8')).throttle;
if (RUN) {
  if (sh('docker compose up -d --force-recreate --wait petclinic').status) process.exit(1);
  const st0 = cpuStat();
  sh('docker compose run --rm -e OUT=/runs/ops/summary.json k6 run -q /scripts/ops.js');
  const st1 = cpuStat();
  thr = { periods: st1.nr_periods - st0.nr_periods, throttled: st1.nr_throttled - st0.nr_throttled, sec: (st1.throttled_usec - st0.throttled_usec) / 1e6 };
  console.log('Khởi động lại PetClinic (bỏ dữ liệu vừa thêm) ...');
  sh('docker compose up -d --force-recreate --wait petclinic');
}

// ---- tổng hợp
const m = JSON.parse(readFileSync(join(DIR, 'summary.json'), 'utf8')).metrics;
const v = (k) => m[k]?.values;
const f2 = (x) => (x == null ? '–' : x.toFixed(2).replace('.', ','));
const cost = ops.map((o) => ({ name: o.name, handler: o.handler, expect: o.expect, ...v(`http_req_duration{phase:cost,name:${o.name}}`),
  ok: v(`checks{name:${o.name}}`)?.rate }));
const grow = growth.levels.map((L) => ({ level: L, ...Object.fromEntries(growth.probe.map((u) => [u, v(`http_req_duration{phase:growth,level:${L},name:${u}}`)])) }));
const byHandler = {};
for (const c of cost) if (!byHandler[c.handler]) byHandler[c.handler] = { med: c.med, p95: c['p(95)'], name: c.name };
writeFileSync(join(DIR, 'result.json'), JSON.stringify({ cost: byHandler, ops: cost, throttle: thr, growth: { ...growth, rows: grow, postOk: v('checks{phase:grow}')?.rate } }, null, 1));

let md = `# Số đo cho tiêu chí chọn kịch bản\n\n1 người dùng ảo, ứng dụng vừa khởi động lại; làm nóng ${cfg.warmSec} s bằng các trang GET (đo GET trước), rồi ${cfg.warmPost} lần mỗi thao tác POST (đo POST sau).\n\n`;
md += `Sau mỗi request được đo, người dùng ảo nghỉ ${cfg.pause * 1000} ms. Lý do: gửi liên tiếp không nghỉ thì 1 người dùng ảo đã dùng hết hạn mức 1 vCPU và container bị hãm CPU (kiểm riêng: GET /owners/1 liên tiếp 30 s → 194 request/s, hãm 258/317 chu kỳ 100 ms, p99 52 ms; nghỉ 50 ms → không bị hãm, p95 4,3 ms), khi đó p95 phản ánh việc bị hãm chứ không phải chi phí thao tác. Cả lần đo này (gồm làm nóng và thêm dữ liệu, 2 phần gửi liên tiếp): hãm ${thr.throttled}/${thr.periods} chu kỳ, tổng ${thr.sec.toFixed(1).replace(".", ",")} s.

`;
md += `## Chi phí từng thao tác (${cfg.reps} lần mỗi thao tác, xếp từ tốn nhất theo p50)\n\n| Thao tác | Mã mong đợi | Đúng mã | p50 (ms) | p95 (ms) | Max (ms) |\n|---|---|---|---|---|---|\n`;
for (const c of [...cost].sort((a, b) => b.med - a.med)) md += `| ${c.name} | ${c.expect} | ${(c.ok * 100).toFixed(0)} % | ${f2(c.med)} | ${f2(c['p(95)'])} | ${f2(c.max)} |\n`;
md += `\n## Dữ liệu phình ra: thêm lịch khám cho thú ${pet.id} (chủ ${pet.ownerId}), ${growth.samples} mẫu mỗi mức\n\nGửi lịch khám thành công: ${(v("checks{phase:grow}")?.rate * 100).toFixed(1).replace(".", ",")} %. \`${growth.control}\` là trang đối chứng (chủ khác, không thêm dữ liệu).\n\n`;
md += `| Số lịch khám thêm | ${growth.probe.map((u) => `${u} p50 / p95 (ms)`).join(' | ')} |\n|---|${growth.probe.map(() => '---').join('|')}|\n`;
for (const r of grow) md += `| ${r.level} | ${growth.probe.map((u) => `${f2(r[u]?.med)} / ${f2(r[u]?.['p(95)'])}`).join(' | ')} |\n`;
writeFileSync(join(DIR, 'result.md'), md);
console.log(md);

// độ dốc (bình phương tối thiểu) của p50 theo số lịch khám thêm, cho từng trang
const slope = (u) => { const pts = grow.filter((r) => r[u]).map((r) => [r.level, r[u].med]); const n = pts.length, sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + p[1], 0);
  const sxx = pts.reduce((a, p) => a + p[0] * p[0], 0), sxy = pts.reduce((a, p) => a + p[0] * p[1], 0); return ((n * sxy - sx * sy) / (n * sxx - sx * sx)) * 1000; };
const slopes = Object.fromEntries(growth.probe.map((u) => [u, slope(u)]));
let tail = `\nĐộ dốc p50 (bình phương tối thiểu): ${growth.probe.map((u) => `\`${u}\` ${f2(slopes[u])} ms / 1000 lịch khám`).join('; ')}. `;
tail += `Nghĩa là kịch bản tải có gửi lịch khám sẽ làm các trang của chủ nuôi đó chậm dần theo thời gian chạy; kết quả phụ thuộc thời lượng đo và cách phân bổ lịch khám cho các thú.\n`;
md += tail;
writeFileSync(join(DIR, 'result.md'), md);
const rj = JSON.parse(readFileSync(join(DIR, 'result.json'), 'utf8')); rj.growth.slopeMsPer1000 = slopes; writeFileSync(join(DIR, 'result.json'), JSON.stringify(rj, null, 1));
console.log(tail);
