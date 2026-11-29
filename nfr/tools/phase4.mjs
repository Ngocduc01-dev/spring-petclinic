#!/usr/bin/env node
// Phase 4 – cho LLM viết kịch bản đo từ spec + ngữ cảnh Phase 3, rồi công cụ tự kiểm (giống generate.mjs bên Ceres).
//   node tools/phase4.mjs prompt          -> runs/llm/prompt.md
//   node tools/phase4.mjs gen [n]         -> runs/llm/r1..rn/{prompt.md,response.md,load_test.js,criteria.json,llm.json}
//   node tools/phase4.mjs check           -> kiểm tĩnh mọi rN -> runs/llm/check.json, check.md
//   node tools/phase4.mjs check --run     -> thêm kiểm động: chạy 60 s ở 20 yêu cầu/giây, hỏi Actuator (cần Docker)
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'runs', 'llm');
const MODEL = 'claude-sonnet-5-5', EFFORT = 'low';
const SYSTEM = 'Bạn là kỹ sư kiểm thử hiệu năng phần mềm. Làm đúng theo yêu cầu trong tin nhắn.';
const [cmd, arg] = process.argv.slice(2);
const read = (p) => readFileSync(p, 'utf8');
const sh = (c) => spawnSync(c, { shell: true, cwd: ROOT, encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
mkdirSync(DIR, { recursive: true });

// ---------------------------------------------------------------- prompt
function section(md, title) {
  const i = md.indexOf(`## ${title}`);
  if (i < 0) throw new Error(`context.md thiếu mục ${title}`);
  const j = md.indexOf('\n## ', i + 3);
  return md.slice(i + title.length + 4, j < 0 ? undefined : j).trim();
}
function buildPrompt() {
  const ctx = read(join(ROOT, 'context', 'context.md'));
  let p = read(join(ROOT, 'prompts', 'phase4_prompt.md'))
    .replace('{{SPEC}}', read(join(ROOT, 'spec', 'NFR-PERF.md')).replace(/^# /gm, '#### '))
    .replace('{{ENDPOINTS}}', section(ctx, 'Endpoint và form'))
    .replace('{{DATA}}', section(ctx, 'Dữ liệu có sẵn'))
    .replace('{{FLOWS}}', section(ctx, 'Đồ thị chuyển trang'))
    .replace('{{ENV}}', section(ctx, 'Hạ tầng đo'));
  const left = p.match(/\{\{\w+\}\}/g);
  if (left) throw new Error(`còn chỗ chưa điền: ${left}`);
  writeFileSync(join(DIR, 'prompt.md'), p);
  return p;
}

// ---------------------------------------------------------------- gọi LLM (như generate.mjs của Ceres)
function callClaude(prompt) {
  return new Promise((resolve) => {
    const c = `claude -p --model ${MODEL} --effort ${EFFORT} --tools "" --output-format json --no-session-persistence ` +
      `--system-prompt "${SYSTEM}" --setting-sources "" --strict-mcp-config`;
    const child = spawn(c, { shell: true, cwd: ROOT });
    let out = '', err = '';
    child.stdout.on('data', (b) => (out += b));
    child.stderr.on('data', (b) => (err += b));
    child.on('close', () => {
      const line = out.trim().split(/\r?\n/).reverse().find((l) => l.startsWith('{'));
      try { resolve(JSON.parse(line)); } catch { resolve({ is_error: true, result: (out + err).slice(0, 2000) }); }
    });
    child.stdin.end(prompt);
  });
}
async function gen(n) {
  const prompt = buildPrompt();
  console.log(`prompt: ${prompt.length} ký tự; gọi ${MODEL} ${n} lần song song`);
  await Promise.all([...Array(n)].map(async (_, k) => {
    const d = join(DIR, `r${k + 1}`);
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'prompt.md'), prompt);
    const t0 = Date.now();
    const r = await callClaude(prompt);
    const secs = (Date.now() - t0) / 1000;
    writeFileSync(join(d, 'response.md'), r.result || '');
    const text = r.result || '';
    const js = [...text.matchAll(/```(?:javascript|js)\s*\n([\s\S]*?)```/g)].map((m) => m[1]).find((b) => /FILE:\s*load_test\.js/.test(b));
    const json = [...text.matchAll(/```json\s*\n([\s\S]*?)```/g)].map((m) => m[1]).find((b) => b.includes('"criteria"'));
    if (js) writeFileSync(join(d, 'load_test.js'), js);
    if (json) writeFileSync(join(d, 'criteria.json'), json);
    const meta = { model: MODEL, effort: EFFORT, secs, is_error: !!r.is_error, cost_usd: r.total_cost_usd, usage: r.usage };
    writeFileSync(join(d, 'llm.json'), JSON.stringify(meta, null, 1));
    console.log(`r${k + 1}: ${secs.toFixed(0)} s, load_test.js ${!!js}, criteria.json ${!!json}, ${r.is_error ? 'LỖI' : 'ok'}`);
  }));
}

// ---------------------------------------------------------------- kiểm
const ctxJson = () => JSON.parse(read(join(ROOT, 'context', 'context.json')));
const SPEC = { '01': { survival: 10000, fail: 800, goal: 100, stretch: 10 }, '02': { survival: 55, fail: 110, goal: 165, stretch: 220 } };
const OP1 = { T1: 74.3, T2: 15.2, T3: 10.5 };

function staticCheck(d) {
  const res = {};
  const js = existsSync(join(d, 'load_test.js')) ? read(join(d, 'load_test.js')) : null;
  res.tach_duoc = !!js && existsSync(join(d, 'criteria.json'));
  if (!js) return res;
  copyFileSync(join(d, 'load_test.js'), join(d, '_syntax.mjs'));
  res.cu_phap = sh(`node --check "${join(d, '_syntax.mjs')}"`).status === 0;
  res.mo_hinh_mo = /constant-arrival-rate/.test(js) && !/constant-vus|ramping-vus|per-vu-iterations/.test(js);
  res.giao_dien = ['rt_T1', 'rt_T2', 'rt_T3', 'bad_requests', 'handleSummary', '__ENV.OUT', '__ENV.MODE', 'redirects'].filter((k) => !js.includes(k));
  // chỉ ngày từ năm nay trở đi mới có thể là ngày lịch khám (2020-01-01 là ngày sinh thú, hợp lệ)
  const year = new Date().getFullYear();
  res.ngay_co_dinh = (js.match(/['"`](20\d\d)-\d\d-\d\d['"`]/g) || []).filter((s) => +s.slice(1, 5) >= year);
  // đường dẫn: chuỗi bắt đầu bằng '/', thay ${...} bằng 1, so với danh sách endpoint của Phase 3
  const eps = ctxJson().endpoints;
  const paths = [...new Set([...js.matchAll(/[`'"](\/[^`'"\s]*)[`'"]/g)].map((m) => m[1].replace(/\$\{[^}]*\}/g, '1')))]
    // chỉ xét chuỗi là đường dẫn đầy đủ của app; mảnh ghép như '/visits/new' bỏ qua, phần đó do kiểm động (Actuator) lo
    .filter((p) => p === '/' || /^\/(owners|vets|oups)/.test(p));
  const known = (p) => eps.some((e) => e.regex.some((r) => new RegExp(r).test(p.split('?')[0])) || e.regex.some((r) => new RegExp(r).test(p)));
  res.duong_dan_la = paths.filter((p) => !known(p) && !/^\/owners\/1\/?$/.test(p) && p !== '/owners/' && !/\/$/.test(p));
  res.duong_dan_cam = paths.filter((p) => /^\/oups|^\/vets$/.test(p));
  // tiêu chí so với spec
  try {
    const c = JSON.parse(read(join(d, 'criteria.json'))).criteria;
    const bad = [];
    const c01 = c.filter((x) => x.metric !== 'capacity'), c02 = c.filter((x) => x.metric === 'capacity');
    if (c01.length !== 6) bad.push(`NFR-PERF-01 có ${c01.length} tiêu chí (cần 6)`);
    if (c02.length !== 1) bad.push(`NFR-PERF-02 có ${c02.length} tiêu chí (cần 1)`);
    for (const x of c01) for (const k of ['survival', 'fail', 'goal', 'stretch']) if (x[k] !== SPEC['01'][k]) bad.push(`${x.id}: ${k}=${x[k]} (spec ${SPEC['01'][k]})`);
    for (const x of c02) for (const k of ['survival', 'fail', 'goal', 'stretch']) if (x[k] !== SPEC['02'][k]) bad.push(`${x.id}: ${k}=${x[k]} (spec ${SPEC['02'][k]})`);
    const rates = [...new Set(c01.map((x) => x.rate))].sort((a, b) => a - b).join(',');
    if (rates !== '55,110') bad.push(`mức tải ${rates} (spec 55,110)`);
    res.tieu_chi = bad;
  } catch (e) { res.tieu_chi = [`không đọc được criteria.json: ${e.message}`]; }
  return res;
}

async function actuatorUris() {
  const base = 'http://localhost:8080/actuator/metrics/http.server.requests';
  const j = async (q) => (await (await fetch(base + q)).json());
  const all = await j('');
  const uris = (all.availableTags.find((t) => t.tag === 'uri') || {}).values || [];
  const out = [];
  for (const u of uris.filter((x) => !x.startsWith('/actuator'))) {
    const m = await j(`?tag=uri:${encodeURIComponent(u)}`);
    const methods = (m.availableTags.find((t) => t.tag === 'method') || {}).values || [];
    const statuses = (m.availableTags.find((t) => t.tag === 'status') || {}).values || [];
    for (const me of methods) for (const st of statuses) {
      const x = await j(`?tag=uri:${encodeURIComponent(u)}&tag=method:${me}&tag=status:${st}`).catch(() => null);
      const n = x?.measurements?.find((y) => y.statistic === 'COUNT')?.value;
      if (n) out.push({ uri: u, method: me, status: +st, count: n });
    }
  }
  return out;
}
async function dynamicCheck(name, d) {
  const sec = 60;
  sh('docker compose up -d --force-recreate --wait petclinic');
  for (let k = 0; k < 20; k++) { try { await fetch('http://localhost:8080/actuator/health'); break; } catch { await new Promise((r) => setTimeout(r, 1000)); } }
  copyFileSync(join(d, 'load_test.js'), join(ROOT, 'tools', `_llm_${name}.js`));
  const r = sh(`docker compose run --rm -e MODE=const -e RATE=20 -e DURATION=${sec}s -e WARM=10s -e OUT=/runs/llm/${name}/smoke.json k6 run -q /scripts/_llm_${name}.js`);
  const res = { k6_exit: r.status, k6_log_tail: (r.stdout + r.stderr).trim().split('\n').slice(-6).join('\n') };
  const p = join(d, 'smoke.json');
  if (existsSync(p)) {
    const m = JSON.parse(read(p)).metrics;
    const cnt = Object.fromEntries(['T1', 'T2', 'T3'].map((t) => [t, m[`rt_${t}{stage:measure}`]?.values.count ?? 0]));
    const tot = cnt.T1 + cnt.T2 + cnt.T3;
    res.dem = cnt;
    res.ti_le = Object.fromEntries(Object.entries(cnt).map(([k, v]) => [k, tot ? +(v / tot * 100).toFixed(1) : 0]));
    res.lech_op1 = Object.fromEntries(Object.keys(OP1).map((k) => [k, +(res.ti_le[k] - OP1[k]).toFixed(1)]));
    res.bad = m['bad_requests{stage:measure}']?.values.count ?? m.bad_requests?.values.count ?? null;
    res.toc_do = tot / sec;
    res.p95 = Object.fromEntries(['T1', 'T2', 'T3'].map((t) => [t, m[`rt_${t}{stage:measure}`]?.values['p(95)']]));
  }
  res.actuator = await actuatorUris().catch((e) => `lỗi: ${e.message}`);
  if (Array.isArray(res.actuator)) {
    res.loi_5xx = res.actuator.filter((x) => x.status >= 500);
    res.post_200 = res.actuator.filter((x) => x.method === 'POST' && x.status === 200); // form bị từ chối
    res.loi_4xx = res.actuator.filter((x) => x.status >= 400 && x.status < 500);
  }
  return res;
}

async function check(run) {
  const runs = readdirSync(DIR).filter((x) => /^r\d+$/.test(x)).sort();
  const out = {};
  for (const r of runs) {
    const d = join(DIR, r);
    out[r] = { static: staticCheck(d), llm: JSON.parse(read(join(d, 'llm.json'))) };
    if (run && out[r].static.cu_phap) out[r].dynamic = await dynamicCheck(r, d);
    console.log(r, JSON.stringify(out[r].static));
  }
  if (run) sh('docker compose up -d --force-recreate --wait petclinic');
  writeFileSync(join(DIR, 'check.json'), JSON.stringify(out, null, 1));
  // bảng
  const yn = (b) => (b ? 'có' : '**không**');
  let md = '# Kiểm tự động kịch bản LLM viết (Phase 4)\n\n| | ' + runs.join(' | ') + ' |\n|---|' + runs.map(() => '---').join('|') + '|\n';
  const row = (label, f) => { md += `| ${label} | ${runs.map((r) => f(out[r])).join(' | ')} |\n`; };
  row('Thời gian gọi LLM (s)', (o) => o.llm.secs?.toFixed(0));
  row('Chi phí (USD)', (o) => o.llm.cost_usd?.toFixed(3) ?? '–');
  row('Tách được kịch bản + tiêu chí', (o) => yn(o.static.tach_duoc));
  row('Cú pháp JavaScript', (o) => yn(o.static.cu_phap));
  row('Mô hình tải mở', (o) => yn(o.static.mo_hinh_mo));
  row('Thiếu phần giao diện', (o) => (o.static.giao_dien?.length ? o.static.giao_dien.join(', ') : 'không'));
  row('Ngày cố định', (o) => (o.static.ngay_co_dinh?.length ? o.static.ngay_co_dinh.join(', ') : 'không'));
  row('Đường dẫn lạ / bị cấm', (o) => [...(o.static.duong_dan_la || []), ...(o.static.duong_dan_cam || [])].join(', ') || 'không');
  row('Tiêu chí lệch spec', (o) => (o.static.tieu_chi?.length ? o.static.tieu_chi.slice(0, 3).join('; ') + (o.static.tieu_chi.length > 3 ? ` (+${o.static.tieu_chi.length - 3})` : '') : 'không'));
  if (run) {
    row('Chạy được (mã thoát k6 0 = qua ngưỡng)', (o) => (o.dynamic ? o.dynamic.k6_exit : '–'));
    row('Tốc độ đạt (yêu cầu/giây, đặt 20)', (o) => o.dynamic?.toc_do?.toFixed(1) ?? '–');
    row('Tỉ lệ T1 / T2 / T3 (%) (OP-1: 74,3 / 15,2 / 10,5)', (o) => (o.dynamic?.ti_le ? `${o.dynamic.ti_le.T1} / ${o.dynamic.ti_le.T2} / ${o.dynamic.ti_le.T3}` : '–'));
    row('Yêu cầu lỗi (theo kịch bản)', (o) => o.dynamic?.bad ?? '–');
    row('Ứng dụng trả 5xx (Actuator)', (o) => (Array.isArray(o.dynamic?.loi_5xx) ? o.dynamic.loi_5xx.map((x) => `${x.method} ${x.uri} ×${x.count}`).join(', ') || '0' : '–'));
    row('Form bị từ chối: POST trả 200 (Actuator)', (o) => (Array.isArray(o.dynamic?.post_200) ? o.dynamic.post_200.map((x) => `${x.uri} ×${x.count}`).join(', ') || '0' : '–'));
    row('p95 T1 / T2 / T3 (ms)', (o) => (o.dynamic?.p95 ? ['T1', 'T2', 'T3'].map((t) => o.dynamic.p95[t]?.toFixed(1)).join(' / ') : '–'));
  }
  writeFileSync(join(DIR, 'check.md'), md);
  console.log(md);
}

if (cmd === 'prompt') console.log(`runs/llm/prompt.md: ${buildPrompt().length} ký tự`);
else if (cmd === 'gen') await gen(Number(arg || 3));
else if (cmd === 'check') await check(process.argv.includes('--run'));
else console.log('dùng: prompt | gen [n] | check [--run]');
