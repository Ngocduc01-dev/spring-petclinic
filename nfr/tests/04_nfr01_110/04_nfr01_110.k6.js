// Bài 4: NFR-PERF-01 Tải cao điểm (OP-1, 110 req/s, warmup 60s + measure 300s)
import { buildConstOptions, runOp1Step } from '../_shared/op1_common.js';

export const options = buildConstOptions(110, '60s', '300s', 110, 400);
export default function () { runOp1Step(); }
export function handleSummary(data) {
  return { [__ENV.OUT || '/runs/demo/k6_04_nfr01_110.json']: JSON.stringify(data, null, 1) };
}
