#!/usr/bin/env node
// Tổng hợp kết quả đo nền (3 lần) và đo bậc thang thành bảng markdown.
//   node tools/summarize.mjs baseline   -> runs/baseline/result.md
//   node tools/summarize.mjs step       -> runs/step/result.md
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const what = process.argv[2] || 'baseline';
const f2 = (x) => (x === undefined || x === null || Number.isNaN(x) ? '–' : x.toFixed(2).replace('.', ','));
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const mib = (s) => { const n = parseFloat(s); return s.includes('GiB') ? n * 1024 : s.includes('KiB') ? n / 1024 : s.includes('MiB') ? n : n / 1048576; };

function stats(csvPath, from, to) {
  if (!existsSync(csvPath)) return {};
  const res = {};
  for (const line of readFileSync(csvPath, 'utf8').trim().split('\n').slice(1)) {
    const [t, name, cpu, mem] = line.split(',');
    if (+t < from || +t > to) continue;
    const key = name.includes('k6') ? 'k6' : name;
    (res[key] ??= { cpu: [], mem: [] }).cpu.push(parseFloat(cpu));
    res[key].mem.push(mib(mem.split('/')[0].trim()));
  }
  return res;
}

if (what === 'baseline') {
  const dir = join(ROOT, 'runs', 'baseline');
  const runs = [1, 2, 3].filter((i) => existsSync(join(dir, `summary_${i}.json`)));
  const names = ['/', '/owners/find', '/owners?lastName=', '/owners?lastName=Davis', '/owners/1', '/owners/6',
    '/vets.html', '/vets', 'visit_form', 'visit_submit'];
  const per = {}; const all = []; const res = [];
  for (const i of runs) {
    const m = JSON.parse(readFileSync(join(dir, `summary_${i}.json`), 'utf8')).metrics;
    for (const n of names) (per[n] ??= []).push(m[`http_req_duration{phase:measure,name:${n}}`].values);
    all.push({ d: m['http_req_duration{phase:measure}'].values, fail: m['http_req_failed{phase:measure}'].values.rate,
      reqs: m['http_reqs{phase:measure}'].values.count, checks: m['checks{phase:measure}'].values.rate });
    const tt = Object.fromEntries(readFileSync(join(dir, `time_${i}.txt`), 'utf8').trim().split('\n').map((l) => l.split('=')).map(([k, v]) => [k, +v]));
    res.push({ warm: stats(join(dir, `stats_${i}.csv`), tt.k6_start, tt.k6_start + 60), meas: stats(join(dir, `stats_${i}.csv`), tt.k6_start + 62, tt.k6_end) });
  }
  const row = (vals) => ['med', 'p(90)', 'p(95)', 'p(99)', 'max'].map((k) => f2(med(vals.map((v) => v[k]))));
  let md = `# Đo nền chung – ${runs.length} lần, trung vị\n\n${readFileSync(join(dir, 'machine.txt'), 'utf8')}\n`;
  md += '\n| Trang / thao tác | p50 (ms) | p90 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Số mẫu/lần |\n|---|---|---|---|---|---|---|\n';
  for (const n of names) md += `| ${n} | ${row(per[n]).join(' | ')} | ${med(per[n].map((v) => v.count))} |\n`;
  md += `| **Tất cả (pha đo)** | ${row(all.map((a) => a.d)).join(' | ')} | ${med(all.map((a) => a.reqs))} |\n`;
  md += '\n| Lần | p50 | p95 | p99 | Max | Số yêu cầu | Lỗi | Checks đạt |\n|---|---|---|---|---|---|---|---|\n';
  all.forEach((a, k) => { md += `| ${runs[k]} | ${f2(a.d.med)} | ${f2(a.d['p(95)'])} | ${f2(a.d['p(99)'])} | ${f2(a.d.max)} | ${a.reqs} | ${(a.fail * 100).toFixed(2)} % | ${(a.checks * 100).toFixed(2)} % |\n`; });
  md += '\nTài nguyên (docker stats 2 s/lần; CPU theo % của 1 lõi; RAM MiB):\n\n| Lần | Pha | PetClinic CPU TB / max | PetClinic RAM max | k6 CPU TB / max | k6 RAM max |\n|---|---|---|---|---|---|\n';
  res.forEach((r, k) => {
    for (const [ph, s] of [['làm nóng', r.warm], ['đo', r.meas]]) {
      const p = s.petclinic, q = s.k6;
      const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      md += `| ${runs[k]} | ${ph} | ${p ? `${f2(avg(p.cpu))} / ${f2(Math.max(...p.cpu))} %` : '–'} | ${p ? f2(Math.max(...p.mem)) : '–'} | ${q ? `${f2(avg(q.cpu))} / ${f2(Math.max(...q.cpu))} %` : '–'} | ${q ? f2(Math.max(...q.mem)) : '–'} |\n`;
    }
  });
  writeFileSync(join(dir, 'result.md'), md);
  console.log(md);
} else {
  const dir = join(ROOT, 'runs', 'step');
  const m = JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8')).metrics;
  const rates = Object.keys(m).map((k) => k.match(/^http_reqs\{stage:r(\d+)\}$/)).filter(Boolean).map((x) => +x[1]).sort((a, b) => a - b);
  const tt = Object.fromEntries(readFileSync(join(dir, 'time.txt'), 'utf8').trim().split('\n').map((l) => l.split('=')).map(([k, v]) => [k, +v]));
  const stage = +(readFileSync(join(dir, 'stage.txt'), 'utf8').trim());
  let md = `# Đo bậc thang sơ bộ\n\n${readFileSync(join(dir, 'machine.txt'), 'utf8')}\nMỗi bậc ${stage} s, mô hình tải mở (constant-arrival-rate), hỗn hợp 10 thao tác của đo nền.\n\n`;
  md += '| Tốc độ đặt (yêu cầu/s) | Thông lượng đạt (yêu cầu/s) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Lỗi | Bỏ lượt (dropped) | CPU PetClinic TB / max | RAM PetClinic max (MiB) | CPU k6 max |\n|---|---|---|---|---|---|---|---|---|---|---|\n';
  rates.forEach((r, i) => {
    const d = m[`http_req_duration{stage:r${r}}`].values, n = m[`http_reqs{stage:r${r}}`].values.count;
    const fail = m[`http_req_failed{stage:r${r}}`].values.rate, drop = m[`dropped_iterations{scenario:r${r}}`]?.values.count ?? 0;
    const from = tt.k6_start + 60 + i * stage + 5, to = from + stage - 10;
    const s = stats(join(dir, 'stats.csv'), from, to), p = s.petclinic, q = s.k6;
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    md += `| ${r} | ${f2(n / stage)} | ${f2(d.med)} | ${f2(d['p(95)'])} | ${f2(d['p(99)'])} | ${f2(d.max)} | ${(fail * 100).toFixed(2)} % | ${drop} | ${p ? `${f2(avg(p.cpu))} / ${f2(Math.max(...p.cpu))} %` : '–'} | ${p ? f2(Math.max(...p.mem)) : '–'} | ${q ? f2(Math.max(...q.cpu)) + ' %' : '–'} |\n`;
  });
  writeFileSync(join(dir, 'result.md'), md);
  console.log(md);
}
