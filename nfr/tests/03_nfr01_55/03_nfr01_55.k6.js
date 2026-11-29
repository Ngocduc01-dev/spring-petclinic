// Bài 3: NFR-PERF-01 Tải bình thường (OP-1, 55 req/s, warmup 60s + measure 300s)
import { buildConstOptions, runOp1Step } from '../_shared/op1_common.js';

export const options = buildConstOptions(55, '60s', '300s', 55, 200);
export default function () { runOp1Step(); }
export function handleSummary(data) {
  return { [__ENV.OUT || '/runs/demo/k6_03_nfr01_55.json']: JSON.stringify(data, null, 1) };
}
