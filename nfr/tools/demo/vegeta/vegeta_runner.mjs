import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, createWriteStream } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DEMO_DIR = join(ROOT, 'runs', 'demo');
const BASE = 'http://petclinic:8080';
const PUSHGATEWAY = process.env.PUSHGATEWAY_URL || 'http://localhost:9091/metrics/job/vegeta';
mkdirSync(DEMO_DIR, { recursive: true });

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
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const DATE = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);
const form = (o) => Buffer.from(new URLSearchParams(o).toString()).toString('base64');
const HDR = { 'Content-Type': ['application/x-www-form-urlencoded'] };
let seq = 0;

function makeTarget(kind) {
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
    case 'petPost': return post(`/owners/${o}/pets/new`, { name: `VD${Date.now().toString(36)}x${seq++}`, birthDate: '2020-01-01', type: rnd(TYPES) });
    case 'ownerNewForm': return get('/owners/new');
    case 'ownerNewPost': return post('/owners/new', { firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi', city: 'Ha Noi', telephone: '0912345678' });
    case 'ownerEditForm': return get(`/owners/${o}/edit`);
    case 'ownerEditPost': return post(`/owners/${o}/edit`, { firstName: first, lastName: last, address: addr, city, telephone: tel });
  }
}

function buildBaselineTargets(n) {
  const baseGets = ['/', '/owners/find', '/owners?lastName=', '/owners?lastName=Davis', '/owners/1', '/owners/6', '/vets.html', '/vets'];
  const list = [];
  for (let i = 0; i < n; i++) {
    const step = i % 10;
    if (step < 8) list.push({ method: 'GET', url: BASE + baseGets[step] });
    else {
      const [o, p] = PAIRS[Math.floor(i / 10) % PAIRS.length];
      const u = `/owners/${o}/pets/${p}/visits/new`;
      if (step === 8) list.push({ method: 'GET', url: BASE + u });
      else list.push({ method: 'POST', url: BASE + u, body: form({ date: DATE, description: 'kham dinh ky' }), header: HDR });
    }
  }
  return list.map((t) => JSON.stringify(t)).join('\n') + '\n';
}

function buildOp1Targets(n) {
  const sum = Object.values(W).reduce((a, b) => a + b, 0);
  const list = [];
  for (const [k, w] of Object.entries(W)) for (let i = 0; i < Math.round((n * w) / sum); i++) list.push(k);
  while (list.length < n) list.push('home');
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.map((k) => JSON.stringify(makeTarget(k))).join('\n') + '\n';
}

function routeLabel(method, url) {
  const path = url.replace(BASE, '');
  if (path.startsWith('/owners?lastName=')) return '/owners?lastName=';
  if (/^\/owners\/\d+\/pets\/\d+\/visits\/new$/.test(path)) return method === 'POST' ? 'visit_submit' : 'visit_form';
  if (/^\/owners\/\d+\/pets\/\d+\/edit$/.test(path)) return method === 'POST' ? 'pet_edit_submit' : 'pet_edit_form';
  if (/^\/owners\/\d+\/pets\/new$/.test(path)) return method === 'POST' ? 'pet_submit' : 'pet_form';
  if (/^\/owners\/\d+\/edit$/.test(path)) return method === 'POST' ? 'owner_edit_submit' : 'owner_edit_form';
  if (/^\/owners\/\d+$/.test(path)) return '/owners/{id}';
  if (path === '/owners/new' && method === 'POST') return 'owner_submit';
  return path;
}

const typeOf = (method, url) => (method === 'POST' ? 'T3' : /\/owners\?lastName=/.test(url) ? 'T2' : 'T1');
const okCodes = { T1: [200], T2: [200, 302], T3: [302] };
const pct = (arr, q) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)];
};
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

async function clearPushgateway() {
  try { await fetch(PUSHGATEWAY, { method: 'DELETE' }); } catch { /* ignore */ }
}

async function pushMetrics(stage, payload) {
  try {
    await fetch(`${PUSHGATEWAY}/stage/${stage}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: payload });
  } catch { /* Pushgateway optional if offline */ }
}

function formatMetrics({ testName, stage, rateTarget, workers, startedAt, allLat, byType, byRoute, total, bad, recentReqs }) {
  const now = Date.now();
  const elapsedSec = Math.max(0.1, (now - startedAt) / 1000);
  const instRps = recentReqs.filter((t) => now - t <= 5000).length / Math.min(5, elapsedSec);
  const lines = [
    `vegeta_active_workers{test="${testName}",stage="${stage}"} ${workers}`,
    `vegeta_target_rps{test="${testName}",stage="${stage}"} ${rateTarget}`,
    `vegeta_elapsed_seconds{test="${testName}",stage="${stage}"} ${elapsedSec.toFixed(1)}`,
    `vegeta_current_rps{test="${testName}",stage="${stage}"} ${instRps.toFixed(2)}`,
    `vegeta_requests_total{test="${testName}",stage="${stage}"} ${total}`,
    `vegeta_errors_total{test="${testName}",stage="${stage}"} ${bad}`,
    `vegeta_error_rate{test="${testName}",stage="${stage}"} ${total ? (bad / total).toFixed(4) : 0}`,
    `vegeta_latency_avg_ms{test="${testName}",stage="${stage}"} ${avg(allLat).toFixed(3)}`,
    `vegeta_latency_p50_ms{test="${testName}",stage="${stage}"} ${pct(allLat, 0.5).toFixed(3)}`,
    `vegeta_latency_p95_ms{test="${testName}",stage="${stage}"} ${pct(allLat, 0.95).toFixed(3)}`,
    `vegeta_latency_p99_ms{test="${testName}",stage="${stage}"} ${pct(allLat, 0.99).toFixed(3)}`,
    `vegeta_latency_max_ms{test="${testName}",stage="${stage}"} ${(allLat.length ? Math.max(...allLat) : 0).toFixed(3)}`
  ];
  for (const t of ['T1', 'T2', 'T3']) {
    const arr = byType[t];
    if (arr.length) {
      lines.push(`vegeta_type_p95_ms{test="${testName}",stage="${stage}",type="${t}"} ${pct(arr, 0.95).toFixed(3)}`);
      lines.push(`vegeta_type_requests_total{test="${testName}",stage="${stage}",type="${t}"} ${arr.length}`);
    }
  }
  for (const [k, obj] of byRoute.entries()) {
    const [method, name] = k.split('|');
    lines.push(`vegeta_endpoint_requests_total{test="${testName}",stage="${stage}",method="${method}",name="${name}"} ${obj.lats.length}`);
    lines.push(`vegeta_endpoint_p95_ms{test="${testName}",stage="${stage}",method="${method}",name="${name}"} ${pct(obj.lats, 0.95).toFixed(3)}`);
  }
  return lines.join('\n') + '\n';
}

function runStage({ testName, stage, targetsFile, rate, durSec, workers, maxWorkers, outJsonl }) {
  return new Promise((resolve, reject) => {
    const cmd = `vegeta attack -format=json -targets=/runs/demo/${targetsFile} -rate=${rate}/s -duration=${durSec}s -redirects=-1 -timeout=10s -workers=${workers} -max-workers=${maxWorkers} | vegeta encode --to json`;
    const child = spawn('docker', ['compose', 'run', '--rm', 'vegeta', cmd], {
      cwd: ROOT,
      env: { ...process.env, MSYS_NO_PATHCONV: '1' },
      stdio: ['ignore', 'pipe', 'inherit']
    });
    const logStream = createWriteStream(join(DEMO_DIR, outJsonl), { flags: 'a' });
    const allLat = [];
    const byType = { T1: [], T2: [], T3: [] };
    const byRoute = new Map();
    const recentReqs = [];
    let total = 0, bad = 0, buf = '';
    const startedAt = Date.now();

    const flush = () => pushMetrics(stage, formatMetrics({ testName, stage, rateTarget: rate, workers, startedAt, allLat, byType, byRoute, total, bad, recentReqs }));
    const timer = setInterval(flush, 2000);

    child.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        logStream.write(line + '\n');
        try {
          const rec = JSON.parse(line);
          const method = rec.method || 'GET';
          const url = rec.url || '';
          const t = typeOf(method, url);
          const ok = okCodes[t].includes(rec.code);
          const ms = ok ? rec.latency / 1e6 : 10001;
          total++;
          if (!ok) bad++;
          allLat.push(ms);
          byType[t].push(ms);
          const rn = routeLabel(method, url);
          const rk = `${method}|${rn}`;
          if (!byRoute.has(rk)) byRoute.set(rk, { lats: [] });
          byRoute.get(rk).lats.push(ms);
          recentReqs.push(Date.now());
          if (recentReqs.length > 2000) recentReqs.splice(0, recentReqs.length - 2000);
        } catch { /* ignore malformed trailing line */ }
      }
    });

    child.on('close', async (code) => {
      clearInterval(timer);
      logStream.end();
      await flush();
      if (code !== 0) reject(new Error(`Vegeta exited with code ${code}`));
      else resolve({ rate, total, bad, p50: pct(allLat, 0.5), p95: pct(allLat, 0.95), p99: pct(allLat, 0.99) });
    });
  });
}

export async function runVegetaDemo(cfg) {
  console.log(`=== VEGETA DEMO: ${cfg.testName} ===`);
  spawnSync('docker', ['compose', '--profile', 'demo', 'up', '-d', '--wait', 'pushgateway', 'prometheus', 'grafana'], { cwd: ROOT, stdio: 'inherit' });
  spawnSync('docker', ['compose', 'up', '-d', '--force-recreate', '--wait', 'petclinic'], { cwd: ROOT, stdio: 'inherit' });
  await clearPushgateway();
  console.log('>>> Grafana Vegeta Dashboard: http://localhost:3000/d/petclinic-vegeta-live');

  const outLog = `vegeta_${cfg.testName}.jsonl`;
  writeFileSync(join(DEMO_DIR, outLog), '', 'utf8');

  const warmSec = Number(process.env.WARM_SEC || cfg.warmSec);
  if (warmSec > 0) {
    const warmFile = `veg_warm_${cfg.testName}.json`;
    writeFileSync(join(DEMO_DIR, warmFile), cfg.isBaseline ? buildBaselineTargets(10 * warmSec) : buildOp1Targets(10 * warmSec));
    console.log(`-- Warmup: 10 req/s trong ${warmSec}s...`);
    await runStage({ testName: cfg.testName, stage: 'warm', targetsFile: warmFile, rate: 10, durSec: warmSec, workers: 2, maxWorkers: 20, outJsonl: outLog });
  }

  const durOverride = Number(process.env.DUR_SEC || 0);
  if (cfg.mode === 'const') {
    const durSec = durOverride || cfg.measureSec;
    const tf = `veg_${cfg.testName}.json`;
    writeFileSync(join(DEMO_DIR, tf), cfg.isBaseline ? buildBaselineTargets(cfg.rate * durSec) : buildOp1Targets(cfg.rate * durSec));
    console.log(`-- Measure: ${cfg.rate} req/s trong ${durSec}s (workers=${cfg.workers})...`);
    const s = await runStage({ testName: cfg.testName, stage: 'measure', targetsFile: tf, rate: cfg.rate, durSec, workers: cfg.workers, maxWorkers: cfg.maxWorkers, outJsonl: outLog });
    console.log(`Xong ${cfg.testName}: total=${s.total}, err=${s.bad}, p50=${s.p50.toFixed(2)}ms, p95=${s.p95.toFixed(2)}ms, p99=${s.p99.toFixed(2)}ms`);
  } else {
    const rates = (process.env.RATES ? process.env.RATES.split(',').map(Number) : cfg.rates);
    const stageSec = Number(process.env.STAGE_SEC || cfg.stageSec);
    for (const r of rates) {
      const tf = `veg_${cfg.testName}_r${r}.json`;
      writeFileSync(join(DEMO_DIR, tf), buildOp1Targets(r * stageSec));
      console.log(`-- Step ${r} req/s trong ${stageSec}s...`);
      const s = await runStage({ testName: cfg.testName, stage: `r${r}`, targetsFile: tf, rate: r, durSec: stageSec, workers: Math.min(r, 200), maxWorkers: 400, outJsonl: outLog });
      console.log(`   r${r}: total=${s.total}, err=${s.bad}, p95=${s.p95.toFixed(2)}ms`);
    }
  }
}
