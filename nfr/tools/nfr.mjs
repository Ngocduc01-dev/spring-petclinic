#!/usr/bin/env node
// Quy trình kiểm thử phi chức năng bằng LLM (giống cách làm unit test với Ceres):
//   công cụ lấy dữ kiện chính xác (endpoint, dữ liệu, hạ tầng, số đo nền)  ->  LLM viết yêu cầu + kịch bản k6
//   ->  công cụ chạy đo trong Docker có giới hạn tài nguyên  ->  công cụ chấm đạt / không đạt.
//
//   node tools/nfr.mjs baseline            # đo nền 1 người dùng  -> runs/baseline/summary.json
//   node tools/nfr.mjs prompt              # ghép prompt          -> runs/prompt.md
//   node tools/nfr.mjs generate [runId]    # gọi Claude           -> runs/<runId>/response.md, load_test.js, criteria.json
//   node tools/nfr.mjs run [runId]         # chạy k6 + đo tài nguyên -> runs/<runId>/summary.json, stats.csv
//   node tools/nfr.mjs evaluate [runId]    # chấm                 -> runs/<runId>/result.md
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUNS = join(ROOT, 'runs');
const SRC = join(ROOT, '..'); // mã nguồn PetClinic nằm ngay gốc repo
const MODEL = 'claude-sonnet-5-5', EFFORT = 'low';
const SYSTEM = 'Bạn là kỹ sư kiểm thử hiệu năng phần mềm. Làm đúng theo yêu cầu trong tin nhắn.';
const [cmd, runId = 'r1'] = process.argv.slice(2);
const RUN = join(RUNS, runId);
const sh = (c, opt = {}) => spawnSync(c, { shell: true, cwd: ROOT, encoding: 'utf8', ...opt });
const env = { SUT_CPUS: process.env.SUT_CPUS || '1', SUT_MEM: process.env.SUT_MEM || '1g',
  LOAD_CPUS: process.env.LOAD_CPUS || '1', LOAD_MEM: process.env.LOAD_MEM || '512m' };
const ENV = { ...process.env, ...env, MSYS_NO_PATHCONV: '1' };

// ---------- khởi động lại ứng dụng (dữ liệu về như ban đầu) và làm nóng JVM
function freshSut() {
  console.log('Khởi động lại petclinic ...');
  let r = sh('docker compose up -d --force-recreate --wait petclinic', { env: ENV });
  if (r.status !== 0) throw new Error(r.stderr);
  console.log('Làm nóng JVM (30 vòng, không tính kết quả) ...');
  r = sh('docker compose run --rm k6 run -q -e ITER=30 -e OUT=/tmp/warm.json /work/tools/baseline.js', { env: ENV });
  if (r.status !== 0) throw new Error(r.stdout + r.stderr);
}

// ---------- ngữ cảnh cho prompt (công cụ lấy, không để LLM đoán)
function endpoints() {
  const files = ['owner/OwnerController.java', 'owner/PetController.java', 'owner/VisitController.java',
    'vet/VetController.java', 'system/WelcomeController.java'];
  const base = join(SRC, 'src/main/java/org/springframework/samples/petclinic');
  const rows = [];
  for (const f of files) {
    const t = readFileSync(join(base, f), 'utf8');
    const prefix = (t.match(/^@RequestMapping\("([^"]+)"\)/m) || [])[1] || '';
    for (const m of t.matchAll(/@(Get|Post)Mapping\(\{?\s*"([^"]+)"/g)) rows.push(`| ${m[1].toUpperCase()} | \`${prefix}${m[2]}\` | ${f} |`);
  }
  return ['| Phương thức | Đường dẫn | File |', '|---|---|---|', ...rows].join('\n') + `

Trường của form (lấy từ ràng buộc trong entity):
- Chủ nuôi (\`/owners/new\`, \`/owners/{ownerId}/edit\`): \`firstName\`, \`lastName\`, \`address\`, \`city\` (bắt buộc), \`telephone\` (đúng 10 chữ số).
- Thú cưng (\`/owners/{ownerId}/pets/new\`): \`name\` (bắt buộc, không trùng tên thú khác của cùng chủ), \`birthDate\` (yyyy-MM-dd, không ở tương lai), \`type\` (tên loại: cat, dog, lizard, snake, bird, hamster).
- Lịch khám (\`/owners/{ownerId}/pets/{petId}/visits/new\`): \`date\` (yyyy-MM-dd), \`description\` (bắt buộc). Thú phải thuộc đúng chủ. Thành công trả về 302 chuyển tới \`/owners/{ownerId}\`.
- \`/owners?lastName=...\`: tìm theo họ; nếu chỉ 1 kết quả thì trả 302 tới trang chi tiết, nhiều kết quả thì trả danh sách 5 dòng/trang (\`page\`).
- \`/vets.html\`: trang HTML 5 bác sĩ/trang; \`/vets\`: trả JSON toàn bộ bác sĩ.`;
}
function data() {
  const sql = readFileSync(join(SRC, 'src/main/resources/db/h2/data.sql'), 'utf8');
  const owners = [...sql.matchAll(/INTO owners VALUES \(default, '([^']+)', '([^']+)'/g)].map((m, i) => `${i + 1}: ${m[1]} ${m[2]}`);
  const pets = [...sql.matchAll(/INTO pets VALUES \(default, '([^']+)', '[^']+', \d+, (\d+)\)/g)].map((m, i) => `pet ${i + 1} (${m[1]}) → chủ ${m[2]}`);
  return `CSDL H2 trong bộ nhớ, nạp lại mỗi lần khởi động.
- ${owners.length} chủ nuôi (id: họ tên): ${owners.join('; ')}.
- ${pets.length} thú cưng: ${pets.join('; ')}.
- 6 bác sĩ, 4 lịch khám có sẵn.`;
}
function infra() {
  const cpu = sh('powershell -NoProfile -Command "(Get-CimInstance Win32_Processor).Name"').stdout.trim();
  return `- Máy chủ ứng dụng (container \`petclinic\`): **${env.SUT_CPUS} vCPU, ${env.SUT_MEM.replace('g', ' GB')} RAM**, Java 17 (heap tối đa 50% RAM), Spring Boot, CSDL H2 trong bộ nhớ.
- Máy sinh tải (container \`k6\`, k6 v1.5.0): **${env.LOAD_CPUS} vCPU, ${env.LOAD_MEM.replace('m', ' MB')} RAM**. Theo tài liệu k6, 1 vCPU sinh được khoảng vài nghìn request/giây với kịch bản đơn giản.
- Mạng: mạng nội bộ Docker (bridge), độ trễ dưới 1 ms, không giới hạn băng thông.
- Máy vật lý chạy Docker: ${cpu}. Hai container bị giới hạn tài nguyên nên kết quả không phụ thuộc máy vật lý, miễn máy có từ 4 luồng CPU và 8 GB RAM.`;
}
function baseline() {
  const p = join(RUNS, 'baseline', 'summary.json');
  if (!existsSync(p)) return '(chưa có — chạy `node tools/nfr.mjs baseline` trước)';
  const b = JSON.parse(readFileSync(p, 'utf8'));
  const f = (x) => x.toFixed(1);
  const rows = Object.entries(b.endpoints).map(([n, v]) => `| ${n} | ${f(v.avg)} | ${f(v.med)} | ${f(v['p(95)'])} | ${f(v.max)} |`);
  return `1 người dùng ảo gọi lần lượt 9 thao tác, lặp 60 vòng, sau khi đã làm nóng JVM. Đơn vị ms.

| Thao tác (tag name) | Trung bình | Trung vị | p95 | Lớn nhất |
|---|---|---|---|---|
${rows.join('\n')}
| **Tất cả** | ${f(b.all.avg)} | ${f(b.all.med)} | ${f(b.all['p(95)'])} | ${f(b.all.max)} |

Tỉ lệ lỗi: ${(b.failed * 100).toFixed(2)}%.`;
}

// ---------- gọi Claude Code CLI như generate.mjs của phần Ceres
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
      try { resolve(JSON.parse(line)); } catch { resolve({ is_error: true, result: out + err }); }
    });
    child.stdin.end(prompt);
  });
}

// ---------- chấm
function evaluate() {
  const s = JSON.parse(readFileSync(join(RUN, 'summary.json'), 'utf8'));
  const { criteria } = JSON.parse(readFileSync(join(RUN, 'criteria.json'), 'utf8'));
  const key = (c) => c.metric + (c.tags && Object.keys(c.tags).length
    ? '{' + Object.entries(c.tags).map(([k, v]) => `${k}:${v}`).join(',') + '}' : '');
  const rows = [], verdicts = [];
  for (const c of criteria) {
    const m = s.metrics[key(c)] || s.metrics[c.metric];
    let v = m?.values?.[c.stat];
    if (v === undefined) { rows.push(`| ${c.id} | ${key(c)} ${c.stat} | không có số liệu | | | | **không đo được** |`); verdicts.push(0); continue; }
    if (c.unit === '%' && c.stat === 'rate') v *= 100;
    // Goal / Stretch: đạt khi bằng hoặc tốt hơn; Fail / Survival: bằng là đã không đạt (Gilb; spec/NFR-PERF.md mục 2)
    const has = (t) => t !== undefined && t !== null;
    const ok = (t) => has(t) && (c.better === 'lower' ? v <= t : v >= t);
    const beats = (t) => !has(t) || (c.better === 'lower' ? v < t : v > t);
    // -1 thảm hoạ, 0 không đạt, 1 chấp nhận được, 2 đạt mục tiêu, 3 vượt mục tiêu
    const lv = !beats(c.survival) ? -1 : !beats(c.fail) ? 0 : ok(c.stretch) ? 3 : ok(c.goal) ? 2 : 1;
    verdicts.push(lv);
    const name = ['**THẢM HOẠ**', '**KHÔNG ĐẠT**', 'chấp nhận được', 'đạt mục tiêu', 'vượt mục tiêu'][lv + 1];
    const margin = c.fail ? ((c.better === 'lower' ? (c.fail - v) / c.fail : (v - c.fail) / c.fail) * 100).toFixed(0) + '%' : '';
    rows.push(`| ${c.id} | \`${key(c)}\` ${c.stat} | ${v.toFixed(2)} ${c.unit || ''} | ${c.fail} | ${c.goal ?? ''} | ${c.stretch ?? ''} | ${name} (dư ${margin} so với Fail) |`);
  }
  const stats = existsSync(join(RUN, 'stats.csv')) ? readFileSync(join(RUN, 'stats.csv'), 'utf8').trim().split('\n').slice(1) : [];
  const res = {};
  for (const l of stats) {
    const [, name, cpu, mem] = l.split(',');
    const r = res[name] ??= { cpu: [], mem: [] };
    r.cpu.push(parseFloat(cpu)); r.mem.push(parseFloat(mem));
  }
  const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  const resRows = Object.entries(res).map(([n, r]) => `| ${n} | ${avg(r.cpu)} | ${Math.max(...r.cpu).toFixed(1)} | ${avg(r.mem)} | ${Math.max(...r.mem).toFixed(1)} |`);
  const overall = Math.min(...verdicts);
  const md = `# Kết quả đo – ${runId}

Cấu hình: SUT ${env.SUT_CPUS} vCPU / ${env.SUT_MEM}, máy sinh tải ${env.LOAD_CPUS} vCPU / ${env.LOAD_MEM}. Mã thoát k6: ${readFileSync(join(RUN, 'k6_exit.txt'), 'utf8').trim()} (0 = mọi threshold đạt).

| Tiêu chí | Chỉ số | Đo được | Fail | Goal | Stretch | Kết luận |
|---|---|---|---|---|---|---|
${rows.join('\n')}

**Kết luận chung:** ${['THẢM HOẠ', 'KHÔNG ĐẠT', 'CHẤP NHẬN ĐƯỢC', 'ĐẠT MỤC TIÊU', 'VƯỢT MỤC TIÊU'][overall + 1]}.

Tài nguyên trong lúc đo (docker stats, lấy mẫu 2 giây/lần; CPU tính theo % của 1 lõi):

| Container | CPU trung bình (%) | CPU cao nhất (%) | RAM trung bình (MiB) | RAM cao nhất (MiB) |
|---|---|---|---|---|
${resRows.join('\n')}
`;
  writeFileSync(join(RUN, 'result.md'), md);
  console.log(md);
}

// ---------- lệnh
if (cmd === 'baseline') {
  mkdirSync(join(RUNS, 'baseline'), { recursive: true });
  freshSut();
  const r = sh('docker compose run --rm k6 run /work/tools/baseline.js', { env: ENV, stdio: 'inherit' });
  console.log(baseline());
  process.exit(r.status);
} else if (cmd === 'prompt') {
  const t = readFileSync(join(ROOT, 'prompts', 'master_prompt.md'), 'utf8')
    .replace('{{APP}}', 'Spring PetClinic (https://github.com/spring-projects/spring-petclinic, commit 500158f, 29/9/2026): ứng dụng web quản lý phòng khám thú y, Spring Boot + Thymeleaf, trả về trang HTML; cổng 8080.')
    .replace('{{ENDPOINTS}}', endpoints()).replace('{{DATA}}', data()).replace('{{ENV}}', infra()).replace('{{BASELINE}}', baseline());
  mkdirSync(RUNS, { recursive: true });
  writeFileSync(join(RUNS, 'prompt.md'), t);
  console.log(`runs/prompt.md: ${t.length} ký tự`);
} else if (cmd === 'generate') {
  mkdirSync(RUN, { recursive: true });
  const prompt = readFileSync(join(RUNS, 'prompt.md'), 'utf8');
  writeFileSync(join(RUN, 'prompt.md'), prompt);
  const t0 = Date.now();
  const r = await callClaude(prompt);
  if (r.is_error) { console.error(r.result); process.exit(1); }
  writeFileSync(join(RUN, 'response.md'), r.result);
  const js = [...r.result.matchAll(/```(?:javascript|js)\s*\n([\s\S]*?)```/g)].map((m) => m[1]).find((b) => /FILE:\s*load_test\.js/.test(b));
  const json = [...r.result.matchAll(/```json\s*\n([\s\S]*?)```/g)].map((m) => m[1]).find((b) => b.includes('"criteria"'));
  if (js) writeFileSync(join(RUN, 'load_test.js'), js);
  if (json) writeFileSync(join(RUN, 'criteria.json'), json);
  const meta = { secs: ((Date.now() - t0) / 1000).toFixed(0), cost_usd: r.total_cost_usd, usage: r.usage };
  writeFileSync(join(RUN, 'llm.json'), JSON.stringify(meta, null, 2));
  console.log(`Xong sau ${meta.secs}s; load_test.js: ${!!js}; criteria.json: ${!!json}`);
} else if (cmd === 'run') {
  freshSut();
  writeFileSync(join(RUN, 'stats.csv'), 'time,container,cpu_pct,mem_mib\n');
  const toMiB = (s) => { const [n, u] = [parseFloat(s), s.replace(/[\d.]/g, '')]; return n * ({ B: 1 / 1048576, KiB: 1 / 1024, MiB: 1, GiB: 1024 }[u] || 1); };
  const timer = setInterval(() => {
    const r = sh('docker stats --no-stream --format "{{.Name}},{{.CPUPerc}},{{.MemUsage}}" petclinic k6run');
    for (const l of r.stdout.trim().split('\n').filter(Boolean)) {
      const [name, cpu, mem] = l.split(',');
      appendFileSync(join(RUN, 'stats.csv'), `${new Date().toISOString()},${name},${parseFloat(cpu)},${toMiB(mem.split('/')[0].trim()).toFixed(1)}\n`);
    }
  }, 2000);
  console.log('Chạy k6 ...');
  const child = spawn(`docker compose run --rm --name k6run -w /work/runs/${runId} k6 run load_test.js`, { shell: true, cwd: ROOT, env: ENV, stdio: 'inherit' });
  child.on('close', (code) => {
    clearInterval(timer);
    writeFileSync(join(RUN, 'k6_exit.txt'), String(code));
    console.log(`k6 thoát với mã ${code}`);
  });
} else if (cmd === 'evaluate') {
  evaluate();
} else {
  console.log('Lệnh: baseline | prompt | generate [runId] | run [runId] | evaluate [runId]');
}
