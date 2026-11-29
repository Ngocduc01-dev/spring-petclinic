#!/usr/bin/env node
// Mỗi thao tác (endpoint) của PetClinic ra 1 file, giống units/u0001 bên Ceres.
// Đọc context/context.json (tools/context.mjs) và runs/ops/result.json (tools/ops.mjs), ghi operations/opNN-*.md.
//   node tools/operations.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = JSON.parse(readFileSync(join(ROOT, 'context/context.json'), 'utf8'));
const opsPath = join(ROOT, 'runs/ops/result.json');
const opsRes = existsSync(opsPath) ? JSON.parse(readFileSync(opsPath, 'utf8')) : null;
const { endpoints: eps, classification: cls, forms: fl, validators: val, probe } = ctx;

const dir = join(ROOT, 'operations');
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) if (/^op\d+-.*\.md$/.test(f)) rmSync(join(dir, f));
const f2 = (x) => (x == null ? '–' : x.toFixed(2).replace('.', ','));
const loai = (e) => (e.excluded || e.paths[0] === '/vets' ? 'không dùng'
  : e.method === 'POST' ? 'T3 gửi form' : e.paths[0] === '/owners' ? 'T2 tìm chủ nuôi' : 'T1 xem trang');
const index = [];

eps.forEach((e, i) => {
  const id = `op${String(i + 1).padStart(2, '0')}`;
  const slug = `${e.method}${e.paths[0].replace(/[{}]/g, '').replace(/[^\w]+/g, '-')}`.replace(/-+$/, '');
  const c = cls[i];
  const cases = (probe?.cases || []).filter((x) => x.method === e.method && e.regex.some((r) => new RegExp(r).test(x.path)));
  const costs = (opsRes?.ops || []).filter((o) => o.handler === e.handler);
  let s = `# ${id}: ${e.method} ${e.paths.join(', ')}\n\n`;
  s += `Xử lý ở \`${e.handler}\` (${e.file}). Loại tác vụ: ${loai(e)}. Phân loại: **${c.verdict}**.\n\n`;
  s += `Tham số: ${[...e.pathVars, ...e.params].join(', ') || 'không có'}.\n\n`;
  s += `Kết quả có thể (đọc từ lệnh return): ${e.outcomes.join('; ')}.\n\n`;
  if (e.form) {
    s += `Form ${e.form}:\n`;
    for (const f of fl[e.form] || []) s += `- \`${f.field}\` (${f.type}) ${f.rules.join(' ')}\n`;
    if (e.form === 'Pet') for (const v of val.filter((x) => x.validator === 'PetValidator')) for (const r of v.rules) s += `- ${v.validator} từ chối \`${r.field}\` khi \`${r.when}\`\n`;
    for (const r of e.rejects) s += `- controller từ chối \`${r.field}\` khi \`${r.when}\`\n`;
    s += '\n';
  }
  s += `Lý do phân loại: ${c.reasons.join('; ') || 'không có điều kiện gì đặc biệt'}.\n\n`;
  s += `Đường đi từ trang chủ: ${e.navPath ? e.navPath.join(' → ') : 'không có liên kết nào trên giao diện'}.\n\n`;
  if (cases.length) {
    s += 'Gửi thử (1 lần mỗi request, ứng dụng vừa khởi động lại):\n\n| Request | Dữ liệu | Mã | Chuyển tới |\n|---|---|---|---|\n';
    for (const x of cases) s += `| ${x.method} \`${x.path}\` | ${x.form ? x.note : '–'} | ${x.status} | ${x.location || '–'} |\n`;
    s += '\n';
  }
  if (costs.length) {
    s += 'Chi phí, 1 người dùng, nghỉ 50 ms giữa các lần (runs/ops):\n\n| Request | p50 (ms) | p95 (ms) |\n|---|---|---|\n';
    for (const o of costs) s += `| ${o.name} | ${f2(o.med)} | ${f2(o['p(95)'])} |\n`;
  }
  writeFileSync(join(dir, `${id}-${slug}.md`), s);
  index.push(`| [${id}](${id}-${slug}.md) | ${e.method} \`${e.paths[0]}\` | ${loai(e)} | ${c.verdict} | ${costs[0] ? f2(costs[0].med) : '–'} |`);
});

writeFileSync(join(dir, 'README.md'), '# Các thao tác của PetClinic\n\n' +
  'Mỗi file là một thao tác (endpoint), giống units/u0001 bên Ceres. Sinh tự động bằng `node tools/operations.mjs`, đừng sửa tay.\n\n' +
  `| ID | Thao tác | Loại | Phân loại | p50 (ms) |\n|---|---|---|---|---|\n${index.join('\n')}\n`);
console.log(`operations/: ${eps.length} file + README.md`);
