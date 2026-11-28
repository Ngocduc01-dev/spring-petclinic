#!/usr/bin/env node
// Đối chứng bằng Vegeta (Phase 1 mục 5): cùng hồ sơ OP-1, cùng tốc độ, cùng giới hạn tài nguyên với k6.
// Vegeta không tự chọn ngẫu nhiên nên công cụ sinh trước file target: đúng số yêu cầu mỗi loại theo OP-1, xáo trộn,
// mỗi target dùng đúng 1 lần (tên thú không trùng, ngày khám = hôm nay + 7).
//   node tools/vegeta.mjs run [rates=20,55,110] [rounds=3]   -> runs/vegeta/<rate>_<i>.csv
//   node tools/vegeta.mjs report                               -> runs/vegeta/result.md (so với runs/op1 của k6)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'runs', 'vegeta');
const BASE = 'http://petclinic:8080';
const WARM = 60, DUR = 300;
const sh = (c) => spawnSync(c, { shell: true, cwd: ROOT, encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' }, maxBuffer: 1 << 26 });
mkdirSync(DIR, { recursive: true });

// cùng dữ liệu và OP-1 như tools/op1.js
const OWNERS = [[1, 'George', 'Franklin', '110 W. Liberty St.', 'Madison', '6085551023'], [2, 'Betty', 'Davis', '638 Cardinal Ave.', 'Sun Prairie', '6085551749'],
  [3, 'Eduardo', 'Rodriquez', '2693 Commerce St.', 'McFarland', '6085558763'], [4, 'Harold', 'Davis', '563 Friendly St.', 'Windsor', '6085553198'],
  [5, 'Peter', 'McTavish', '2387 S. Fair Way', 'Madison', '6085552765'], [6, 'Jean', 'Coleman', '105 N. Lake St.', 'Monona', '6085552654'],
  [7, 'Jeff', 'Black', '1450 Oak Blvd.', 'Monona', '6085555387'], [8, 'Maria', 'Escobito', '345 Maple St.', 'Madison', '6085557683'],
  [9, 'David', 'Schroeder', '2749 Blackhawk Trail', 'Madison', '6085559435'], [10, 'Carlos', 'Estaban', '2335 Independence La.', 'Waunakee', '6085555487']];
const PAIRS = [[1, 1], [2, 2], [3, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 8], [7, 9], [8, 10], [9, 11], [10, 12], [10, 13]];
const LASTNAMES = ['Franklin', 'Davis', 'Rodriquez', 'McTavish', 'Coleman', 'Black', 'Escobito', 'Schroeder', 'Estaban'];
const TYPES = ['cat', 'dog', 'lizard', 'snake', 'bird', 'hamster'];
const TASKS = [[0.35, ['home', 'find', 'search', 'owner']], [0.30, ['home', 'find', 'search', 'owner', 'visitForm', 'visitPost', 'owner']],
  [0.10, ['home', 'find', 'search', 'owner', 'petForm', 'petPost', 'owner']], [0.10, ['home', 'find', 'ownerNewForm', 'ownerNewPost', 'owner']],
  [0.10, ['home', 'vets']], [0.05, ['home', 'find', 'search', 'owner', 'ownerEditForm', 'ownerEditPost', 'owner']]];
const W = {};
for (const [p, steps] of TASKS) for (const s of steps) W[s] = (W[s] || 0) + p;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const DATE = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);
const form = (o) => Buffer.from(new URLSearchParams(o).toString()).toString('base64');
const HDR = { 'Content-Type': ['application/x-www-form-urlencoded'] };
let seq = 0;
function target(kind) {
  const [o, first, last, addr, city, tel] = rnd(OWNERS);
  const [po, pp] = rnd(PAIRS);
  const get = (u) => ({ method: 'GET', url: BASE + u });
  const post = (u, b) => ({ method: 'POST', url: BASE + u, body: form(b), header: HDR });
  switch (kind) {
    case 'home': return get('/');
    case 'find': return get('/owners/find');
    case 'search': return get(`/owners?lastName=${Math.random() < 0.1 ? '' : rnd(LASTNAMES)}`);
    case 'owner': return get(`/owners/${o}`);
    case 'vets': return get('/vets.html');
    case 'visitForm': return get(`/owners/${po}/pets/${pp}/visits/new`);
    case 'visitPost': return post(`/owners/${po}/pets/${pp}/visits/new`, { date: DATE, description: 'kham dinh ky' });
    case 'petForm': return get(`/owners/${o}/pets/new`);
    case 'petPost': return post(`/owners/${o}/pets/new`, { name: `V${Date.now().toString(36)}x${seq++}`, birthDate: '2020-01-01', type: rnd(TYPES) });
    case 'ownerNewForm': return get('/owners/new');
    case 'ownerNewPost': return post('/owners/new', { firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi', city: 'Ha Noi', telephone: '0912345678' });
    case 'ownerEditForm': return get(`/owners/${o}/edit`);
    case 'ownerEditPost': return post(`/owners/${o}/edit`, { firstName: first, lastName: last, address: addr, city, telephone: tel });
  }
}
function targets(n) {
  const sum = Object.values(W).reduce((a, b) => a + b, 0);
  const list = [];
  for (const [k, w] of Object.entries(W)) for (let i = 0; i < Math.round(n * w / sum); i++) list.push(k);
  while (list.length < n) list.push('home');
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list.map((k) => JSON.stringify(target(k))).join('\n') + '\n';
}
// loại yêu cầu và mã đúng (spec mục 1)
const typeOf = (method, url) => (method === 'POST' ? 'T3' : /\/owners\?lastName=/.test(url) ? 'T2' : 'T1');
const okCodes = { T1: [200], T2: [200, 302], T3: [302] };

function run(rates, rounds) {
  for (let i = 1; i <= rounds; i++) for (const r of rates) {
    console.log(`== lần ${i}, ${r} yêu cầu/giây (${new Date().toLocaleTimeString()})`);
    sh('docker compose up -d --force-recreate --wait petclinic');
    writeFileSync(join(DIR, 'warm.json'), targets(10 * WARM));
    writeFileSync(join(DIR, `t_${r}.json`), targets(r * DUR));
    const atk = (file, rate, dur, out) => `vegeta attack -format=json -targets=/runs/vegeta/${file} -rate=${rate}/s -duration=${dur}s ` +
      `-redirects=-1 -timeout=10s -max-body=0 -max-workers=400 | vegeta encode --to csv > /runs/vegeta/${out}`;
    const res = sh(`docker compose run --rm vegeta "${atk('warm.json', 10, WARM, 'warm.csv')} && ${atk(`t_${r}.json`, r, DUR, `${r}_${i}.csv`)}"`);
    if (res.status) console.log(res.stdout.slice(-800), res.stderr.slice(-800));
  }
  sh('docker compose up -d --force-recreate --wait petclinic');
}

function report() {
  const p95 = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)] : null; };
  const med = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const f = (x) => (x == null ? '–' : x.toFixed(2).replace('.', ','));
  const files = readdirSync(DIR).filter((x) => /^\d+_\d+\.csv$/.test(x));
  const res = {};
  for (const fl of files) {
    const [rate, i] = fl.replace('.csv', '').split('_').map(Number);
    const lat = { T1: [], T2: [], T3: [] };
    let bad = 0, n = 0, t0 = Infinity, t1 = 0;
    for (const line of readFileSync(join(DIR, fl), 'utf8').split('\n')) {
      if (!line) continue;
      const c = line.split(',');
      const ts = +c[0] / 1e9, code = +c[1], ms = +c[2] / 1e6, method = c[c.length - 3], url = c[c.length - 2];
      const t = typeOf(method, url);
      const ok = okCodes[t].includes(code);
      if (!ok) bad++;
      lat[t].push(ok ? ms : 10001);
      n++; t0 = Math.min(t0, ts); t1 = Math.max(t1, ts);
    }
    (res[rate] ??= []).push({ i, n, bad, thr: n / (t1 - t0), p95: Object.fromEntries(Object.entries(lat).map(([k, v]) => [k, p95(v)])),
      share: Object.fromEntries(Object.entries(lat).map(([k, v]) => [k, v.length / n * 100])) });
  }
  const k6 = existsSync(join(ROOT, 'runs', 'op1', 'result.json')) ? JSON.parse(readFileSync(join(ROOT, 'runs', 'op1', 'result.json'), 'utf8')).tests : {};
  const k6key = { 20: 'bench', 55: 'l55', 110: 'l110' };
  let md = '# Đối chứng Vegeta 12.13.0 với k6 1.5.0 (cùng OP-1, cùng tốc độ, cùng giới hạn 1 vCPU / 512 MiB)\n\n';
  md += 'p95 (ms) là trung vị của các lần đo; yêu cầu lỗi tính 10 001 ms. Vegeta không theo chuyển hướng (-redirects=-1) giống k6 (redirects: 0).\n\n';
  md += '| Tốc độ | Loại | Vegeta p95 (các lần) | Vegeta trung vị | k6 trung vị | Chênh (ms) |\n|---|---|---|---|---|---|\n';
  for (const rate of Object.keys(res).map(Number).sort((a, b) => a - b)) {
    for (const t of ['T1', 'T2', 'T3']) {
      const v = res[rate].sort((a, b) => a.i - b.i).map((x) => x.p95[t]);
      const kv = (k6[k6key[rate]] || []).map((x) => x.p95[t]);
      const vm = med(v), km = kv.length ? med(kv) : null;
      md += `| ${rate} | ${t} | ${v.map(f).join(' / ')} | ${f(vm)} | ${f(km)} | ${km == null ? '–' : f(vm - km)} |\n`;
    }
  }
  md += '\n| Tốc độ | Lần | Yêu cầu | Lỗi | Thông lượng | Tỉ lệ T1 / T2 / T3 (%) |\n|---|---|---|---|---|---|\n';
  for (const rate of Object.keys(res).map(Number).sort((a, b) => a - b)) for (const x of res[rate])
    md += `| ${rate} | ${x.i} | ${x.n} | ${x.bad} | ${f(x.thr)} | ${['T1', 'T2', 'T3'].map((t) => x.share[t].toFixed(1)).join(' / ')} |\n`;
  writeFileSync(join(DIR, 'result.json'), JSON.stringify(res, null, 1));
  writeFileSync(join(DIR, 'result.md'), md);
  console.log(md);
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'run') run((a || '20,55,110').split(',').map(Number), Number(b || 3));
else if (cmd === 'report') report();
else console.log('dùng: run [rates] [rounds] | report');
