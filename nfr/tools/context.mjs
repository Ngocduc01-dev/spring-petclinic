#!/usr/bin/env node
// Phase 3 – Thu thập ngữ cảnh bằng công cụ (giống bước libclang / CFG của phần Ceres):
// cái gì tính được chính xác thì công cụ lấy, không để LLM đoán.
//
//   node tools/context.mjs            # đọc mã nguồn + dữ liệu mẫu + số đo nền, thăm dò ứng dụng đang chạy
//   node tools/context.mjs --no-probe # chỉ đọc file (không cần Docker)
//
// Đầu ra:
//   context/context.json  – dữ kiện có cấu trúc (dùng lại ở Phase 4 để kiểm tự động kịch bản LLM viết)
//   context/context.md    – bản đọc được, cũng là phần điền vào prompt
//   runs/prompt.md        – prompt chung đã điền ngữ cảnh
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, '..'); // mã nguồn PetClinic nằm ngay gốc repo
const JAVA = join(SRC, 'src/main/java/org/springframework/samples/petclinic');
const RES = join(SRC, 'src/main/resources');
const PROBE = !process.argv.includes('--no-probe');
const BASE = process.env.PROBE_URL || 'http://localhost:8080';
const sh = (c) => spawnSync(c, { shell: true, cwd: ROOT, encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
const read = (p) => readFileSync(p, 'utf8');
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const rel = (p) => relative(JAVA, p).replace(/\\/g, '/');

// ---------------------------------------------------------------- mã Java
const javaFiles = walk(JAVA).filter((f) => f.endsWith('.java'));
const classes = {}; // tên lớp -> { file, text, parent }
for (const f of javaFiles) {
  const t = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const m = t.match(/(?<![\w@])(?:class|interface)\s+(\w+)(?:\s*<[^>]*>)?(?:\s+extends\s+(\w+))?/);
  if (m) classes[m[1]] = { file: f, text: t, parent: m[2] };
}

// thân của khối { ... } bắt đầu từ vị trí i (đếm ngoặc)
function block(t, i) {
  const s = t.indexOf('{', i);
  let d = 0;
  for (let k = s; k < t.length; k++) {
    if (t[k] === '{') d++;
    else if (t[k] === '}' && --d === 0) return t.slice(s + 1, k);
  }
  return '';
}
const constants = (t) => Object.fromEntries([...t.matchAll(/static final String (\w+)\s*=\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]));
// với mỗi rejectValue: khối bao quanh trực tiếp (if (...) hoặc catch (...)), lấy nguyên văn mã
function rejects(body, C = {}) {
  const lines = body.split('\n');
  const out = [];
  lines.forEach((l, i) => {
    const r = l.match(/rejectValue\("(\w+)",\s*("([^"]+)"|\w+)/);
    if (!r) return;
    let when = '', depth = 0;
    for (let k = i - 1; k >= 0; k--) {
      // đọc ngược từng ký tự để xử lý cả dòng dạng "} else if (...) {"
      for (const ch of [...lines[k]].reverse()) { if (ch === '}') depth++; else if (ch === '{' && --depth < 0) break; }
      if (depth >= 0) continue; // khối này đã đóng trước dòng rejectValue
      const c = lines[k].match(/(?:else\s+)?if\s*\((.*)\)\s*\{\s*$/), e = lines[k].match(/catch\s*\((\w+)/);
      when = c ? c[1].trim() : e ? `bắt ngoại lệ ${e[1]}` : '';
      break;
    }
    out.push({ field: r[1], code: r[3] || C[r[2]] || r[2], when });
  });
  return out;
}

function endpoints() {
  const rows = [];
  for (const [cls, { file, text }] of Object.entries(classes)) {
    if (!/@Controller/.test(text)) continue;
    const prefix = (text.match(/@RequestMapping\("([^"]+)"\)\s*(?:\w+\s+)*class/) || [])[1] || '';
    const C = constants(text);
    for (const m of text.matchAll(/@(Get|Post)Mapping\(\s*(\{[^}]*\}|"[^"]*")\s*\)/g)) {
      const paths = [...m[2].matchAll(/"([^"]*)"/g)].map((x) => prefix + x[1]);
      const sig = text.slice(m.index + m[0].length, text.indexOf('{', m.index + m[0].length));
      const name = (sig.match(/(\w+)\s*\(/) || [])[1];
      const body = block(text, m.index + m[0].length);
      const params = [...sig.matchAll(/@RequestParam\(([^)]*)\)\s*\w+\s+(\w+)/g)]
        .map((p) => `${p[2]}${/defaultValue\s*=\s*"([^"]*)"/.test(p[1]) ? ` (mặc định ${p[1].match(/defaultValue\s*=\s*"([^"]*)"/)[1]})` : ''}`);
      const form = [...sig.matchAll(/@Valid\s+(\w+)\s+\w+/g)].map((x) => x[1]);
      if (/\bOwner owner, BindingResult/.test(sig) && m[1] === 'Get') params.push('lastName (gắn vào Owner)');
      const outcomes = [...body.matchAll(/return\s+([^;]+);/g)].map((r) => {
        let v = r[1].trim();
        if (C[v]) v = `"${C[v]}"`;
        if (/^"redirect:/.test(v) || /^"redirect:.*"\s*\+/.test(v)) return `302 → ${v.replace(/^"redirect:/, '').replace(/"/g, '')}`;
        if (/^"/.test(v)) return `200 HTML (${v.replace(/"/g, '')})`;
        if (v === 'mav') return `200 HTML (${(body.match(/new ModelAndView\("([^"]+)"\)/) || [])[1]})`;
        const helper = v.match(/^(\w+)\(/); // gọi hàm phụ trong cùng lớp -> lấy chuỗi return của hàm đó
        if (helper) { const hb = block(text, text.search(new RegExp(`private\\s+String\\s+${helper[1]}\\s*\\(`))); const hv = (hb.match(/return\s+"([^"]+)"/) || [])[1]; if (hv) return `200 HTML (${hv})`; }
        if (/@ResponseBody/.test(sig + text.slice(Math.max(0, m.index - 10), m.index + 200))) return '200 JSON';
        return v;
      });
      if (/@ResponseBody/.test(text.slice(m.index, m.index + m[0].length + 80))) outcomes.splice(0, outcomes.length, '200 JSON');
      if (/throw new RuntimeException/.test(body)) outcomes.push('ném RuntimeException (cố ý gây lỗi 500)');
      const views = [...new Set(outcomes.map((o) => (o.match(/^200 HTML \(([^)]+)\)/) || [])[1]).filter(Boolean))];
      const redirects = [...new Set(outcomes.map((o) => (o.match(/^302 → (\S+)(\s*\+)?/) || []).slice(1)).filter((x) => x.length && x[0])
        .map(([p, plus]) => (plus ? `${p}{id}` : p).replace(/\?.*$/, '')))];
      const writes = /\.(save|saveAndFlush|delete)\w*\(/.test(body) || /updatePetDetails\(/.test(body);
      // thêm bản ghi mới: có ghi CSDL và đường dẫn kết thúc bằng /new (quy ước của project); kiểm lại bằng đo ở runs/ops
      const grows = writes && paths.some((p) => p.endsWith('/new')) && m[1] === 'Post';
      rows.push({ method: m[1].toUpperCase(), paths, handler: `${cls}.${name}`, file: rel(file), params, views, redirects, writes, grows,
        pathVars: [...new Set(paths.flatMap((p) => [...p.matchAll(/\{(\w+)\}/g)].map((x) => x[1])))],
        form: form[0] || null, outcomes: [...new Set(outcomes)], rejects: rejects(body),
        excluded: /throw new RuntimeException/.test(body) });
    }
  }
  return rows.sort((a, b) => a.paths[0].localeCompare(b.paths[0]) || a.method.localeCompare(b.method));
}

// ràng buộc trường của form: chú thích trên field (đi theo lớp cha) + Validator riêng
function fields(cls) {
  const out = [];
  for (let c = cls; c && classes[c]; c = classes[c].parent) {
    for (const m of classes[c].text.matchAll(/((?:\s*@\w+(?:\([^)]*\))?\s*)+)\s*private\s+(?:final\s+)?([\w<>]+)\s+(\w+)\s*(?:=|;)/g)) {
      const ann = [...m[1].matchAll(/@(\w+)(?:\(([^)]*)\))?/g)]
        .filter((a) => /NotBlank|NotNull|Size|Pattern|DateTimeFormat|Past|Future|Min|Max|Email|Digits/.test(a[1]))
        .map((a) => `@${a[1]}${a[2] ? `(${a[2].replace(/,?\s*message\s*=\s*"[^"]*"/, '')})` : ''}`);
      if (/^(List|Set|Collection)</.test(m[2]) || m[3] === 'id') continue;
      out.push({ field: m[3], type: m[2], declaredIn: c, rules: ann });
    }
  }
  return out;
}
function validators() {
  return Object.entries(classes).filter(([, c]) => /implements Validator/.test(c.text))
    .map(([n, c]) => ({ validator: n, rules: rejects(block(c.text, c.text.indexOf('public void validate')), constants(c.text)),
      maxName: (c.text.match(/MAX_NAME_LENGTH\s*=\s*(\d+)/) || [])[1] }));
}
function formatters() {
  return Object.entries(classes).filter(([, c]) => /implements Formatter<(\w+)>/.test(c.text))
    .map(([n, c]) => ({ formatter: n, type: c.text.match(/implements Formatter<(\w+)>/)[1],
      parseBy: /getName\(\),\s*text/.test(c.text) ? 'tên (name)' : '?' }));
}
// các đặc điểm ảnh hưởng hiệu năng (đọc từ mã, không đoán)
function perfFacts() {
  const f = [];
  for (const [n, c] of Object.entries(classes)) {
    for (const m of c.text.matchAll(/@Cacheable\("(\w+)"\)\s*([\w<>, ]+)\s+(\w+)\(([^)]*)\)/g))
      f.push(`Bộ nhớ đệm \`@Cacheable("${m[1]}")\` trên \`${n}.${m[3]}(${m[4]})\` (${rel(c.file)}).`);
    for (const m of c.text.matchAll(/@(OneToMany|ManyToMany|ManyToOne)\(([^)]*)\)[\s\S]{0,200}?private\s+(?:final\s+)?([\w<>]+)\s+(\w+)/g))
      if (/EAGER/.test(m[2])) f.push(`\`${n}.${m[4]}\` (${m[3]}) nạp kiểu EAGER: mỗi lần nạp ${n} là nạp luôn toàn bộ ${m[4]}.`);
    for (const m of c.text.matchAll(/int\s+(?:pageSize|PAGE_SIZE)\s*=\s*(\d+)/g)) f.push(`\`${n}\`: ${m[1]} dòng / trang.`);
  }
  const props = read(join(RES, 'application.properties'));
  for (const k of ['spring.jpa.open-in-view', 'spring.jpa.properties.hibernate.default_batch_fetch_size', 'database'])
    { const v = props.match(new RegExp(`^${k.replace(/\./g, '\\.')}=(.*)$`, 'm')); if (v) f.push(`\`${k}=${v[1]}\` (application.properties).`); }
  for (const k of ['server.tomcat', 'spring.datasource.hikari'])
    if (!props.includes(k)) f.push(`Không cấu hình \`${k}.*\` → dùng mặc định của Spring Boot.`);
  return f;
}

// ---------------------------------------------------------------- đồ thị chuyển trang (giống CFG bên Ceres)
// nút = endpoint; cạnh A→B nếu trang HTML mà A trả về có liên kết / form dẫn tới B, hoặc A chuyển hướng (302) tới B
function templates() {
  const dir = join(RES, 'templates');
  const out = {};
  for (const f of walk(dir).filter((x) => x.endsWith('.html'))) {
    const t = read(f), links = [];
    for (const m of t.matchAll(/th:href="@\{([^"]*)\}"/g)) if (!m[1].includes('${link}')) links.push({ kind: 'liên kết', url: m[1], method: 'GET' });
    for (const m of t.matchAll(/<form\b([^>]*)>/g)) {
      const a = m[1].match(/th:action="@\{([^"]*)\}"/), post = /method="post"/i.test(m[1]);
      if (a || post) links.push({ kind: post ? 'gửi form' : 'form tìm kiếm', url: a ? a[1] : '.', method: post ? 'POST' : 'GET' });
    }
    for (const m of t.matchAll(/menuItem \('([^']+)'/g)) links.push({ kind: 'menu', url: m[1], method: 'GET' });
    out[relative(dir, f).replace(/\\/g, '/').replace(/\.html$/, '')] = { links, layout: /fragments\/layout :: layout/.test(t) };
  }
  return out;
}
const sample = (p, pair = [1, 1]) => p.replace('{ownerId}', pair[0]).replace('{petId}', pair[1]).replace(/\{\w+\}/g, '1');
function resolveLink(url, base) {
  let u = url.replace(/'\s*\+.*$/, '').replace(/__\$\{[^}]*\}__/g, '1').replace(/\$\{[^}]*\}/g, '1').replace(/'/g, '').split('?')[0];
  if (u === '.') return base;
  if (!u.startsWith('/')) u = base.replace(/[^/]*$/, '') + u;
  return u || '/';
}
function graph(eps) {
  const T = templates(), layoutLinks = (T['fragments/layout'] || { links: [] }).links;
  const find = (method, path) => eps.find((e) => e.method === method && e.regex.some((r) => new RegExp(r).test(path)));
  const id = (e) => `${e.method} ${e.paths[0]}`;
  const edges = [];
  for (const a of eps) {
    const base = sample(a.paths[0]);
    const views = a.method === 'POST' && a.redirects.length ? [] : a.views; // POST có chuyển hướng: trang form chỉ hiện lại khi lỗi
    for (const v of views) {
      const t = T[v];
      if (!t) continue;
      for (const l of [...t.links, ...(t.layout ? layoutLinks : [])]) {
        const b = find(l.method, resolveLink(l.url, base));
        if (b && b !== a) edges.push({ from: id(a), to: id(b), kind: l.kind });
      }
    }
    for (const r of a.redirects) {
      const b = find('GET', sample(r));
      if (b && b !== a) edges.push({ from: id(a), to: id(b), kind: a.method === 'POST' ? 'chuyển hướng sau khi gửi' : 'chuyển hướng' });
    }
  }
  const merged = new Map(); // cùng cặp (từ, tới) có nhiều cách đi -> gộp nhãn
  for (const e of edges) { const k = `${e.from}|${e.to}`, o = merged.get(k); if (!o) merged.set(k, { ...e }); else if (!o.kind.split(', ').includes(e.kind)) o.kind += `, ${e.kind}`; }
  const uniq = [...merged.values()];
  // BFS từ trang chủ: đường đi ngắn nhất tới từng thao tác (số lần bấm)
  const start = 'GET /', prev = { [start]: null }, q = [start];
  while (q.length) { const x = q.shift(); for (const e of uniq.filter((y) => y.from === x)) if (!(e.to in prev)) { prev[e.to] = x; q.push(e.to); } }
  const pathTo = (n) => { if (!(n in prev)) return null; const p = []; for (let x = n; x; x = prev[x]) p.unshift(x); return p; };
  for (const e of eps) e.navPath = pathTo(id(e));
  return { edges: uniq, nodes: eps.map(id) };
}

// ---------------------------------------------------------------- liệt kê bằng Actuator (ứng dụng tự khai báo) để đối chiếu với đọc mã
async function mappings() {
  const j = await (await fetch(`${BASE}/actuator/mappings`)).json();
  const ds = Object.values(j.contexts)[0].mappings.dispatcherServlets.dispatcherServlet;
  return ds.filter((m) => m.details?.handlerMethod?.className?.includes('samples.petclinic'))
    .flatMap((m) => m.details.requestMappingConditions.methods.flatMap((meth) => m.details.requestMappingConditions.patterns.map((p) =>
      ({ method: meth, path: p, handler: `${m.details.handlerMethod.className.split('.').pop()}.${m.details.handlerMethod.name}` }))));
}

// ---------------------------------------------------------------- lọc và phân loại thao tác (giống lọc unit kiểm thử được bên Ceres)
function classify(eps, probed, ops) {
  return eps.map((e) => {
    const cases = (probed?.cases || []).filter((c) => c.method === e.method && e.regex.some((r) => new RegExp(r).test(c.path)));
    const ok = cases.filter((c) => c.status < 400);
    const rep = cases.filter((c) => /lặp lại|trùng tên/.test(c.note));
    const repeatable = e.method === 'GET' ? true : rep.length ? rep.every((c) => c.status === 302) : null;
    const cost = ops?.cost?.[e.handler];
    const reasons = [];
    let verdict;
    if (e.excluded) { verdict = 'Loại'; reasons.push('cố ý ném ngoại lệ (trang minh hoạ lỗi)'); }
    else {
      if (!e.navPath) reasons.push('không có liên kết nào trên giao diện dẫn tới (chỉ gọi trực tiếp)');
      if (e.pathVars.length) reasons.push(`cần ${e.pathVars.join(', ')} có trong dữ liệu mẫu (id sai → 500)`);
      if (e.writes && !e.grows) reasons.push('ghi đè bản ghi có sẵn');
      if (e.grows) reasons.push('mỗi lần gửi thêm 1 bản ghi → dữ liệu tăng dần');
      if (repeatable === false) reasons.push(`gửi lại cùng dữ liệu bị từ chối (${rep.map((c) => c.note).join(', ')}) → mỗi lần phải đổi dữ liệu`);
      if (e.form) reasons.push(`phải gửi đủ trường form ${e.form}; sai thì trả 200 (không phải 4xx)`);
      const gr = ops?.growth, f1 = (x) => x.toFixed(1).replace('.', ',');
      if (gr?.slopeMsPer1000) {
        const match = (u) => e.regex.some((r) => new RegExp(r).test(u));
        if (e.method === 'POST' && match(gr.post.url)) reasons.push(`đo: mỗi 1000 lịch khám thêm cho 1 chủ làm trang của chủ đó chậm thêm ~${f1(gr.slopeMsPer1000[gr.probe[0]])} ms (p50)`);
        for (const u of gr.probe) if (e.method === 'GET' && match(u) && gr.slopeMsPer1000[u] > 2) reasons.push(`đo: chậm dần khi chủ có thêm lịch khám (+${f1(gr.slopeMsPer1000[u])} ms p50 / 1000 lịch khám)`);
      }
      verdict = !e.navPath || e.writes || repeatable === false ? 'Có điều kiện' : 'Đưa vào';
    }
    return { op: `${e.method} ${e.paths[0]}`, handler: e.handler, kind: e.method === 'GET' ? 'đọc' : 'ghi', ids: e.pathVars,
      grows: e.grows, repeatable, steps: e.navPath ? e.navPath.length - 1 : null, cost, okStatus: [...new Set(ok.map((c) => c.status))], verdict, reasons };
  });
}

// ---------------------------------------------------------------- dữ liệu mẫu (data.sql + schema.sql)
function seed() {
  const schema = read(join(RES, 'db/h2/schema.sql'));
  const cols = {};
  for (const m of schema.matchAll(/CREATE TABLE (\w+) \(([\s\S]*?)\);/g))
    cols[m[1]] = m[2].split('\n').map((l) => l.trim().split(/\s+/)[0]).filter((c) => c && !/^(PRIMARY|FOREIGN|CONSTRAINT)$/i.test(c));
  const tables = {};
  for (const m of read(join(RES, 'db/h2/data.sql')).matchAll(/INSERT INTO (\w+) VALUES \((.*)\);/g)) {
    const vals = [...m[2].matchAll(/'([^']*)'|([^,\s][^,]*)/g)].map((v) => (v[1] !== undefined ? v[1] : v[2].trim()));
    const rows = (tables[m[1]] ??= []);
    const row = Object.fromEntries(cols[m[1]].map((c, i) => [c, vals[i]]));
    if (row.id === 'default') row.id = rows.length + 1;
    rows.push(row);
  }
  const t = tables;
  const typeName = (id) => t.types.find((x) => +x.id === +id).name;
  const pets = t.pets.map((p) => ({ id: +p.id, name: p.name, type: typeName(p.type_id), birthDate: p.birth_date, ownerId: +p.owner_id,
    visits: t.visits.filter((v) => +v.pet_id === +p.id).length }));
  const owners = t.owners.map((o) => ({ id: +o.id, name: `${o.first_name} ${o.last_name}`, lastName: o.last_name, city: o.city,
    petIds: pets.filter((p) => p.ownerId === +o.id).map((p) => p.id) }));
  const byLast = {};
  for (const o of owners) (byLast[o.lastName] ??= []).push(o.id);
  const vets = t.vets.map((v) => ({ id: +v.id, name: `${v.first_name} ${v.last_name}`,
    specialties: t.vet_specialties.filter((s) => +s.vet_id === +v.id).map((s) => t.specialties.find((x) => +x.id === +s.specialty_id).name) }));
  return { owners, pets, vets, types: t.types.map((x) => x.name), visits: t.visits.length, byLastName: byLast,
    pairs: pets.map((p) => [p.ownerId, p.id]) };
}

// ---------------------------------------------------------------- thăm dò ứng dụng đang chạy
// cổng chuyển tiếp của Docker Desktop đôi khi chưa sẵn sàng ngay sau khi container "healthy" -> thử lại
async function fetch(url, opt) {
  for (let k = 0; ; k++) {
    try { return await globalThis.fetch(url, opt); } catch (e) { if (k >= 10) throw e; await new Promise((r) => setTimeout(r, 1000)); }
  }
}
async function probe(data) {
  console.log('Khởi động lại PetClinic để dữ liệu về ban đầu ...');
  const up = sh('docker compose up -d --force-recreate --wait petclinic');
  if (up.status !== 0) throw new Error(up.stderr);
  const today = sh('docker exec petclinic date -u +%F').stdout.trim();
  const plus = (d, n) => new Date(Date.parse(d) + n * 86400e3).toISOString().slice(0, 10);
  const pair = data.pairs[0], wrong = data.pairs.find((p) => p[0] !== pair[0]);
  const single = Object.entries(data.byLastName).find(([, ids]) => ids.length === 1);
  const multi = Object.entries(data.byLastName).find(([, ids]) => ids.length > 1);
  const cases = [
    ['GET', '/'], ['GET', '/owners/find'], ['GET', '/owners/new'], ['GET', '/owners'], ['GET', '/owners?lastName='],
    ['GET', `/owners?lastName=${multi[0]}`], ['GET', `/owners?lastName=${single[0]}`], ['GET', '/owners?lastName=Khongco'],
    ['GET', '/owners?page=2'], ['GET', '/owners?page=99'], ['GET', `/owners/${pair[0]}`], ['GET', '/owners/999'],
    ['GET', `/owners/${pair[0]}/edit`], ['GET', `/owners/${pair[0]}/pets/new`], ['GET', `/owners/${pair[0]}/pets/${pair[1]}/edit`],
    ['GET', `/owners/${pair[0]}/pets/${pair[1]}/visits/new`], ['GET', `/owners/${pair[0]}/pets/${wrong[1]}/visits/new`],
    ['GET', '/vets.html'], ['GET', '/vets.html?page=2'], ['GET', '/vets.html?page=99'], ['GET', '/vets'], ['GET', '/oups'],
    ['POST', `/owners/${pair[0]}/pets/${pair[1]}/visits/new`, { date: plus(today, 1), description: 'kham dinh ky' }, 'ngày = mai'],
    ['POST', `/owners/${pair[0]}/pets/${pair[1]}/visits/new`, { date: plus(today, 1), description: 'kham dinh ky' }, 'lặp lại'],
    ['POST', `/owners/${pair[0]}/pets/${pair[1]}/visits/new`, { date: today, description: 'kham dinh ky' }, 'ngày = hôm nay'],
    ['POST', `/owners/${pair[0]}/pets/${pair[1]}/visits/new`, { date: plus(today, 1), description: '' }, 'thiếu mô tả'],
    ['POST', '/owners/new', { firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi', city: 'Ha Noi', telephone: '0912345678' }, 'hợp lệ'],
    ['POST', '/owners/new', { firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi', city: 'Ha Noi', telephone: '0912345678' }, 'lặp lại'],
    ['POST', '/owners/new', { firstName: 'An', lastName: 'Nguyen', address: '1 Le Loi', city: 'Ha Noi', telephone: '12345' }, 'SĐT 5 số'],
    ['POST', `/owners/${pair[0]}/pets/new`, { name: 'Probe', birthDate: '2020-01-01', type: data.types[0] }, 'hợp lệ'],
    ['POST', `/owners/${pair[0]}/pets/new`, { name: 'Probe', birthDate: '2020-01-01', type: data.types[0] }, 'trùng tên'],
    ['POST', `/owners/${pair[0]}/edit`, { firstName: 'George', lastName: 'Franklin', address: '110 W. Liberty St.', city: 'Madison', telephone: '6085551023' }, 'hợp lệ'],
    ['POST', `/owners/${pair[0]}/edit`, { firstName: 'George', lastName: 'Franklin', address: '110 W. Liberty St.', city: 'Madison', telephone: '6085551023' }, 'lặp lại'],
    ['POST', `/owners/${pair[0]}/pets/${pair[1]}/edit`, { name: 'Leo', birthDate: '2010-09-07', type: data.types[0] }, 'hợp lệ'],
    ['POST', `/owners/${pair[0]}/pets/${pair[1]}/edit`, { name: 'Leo', birthDate: '2010-09-07', type: data.types[0] }, 'lặp lại'],
    ['POST', `/owners/${pair[0]}/pets/${pair[1]}/edit`, { name: 'Leo', birthDate: plus(today, 30), type: data.types[0] }, 'ngày sinh tương lai'],
  ];
  const out = [];
  for (const [method, path, form, note] of cases) {
    const r = await fetch(BASE + path, { method, redirect: 'manual',
      ...(form ? { body: new URLSearchParams(form), headers: { 'content-type': 'application/x-www-form-urlencoded' } } : {}) });
    const body = await r.text();
    out.push({ method, path, form: form || null, note: note || '', status: r.status, bytes: body.length,
      location: (r.headers.get('location') || '').replace(BASE, '').replace(/;jsessionid=\w+/, ''),
      type: (r.headers.get('content-type') || '').split(';')[0] });
  }
  console.log('Khởi động lại PetClinic lần nữa (bỏ dữ liệu vừa ghi khi thăm dò) ...');
  sh('docker compose up -d --force-recreate --wait petclinic');
  return { today, cases: out };
}

async function runtime() {
  const j = async (m) => (await (await fetch(`${BASE}/actuator/metrics/${m}`)).json());
  const val = async (m) => (await j(m)).measurements[0].value;
  const tags = async (m, tag) => ((await j(m)).availableTags.find((t) => t.tag === tag) || {}).values;
  const ins = sh('docker inspect petclinic --format "{{.HostConfig.NanoCpus}} {{.HostConfig.Memory}} {{.Config.Image}}"').stdout.trim().split(' ');
  return { cpus: +ins[0] / 1e9, memMiB: +ins[1] / 1048576, image: ins[2],
    jvmCpus: await val('system.cpu.count'), heapMaxMiB: Math.round((await val('jvm.memory.max?tag=area:heap')) / 1048576),
    jvm: (await tags('jvm.info', 'version'))[0], gc: await tags('jvm.memory.max', 'id'),
    hikariMax: await val('hikaricp.connections.max'), threads: await val('jvm.threads.live') };
}

function host() {
  const ps = sh('powershell -NoProfile -Command "(Get-CimInstance Win32_Processor).Name; (Get-CimInstance Win32_Processor).NumberOfCores; (Get-CimInstance Win32_Processor).NumberOfLogicalProcessors; [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB,1)"').stdout.trim().split(/\r?\n/);
  const di = sh('docker info --format "{{.ServerVersion}}|{{.NCPU}}|{{.MemTotal}}"').stdout.trim().split('|');
  const cfg = JSON.parse(sh('docker compose --profile tools config --format json').stdout);
  const k6 = cfg.services.k6;
  return { cpu: ps[0], cores: +ps[1], threads: +ps[2], ramGB: +ps[3], docker: di[0], vmCpus: +di[1], vmMemGiB: +(di[2] / 1073741824).toFixed(1),
    k6: { image: k6.image, cpus: +k6.cpus, memMiB: Math.round(k6.mem_limit / 1048576) } };
}

// ---------------------------------------------------------------- ghép thành markdown
const code = (s) => `\`${s}\``;
function mdEndpoints(eps, fl, val, fmt) {
  let s = '| Phương thức | Đường dẫn | Tham số | Kết quả có thể (đọc từ lệnh return) | Xử lý tại |\n|---|---|---|---|---|\n';
  for (const e of eps) s += `| ${e.method} | ${e.paths.map(code).join(', ')}${e.excluded ? ' **(không dùng)**' : ''} | ${[...e.pathVars, ...e.params].join(', ') || '–'} | ${e.outcomes.join('; ')} | ${e.handler} |\n`;
  s += '\nTrường của form gửi lên (POST), lấy từ chú thích trên entity, Validator và lệnh `rejectValue` trong controller:\n';
  for (const [form, list] of Object.entries(fl)) {
    s += `\n- **${form}** (dùng ở ${eps.filter((e) => e.form === form).map((e) => `${e.method} ${code(e.paths[0])}`).join(', ')}):\n`;
    for (const f of list) s += `  - ${code(f.field)} (${f.type}) ${f.rules.join(' ') || ''}\n`;
    for (const v of val.filter((x) => form === 'Pet' && x.validator === 'PetValidator'))
      for (const r of v.rules) s += `  - ${v.validator}: ${code(r.field)} bị từ chối (${r.code}) khi ${code(r.when || '?')}${r.code === 'size' ? ` (tối đa ${v.maxName} ký tự)` : ''}\n`;
    for (const e of eps.filter((x) => x.form === form)) for (const r of e.rejects)
      s += `  - ${e.handler}: ${code(r.field)} bị từ chối (${r.code}) khi ${code(r.when || '?')}\n`;
  }
  for (const f of fmt) s += `\n- ${code(f.type)} trong form được gửi bằng **${f.parseBy}** (${f.formatter}).`;
  s += '\n- Khi form không hợp lệ, ứng dụng trả lại trang form với mã 200 (không phải 4xx), nên phải kiểm cả mã 302 khi gửi thành công.';
  return s;
}
function mdData(d) {
  let s = `CSDL H2 trong bộ nhớ, nạp lại từ \`db/h2/data.sql\` mỗi lần khởi động: ${d.owners.length} chủ nuôi, ${d.pets.length} thú cưng, ${d.vets.length} bác sĩ, ${d.visits} lịch khám, ${d.types.length} loại thú (${d.types.join(', ')}).\n\n`;
  s += '| Id chủ | Họ tên | Thú cưng (id: tên, loại, số lịch khám) |\n|---|---|---|\n';
  for (const o of d.owners) s += `| ${o.id} | ${o.name} | ${o.petIds.map((id) => { const p = d.pets.find((x) => x.id === id); return `${p.id}: ${p.name}, ${p.type}, ${p.visits}`; }).join('; ')} |\n`;
  s += `\nCặp (id chủ, id thú) hợp lệ cho đường dẫn lịch khám: ${d.pairs.map((p) => `(${p})`).join(' ')}. Thú phải thuộc đúng chủ.\n`;
  s += `\nTìm theo họ (\`/owners?lastName=\`, tìm theo tiền tố, không phân biệt hoa thường): ${Object.entries(d.byLastName).map(([k, v]) => `${k} → ${v.length === 1 ? `1 người (id ${v})` : `${v.length} người (id ${v.join(', ')})`}`).join('; ')}. Để trống → cả ${d.owners.length} người.\n`;
  s += `\nBác sĩ: ${d.vets.map((v) => `${v.name}${v.specialties.length ? ` (${v.specialties.join(', ')})` : ''}`).join('; ')}.`;
  return s;
}
function mdProbe(p) {
  let s = `Công cụ gửi thử từng request tới ứng dụng vừa khởi động lại (1 lần mỗi request, không phải phép đo). Ngày hiện tại của container (UTC): **${p.today}**.\n\n`;
  s += '| Request | Dữ liệu gửi | Mã | Chuyển tới | Loại | Byte |\n|---|---|---|---|---|---|\n';
  for (const c of p.cases) s += `| ${c.method} ${code(c.path)} | ${c.form ? `${c.note}: ${code(new URLSearchParams(c.form).toString())}` : '–'} | ${c.status} | ${c.location || '–'} | ${c.type || '–'} | ${c.bytes} |\n`;
  return s;
}
function mdEnv(h, r) {
  return `- Máy chủ ứng dụng: container \`petclinic\` (image \`${r.image}\`), giới hạn **${r.cpus} vCPU, ${r.memMiB} MiB RAM** (docker inspect). JVM ${r.jvm} thấy ${r.jvmCpus} CPU, heap tối đa ${r.heapMaxMiB} MiB, bộ thu gom rác ${r.gc.includes('Tenured Gen') ? 'Serial' : r.gc.some((x) => x.startsWith('G1')) ? 'G1' : r.gc.some((x) => x.startsWith('PS ')) ? 'Parallel' : '?'} (suy ra từ tên vùng nhớ heap: ${r.gc.filter((x) => !/CodeHeap|Metaspace|Class Space/.test(x)).join(', ')}). Pool kết nối CSDL (HikariCP) tối đa ${r.hikariMax} kết nối. ${r.threads} luồng JVM khi rảnh. (Số liệu đọc từ /actuator/metrics.)
- Máy sinh tải: container \`k6\` (image \`${h.k6.image}\`), giới hạn **${h.k6.cpus} vCPU, ${h.k6.memMiB} MiB RAM** (docker compose config).
- Mạng: mạng nội bộ Docker (bridge) giữa 2 container, không giới hạn băng thông.
- Máy vật lý (máy mốc): ${h.cpu}, ${h.cores} lõi / ${h.threads} luồng, ${h.ramGB} GB RAM; Docker ${h.docker}, máy ảo Docker ${h.vmCpus} CPU / ${h.vmMemGiB} GiB. Hai container bị giới hạn tài nguyên nên kết quả ít phụ thuộc máy vật lý.`;
}
function mdBaseline() {
  const b = join(ROOT, 'runs/baseline/result.md'), s = join(ROOT, 'runs/step/result.md');
  const strip = (t) => t.replace(/^# .*\n+/, '').replace(/^date:[\s\S]*?\n\n/m, '');
  const base = existsSync(b) ? `Đo nền: 1 người dùng ảo (k6), làm nóng 60 s rồi đo 120 s, mỗi vòng 10 thao tác rồi nghỉ 1 s; 3 lần, mỗi lần khởi động lại ứng dụng; lấy trung vị.\n\n${strip(read(b))}` : '(chưa có – chạy tools/run_baseline.sh)';
  const step = existsSync(s) ? `Đo bậc thang sơ bộ (1 lần, chưa lặp lại): mô hình tải mở, mỗi yêu cầu chọn ngẫu nhiên 1 trong 10 thao tác của đo nền.\n\n${strip(read(s))}` : '(chưa có – chạy tools/run_step.sh)';
  return { base, step };
}

// ---------------------------------------------------------------- chạy
const eps = endpoints();
const forms = [...new Set(eps.map((e) => e.form).filter(Boolean))];
const fl = Object.fromEntries(forms.map((f) => [f, fields(f)]));
const val = validators(), fmt = formatters(), perf = perfFacts(), data = seed();
const commit = sh('git -C .. log -1 --format="%H %cs" -- src pom.xml').stdout.trim().split(' ');
const pom = read(join(SRC, 'pom.xml'));
const app = { repo: 'https://github.com/spring-projects/spring-petclinic', commit: commit[0], date: commit[1],
  springBoot: pom.match(/spring-boot-starter-parent<\/artifactId>\s*<version>([^<]+)/)[1], java: pom.match(/<java.version>([^<]+)/)[1] };
let probed = null, rt = null, hs = null;
if (PROBE) { probed = await probe(data); rt = await runtime(); hs = host(); }
const { base, step } = mdBaseline();

// biểu thức nhận diện từng đường dẫn (Phase 4 dùng để kiểm kịch bản LLM có bịa endpoint không)
for (const e of eps) e.regex = e.paths.map((p) => `^${p.replace(/\./g, '\\.').replace(/\{\w+\}/g, '\\d+')}(\\?.*)?$`);
// kiểm chéo: mã trạng thái gửi thử có nằm trong các kết quả đọc từ mã không; endpoint nào chưa được thử
let check = '';
if (probed) {
  const bad = [], hit = new Set();
  for (const c of probed.cases) {
    const e = eps.find((x) => x.method === c.method && x.regex.some((r) => new RegExp(r).test(c.path)));
    if (!e) { bad.push(`${c.method} ${c.path}: không khớp endpoint nào`); continue; }
    hit.add(e);
    const ok = e.outcomes.some((o) => o.startsWith(String(c.status))) || (c.status === 500 && (e.excluded || /999|\/pets\/\d+\/visits/.test(c.path)));
    if (!ok) bad.push(`${c.method} ${c.path}: trả ${c.status}, mã nguồn chỉ có ${e.outcomes.join(' / ')}`);
  }
  const miss = eps.filter((e) => !hit.has(e)).map((e) => `${e.method} ${e.paths[0]}`);
  check = `\n\nKiểm chéo mã nguồn ↔ gửi thử: ${probed.cases.length - bad.length}/${probed.cases.length} request có mã trạng thái đúng như đọc từ mã` +
    `${bad.length ? ` (lệch: ${bad.join('; ')})` : ''}; ${eps.length - miss.length}/${eps.length} endpoint đã được gửi thử${miss.length ? ` (chưa thử: ${miss.join(', ')})` : ''}.` +
    ' Id không tồn tại hoặc thú không thuộc chủ → ứng dụng ném IllegalArgumentException và trả **500** (bị tính là lỗi khi đo).';
}

// bước 1: đối chiếu danh sách endpoint đọc từ mã với danh sách ứng dụng tự khai báo qua Actuator
let mapCheck = null;
if (probed) {
  const am = await mappings();
  const key = (m, p) => `${m} ${p}`;
  const fromCode = new Set(eps.flatMap((e) => e.paths.map((p) => key(e.method, p))));
  const fromAct = new Set(am.map((x) => key(x.method, x.path)));
  mapCheck = { actuator: am.length, code: fromCode.size, onlyCode: [...fromCode].filter((k) => !fromAct.has(k)), onlyActuator: [...fromAct].filter((k) => !fromCode.has(k)) };
}
// bước 3: đồ thị chuyển trang; bước 2: phân loại (dùng cả số đo bước 4 nếu đã chạy tools/ops.mjs)
const g = graph(eps);
const opsPath = join(ROOT, 'runs/ops/result.json');
const opsRes = existsSync(opsPath) ? JSON.parse(read(opsPath)) : null;
const cls = classify(eps, probed, opsRes);

function mdOps() {
  const f2 = (x) => (x == null ? '–' : x.toFixed(2).replace('.', ','));
  let s = mapCheck ? `Danh sách thao tác lấy từ 2 nguồn độc lập: đọc mã nguồn (${mapCheck.code}) và \`/actuator/mappings\` của ứng dụng đang chạy (${mapCheck.actuator}). ` +
    (mapCheck.onlyCode.length + mapCheck.onlyActuator.length ? `Lệch: chỉ có trong mã ${mapCheck.onlyCode.join(', ') || '–'}; chỉ có trong Actuator ${mapCheck.onlyActuator.join(', ') || '–'}.` : '**Khớp hoàn toàn.**') + '\n\n' : '';
  s += 'Công cụ phân loại từng thao tác theo các tiêu chí: đọc hay ghi; cần id hợp lệ không; gửi lặp lại cùng dữ liệu có còn thành công không (gửi thử 2 lần); có thêm bản ghi mới không; có liên kết trên giao diện không (đồ thị chuyển trang); chi phí xử lý (đo 1 người dùng, không nghỉ).\n\n';
  s += '| Thao tác | Đọc / ghi | Số bước từ trang chủ | Lặp lại được | Thêm bản ghi | Chi phí p50 / p95 (ms) | Kết luận | Lý do |\n|---|---|---|---|---|---|---|---|\n';
  for (const c of cls) s += `| ${c.op} | ${c.kind} | ${c.steps ?? 'không có liên kết'} | ${c.repeatable == null ? '–' : c.repeatable ? 'có' : '**không**'} | ${c.grows ? 'có' : 'không'} | ${c.cost ? `${f2(c.cost.med)} / ${f2(c.cost.p95)}` : '–'} | **${c.verdict}** | ${c.reasons.join('; ') || '–'} |\n`;
  const n = (v) => cls.filter((c) => c.verdict === v).length;
  s += `\nTổng: ${n('Đưa vào')} đưa vào, ${n('Có điều kiện')} có điều kiện, ${n('Loại')} loại.`;
  if (opsRes) s += `\n\n### Số đo chi phí và dữ liệu phình ra\n\n${read(join(ROOT, 'runs/ops/result.md')).replace(/^# .*\n+/, '').replace(/^## /gm, '#### ')}`;
  else s += '\n\n(Chưa có số đo chi phí – chạy `node tools/ops.mjs` rồi chạy lại script này.)';
  return s;
}
function mdFlows() {
  let s = 'Công cụ đọc liên kết (`th:href`), form (`th:action`, `method="post"`) và menu chung trong các template Thymeleaf, ghép với trang mà mỗi endpoint trả về và lệnh chuyển hướng (302) trong controller. Nút = thao tác, cạnh = người dùng đi được từ thao tác này sang thao tác kia.\n\n';
  s += '| Từ | Tới | Bằng |\n|---|---|---|\n';
  const menu = g.edges.filter((e) => e.kind === 'menu');
  for (const e of g.edges.filter((x) => x.kind !== 'menu')) s += `| ${e.from} | ${e.to} | ${e.kind} |\n`;
  s += `\nNgoài ra mọi trang dùng khung chung đều có menu tới: ${[...new Set(menu.map((e) => e.to))].join(', ')}.\n\n`;
  s += 'Đường đi ngắn nhất từ trang chủ tới từng thao tác (giống liệt kê đường đi trên đồ thị dòng điều khiển):\n\n| Thao tác | Số bước | Đường đi |\n|---|---|---|\n';
  for (const e of eps) s += `| ${e.method} ${e.paths[0]} | ${e.navPath ? e.navPath.length - 1 : '–'} | ${e.navPath ? e.navPath.join(' → ') : '**không đi tới được từ giao diện**'} |\n`;
  return s;
}

const S = {
  APP: `Spring PetClinic (${app.repo}, commit ${app.commit.slice(0, 7)}, ${app.date}): ứng dụng web quản lý phòng khám thú y, Spring Boot ${app.springBoot}, Java ${app.java}, giao diện HTML (Thymeleaf), cổng 8080.\n\nĐặc điểm ảnh hưởng hiệu năng (công cụ đọc từ mã nguồn):\n${perf.map((x) => `- ${x}`).join('\n')}`,
  ENDPOINTS: mdEndpoints(eps, fl, val, fmt) + (probed ? `\n\n### Kết quả gửi thử\n\n${mdProbe(probed)}${check}` : ''),
  OPS: mdOps(),
  FLOWS: mdFlows(),
  DATA: mdData(data),
  ENV: rt ? mdEnv(hs, rt) : '(chạy lại không có --no-probe để lấy số liệu hạ tầng)',
  BASELINE: base,
  STEP: step,
};
mkdirSync(join(ROOT, 'context'), { recursive: true });
writeFileSync(join(ROOT, 'context/context.json'), JSON.stringify({ generated: new Date().toISOString(), app, endpoints: eps, forms: fl,
  validators: val, formatters: fmt, perf, data, probe: probed, runtime: rt, host: hs, mappings: mapCheck, graph: g, classification: cls }, null, 1));
const titles = { APP: 'Ứng dụng', ENDPOINTS: 'Endpoint và form', OPS: 'Phân loại thao tác', FLOWS: 'Đồ thị chuyển trang',DATA: 'Dữ liệu có sẵn', ENV: 'Hạ tầng đo', BASELINE: 'Số đo nền', STEP: 'Đo bậc thang sơ bộ' };
writeFileSync(join(ROOT, 'context/context.md'), `# Ngữ cảnh do công cụ thu thập (${new Date().toISOString().slice(0, 16)}Z)\n\n` +
  Object.entries(S).map(([k, v]) => `## ${titles[k]}\n\n${v}\n`).join('\n'));
let prompt = read(join(ROOT, 'prompts/master_prompt.md'));
for (const [k, v] of Object.entries(S)) prompt = prompt.replace(`{{${k}}}`, v);
const left = prompt.match(/\{\{\w+\}\}/g);
mkdirSync(join(ROOT, 'runs'), { recursive: true });
writeFileSync(join(ROOT, 'runs/prompt.md'), prompt);
console.log(`context/context.md, context/context.json, runs/prompt.md (${prompt.length} ký tự)${left ? `; còn chỗ chưa điền: ${left}` : ''}`);
console.log(`${eps.length} endpoint, ${forms.length} form, ${data.owners.length} chủ / ${data.pets.length} thú${probed ? `, ${probed.cases.length} request thăm dò` : ''}`);
