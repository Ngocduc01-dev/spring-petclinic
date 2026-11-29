// Bài 2: Kiểm thử chuẩn (OP-1, 20 req/s, warmup 60s + measure 300s)
import { buildConstOptions, runOp1Step } from '../_shared/op1_common.js';

export const options = buildConstOptions(20, '60s', '300s', 20, 100);
export default function () { runOp1Step(); }
export function handleSummary(data) {
  return { [__ENV.OUT || '/runs/demo/k6_02_bench_20.json']: JSON.stringify(data, null, 1) };
}
