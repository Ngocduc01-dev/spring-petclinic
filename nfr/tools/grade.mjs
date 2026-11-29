#!/usr/bin/env node
// Chấm kết quả runs/op1 theo spec/NFR-PERF.md v1.3 (thang 5 mức, định trước khi đo).
//   node tools/grade.mjs   -> runs/op1/result.md, runs/op1/result.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'runs', 'op1');
const ROUNDS = [1, 2, 3];
const TYPES = ['T1', 'T2', 'T3'];
const LV = ['Thảm hoạ', 'Không đạt', 'Chấp nhận được', 'Đạt mục tiêu', 'Vượt mục tiêu'];
const P01 = { survival: 10000, fail: 800, goal: 100, stretch: 10, better: 'lower' };
const P02 = { survival: 55, fail: 110, goal: 165, stretch: 220, better: 'higher' };
// thang mục 4 của spec: Goal/Stretch đạt khi bằng hoặc tốt hơn; Fail/Survival bằng là đã không đạt
function level(x, c) {
  const lo = c.better === 'lower';
  const ok = (t) => (lo ? x <= t : x >= t);
  const beats = (t) => (lo ? x < t : x > t);
  return !beats(c.survival) ? 0 : !beats(c.fail) ? 1 : ok(c.stretch) ? 4 : ok(c.goal) ? 3 : 2;
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const f = (x, d = 1) => (x == null || Number.isNaN(x) ? '–' : x.toFixed(d).replace('.', ','));
const load = (t, i) => { const p = join(DIR, `${t}_${i}.json`); return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).metrics : null; };
const times = (t, i) => Object.fromEntries(readFileSync(join(DIR, `time_${t}_${i}.txt`), 'utf8').trim().split('\n')
  .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const throttle = (t, i) => {
  const tt = times(t, i), p = (s) => Object.fromEntries((s || '').trim().split(' ').reduce((a, x, k, arr) => (k % 2 ? a : [...a, [x, +arr[k + 1]]]), []));
  const a = p(tt.cpu_before), b = p(tt.cpu_after);
  return { periods: b.nr_periods - a.nr_periods, throttled: b.nr_throttled - a.nr_throttled, sec: (b.throttled_usec - a.throttled_usec) / 1e6 };
};
function stats(t, i, from, to) {
  const p = join(DIR, `stats_${t}_${i}.csv`);
  if (!existsSync(p)) return {};
  const r = {};
  for (const line of readFileSync(p, 'utf8').trim().split('\n').slice(1)) {
    const [e, name, cpu, mem] = line.split(',');
    if (+e < from || +e > to) continue;
    const k = name.includes('k6') ? 'k6' : name;
    (r[k] ??= { cpu: [], mem: [] }).cpu.push(parseFloat(cpu));
    const m = mem.split('/')[0].trim();
    r[k].mem.push(parseFloat(m) * (m.includes('GiB') ? 1024 : 1));
  }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { cpuAvg: avg(v.cpu), cpuMax: Math.max(...v.cpu), memMax: Math.max(...v.mem) }]));
}

const out = { spec: 'NFR-PERF v1.3' };
let md = `# Kết quả đo theo spec/NFR-PERF.md v1.3\n\n${readFileSync(join(DIR, 'machine.txt'), 'utf8')}\n`;

// ---- kiểm thử chuẩn và NFR-PERF-01
const constTest = (t, rate) => {
  const runs = ROUNDS.map((i) => {
    const m = load(t, i);
    if (!m) return null;
    const tt = times(t, i), st = stats(t, i, +tt.k6_start + 65, +tt.k6_end - 5);
    return { i, rate, reqs: m['http_reqs{stage:measure}'].values.count, bad: m['bad_requests{stage:measure}']?.values.count ?? 0,
      dropped: m['dropped_iterations{scenario:measure}']?.values.count ?? 0,
      p95: Object.fromEntries(TYPES.map((x) => [x, m[`rt_${x}{stage:measure}`].values['p(95)']])),
      p50: Object.fromEntries(TYPES.map((x) => [x, m[`rt_${x}{stage:measure}`].values.med])),
      n: Object.fromEntries(TYPES.map((x) => [x, m[`rt_${x}{stage:measure}`].values.count])),
      res: st, thr: throttle(t, i) };
  }).filter(Boolean);
  return runs;
};
const tests = { bench: constTest('bench', 20), l55: constTest('l55', 55), l110: constTest('l110', 110) };
out.tests = tests;

md += '\n## Kiểm thử chuẩn (20 yêu cầu/giây, OP-1, 300 s)\n\n| Lần | Yêu cầu | Lỗi | p95 T1 | p95 T2 | p95 T3 (ms) | CPU PetClinic TB | CPU k6 max |\n|---|---|---|---|---|---|---|---|\n';
for (const r of tests.bench) md += `| ${r.i} | ${r.reqs} | ${r.bad} | ${f(r.p95.T1, 2)} | ${f(r.p95.T2, 2)} | ${f(r.p95.T3, 2)} | ${f(r.res.petclinic?.cpuAvg)} % | ${f(r.res.k6?.cpuMax)} % |\n`;
if (tests.bench.length) md += `| **Trung vị** | | | **${TYPES.map((x) => f(med(tests.bench.map((r) => r.p95[x])), 2)).join('** | **')}** | | |\n`;

md += '\n## NFR-PERF-01 – p95 thời gian phản hồi (ms), yêu cầu lỗi tính 10 001 ms\n\nThang: Stretch 10 / Goal 100 / Fail 800 / Survival 10 000 ms.\n\n';
md += '| Tải | Loại | Lần 1 | Lần 2 | Lần 3 | Trung vị | Mức | Còn dư cho mạng (ms) |\n|---|---|---|---|---|---|---|---|\n';
const crit = [];
for (const [t, label] of [['l55', '55 (bình thường)'], ['l110', '110 (đỉnh)']]) {
  for (const x of TYPES) {
    const vals = tests[t].map((r) => r.p95[x]);
    if (!vals.length) continue;
    const m = med(vals), lv = level(m, P01), runLv = vals.map((v) => level(v, P01));
    const unstable = runLv.filter((l) => l < lv).length;
    crit.push({ load: t, type: x, median: m, level: lv, unstable });
    const cells = [...vals.map((v) => f(v, 2)), '–', '–', '–'].slice(0, 3); // chưa đủ 3 lần thì để trống
    md += `| ${label} | ${x} | ${cells.join(' | ')} | **${f(m, 2)}** | ${LV[lv]}${unstable ? ` (không ổn định ${unstable}/${vals.length})` : ''} | ${f(800 - m, 0)} |\n`;
  }
}
const lv01 = crit.length ? Math.min(...crit.map((c) => c.level)) : null;
out.nfr01 = { criteria: crit, level: lv01 };
md += `\n**Kết luận NFR-PERF-01: ${lv01 == null ? 'chưa đo' : LV[lv01]}** (mức thấp nhất trong ${crit.length} tiêu chí). ${lv01 != null && lv01 >= 2 ? 'Đạt yêu cầu.' : lv01 == null ? '' : 'Không đạt yêu cầu.'}\n\n`;
md += '| Tải | Lần | Yêu cầu | Lỗi | Bỏ lượt | CPU PetClinic TB / max | RAM PetClinic max (MiB) | CPU k6 max | Bị hãm CPU (chu kỳ, giây) |\n|---|---|---|---|---|---|---|---|---|\n';
for (const t of ['l55', 'l110']) for (const r of tests[t]) md += `| ${r.rate} | ${r.i} | ${r.reqs} | ${r.bad} | ${r.dropped} | ${f(r.res.petclinic?.cpuAvg)} / ${f(r.res.petclinic?.cpuMax)} % | ${f(r.res.petclinic?.memMax, 0)} | ${f(r.res.k6?.cpuMax)} % | ${r.thr.throttled}/${r.thr.periods}, ${f(r.thr.sec)} s |\n`;

// ---- NFR-PERF-02
const RATES = [60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240];
const stepRuns = ROUNDS.map((i) => {
  const m = load('step', i);
  if (!m) return null;
  const tt = times('step', i);
  const st = RATES.map((r, k) => {
    const s = `r${r}`, from = +tt.k6_start + 60 + k * 60;
    const p95 = Object.fromEntries(TYPES.map((x) => [x, m[`rt_${x}{stage:${s}}`]?.values['p(95)']]));
    const reqs = m[`http_reqs{stage:${s}}`]?.values.count ?? 0, dropped = m[`dropped_iterations{scenario:${s}}`]?.values.count ?? 0;
    const res = stats('step', i, from + 5, from + 55);
    const k6bad = (res.k6?.cpuMax ?? 0) > 80;
    // bậc chưa chạy đủ (k6 bị dừng giữa chừng) thì k6 vẫn ghi p95 = 0 -> phải loại, không coi là qua
    const enough = reqs + dropped >= 0.9 * r * 60;
    const pass = enough && TYPES.every((x) => p95[x] != null && p95[x] < P01.fail) && dropped <= 0.01 * r * 60;
    return { rate: r, p95, reqs, thr: reqs / 60, dropped, cpu: res.petclinic?.cpuAvg, k6cpu: res.k6?.cpuMax, k6bad, enough, pass };
  });
  let cap = 0, complete = true;
  for (const s of st) { if (!s.enough) { complete = false; break; } if (s.k6bad) break; if (s.pass) cap = s.rate; else break; }
  return { i, stages: st, capacity: cap, complete };
}).filter((r) => {
  if (!r.complete) console.warn(`step lần ${r.i}: bị dừng giữa chừng trước khi tìm được bậc hỏng, không tính`);
  return r.complete;
}).filter(Boolean);
md += '\n## NFR-PERF-02 – năng lực (bậc thang 60 → 240, mỗi bậc 60 s)\n\nThang: Survival 55 / Fail 110 / Goal 165 / Stretch 220 yêu cầu/giây. Năng lực = bậc cao nhất (đi từ dưới lên, liên tiếp) mà p95 của T1, T2, T3 đều < 800 ms và bỏ lượt ≤ 1 %.\n\n';
for (const r of stepRuns) {
  md += `### Lần ${r.i}: năng lực ${r.capacity} yêu cầu/giây (≈ ${r.capacity * 5} người dùng)\n\n| Bậc | Thông lượng | p95 T1 | p95 T2 | p95 T3 (ms) | Bỏ lượt | CPU PetClinic TB | CPU k6 max | Qua |\n|---|---|---|---|---|---|---|---|---|\n`;
  for (const s of r.stages) md += `| ${s.rate} | ${f(s.thr)} | ${f(s.p95.T1, 1)} | ${f(s.p95.T2, 1)} | ${f(s.p95.T3, 1)} | ${s.dropped} | ${f(s.cpu)} % | ${f(s.k6cpu)} % | ${s.pass ? 'có' : '**không**'} |\n`;
  md += '\n';
}
if (stepRuns.length) {
  const caps = stepRuns.map((r) => r.capacity), m = med(caps), lv = level(m, P02), unstable = caps.filter((c) => level(c, P02) < lv).length;
  out.nfr02 = { capacities: caps, median: m, level: lv, unstable };
  md += `**Kết luận NFR-PERF-02:** năng lực ${caps.join(' / ')} yêu cầu/giây, trung vị **${m}** (≈ ${m * 5} người dùng) → **${LV[lv]}**${unstable ? ` (không ổn định ${unstable}/${caps.length})` : ''}. ${lv >= 2 ? 'Đạt yêu cầu.' : 'Không đạt yêu cầu.'}\n`;
  md += `\nLúc tải đỉnh 110 yêu cầu/giây, hệ thống dùng khoảng ${f(110 / m * 100, 0)} % năng lực đo được.\n`;
}
out.step = stepRuns;
writeFileSync(join(DIR, 'result.json'), JSON.stringify(out, null, 1));
writeFileSync(join(DIR, 'result.md'), md);
console.log(md);
